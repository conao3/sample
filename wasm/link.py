"""Link the pure entry point without pulling Lean's elaborator into a worker."""

from pathlib import Path
import re, sys, subprocess, hashlib
from concurrent.futures import ThreadPoolExecutor

name = sys.argv[1]
app = Path(name)
demo = Path("../../demos") / name
stdlib = Path("lean4-4.35.0/stage0/stdlib")
sources = [app / "Export.c", app / "Json.c", demo / ".lake/build/ir/DemoBridge.c"]
for root in (
    demo / ".lake/packages" / name / ".lake/build/ir",
    stdlib / "Init",
    stdlib / "Std",
    stdlib / "Lean/Data",
):
    sources.extend(sorted(root.rglob("*.c")))

# Lean 4.35 emits one top-level declaration per line, with a function body
# continuing up to the next declaration. Values initialized at module startup
# need their initializer as well as the function using them.
declaration = re.compile(r"^(?:LEAN_EXPORT|static) (?:const )?\w+\*? (\w+)(.*)$", re.M)
symbol = re.compile(r"\b(?:_init_)?(?:lp?_|lean_|lf_|sample_)\w+")
assignment = re.compile(
    r"^(\w+) = _init_\1\(\);\n(?:lean_mark_persistent\(\1\);\n)?", re.M
)
providers, deps, values = {}, {}, {}
for path in sources:
    code = path.read_text()
    values.update((m[1], m[0]) for m in assignment.finditer(code))
    decls = list(declaration.finditer(code))
    for i, m in enumerate(decls):
        key, tail = m.groups()
        if tail.endswith(");") and tail.startswith("("):
            continue
        providers[key] = path
        if tail.endswith("{"):
            end = decls[i + 1].start() if i + 1 < len(decls) else len(code)
            tail = code[m.end() : end].rsplit("\n}", 1)[0]
        deps[key] = sorted(set(symbol.findall(tail)))

seen, selected, initializers = set(), set(), []


def visit(key):
    if key in seen or key not in providers:
        return
    seen.add(key)
    selected.add(providers[key])
    for other in deps[key]:
        visit(other)
    if key in values:
        visit("_init_" + key)
        initializers.append(key)


for key in (
    "lf_sample_run_demo",
    "lean_io_error_to_string",
    "lean_io_eprintln",
    "lean_stream_of_handle",
    "lean_list_to_array",
):
    visit(key)
print(
    name,
    len(selected),
    "modules",
    len(seen),
    "symbols",
    len(initializers),
    "values",
    flush=True,
)
out = app / "build"
out.mkdir(exist_ok=True)


def compile_c(pair):
    path, code = pair
    key = hashlib.sha256(code.encode()).hexdigest()[:16]
    copy = out / (path.stem + "-" + key + ".c")
    obj = copy.with_suffix(".o")
    if not obj.exists():
        copy.write_text(code)
        subprocess.run(
            [
                "emcc",
                "-Oz",
                "-fwasm-exceptions",
                "-DLEAN_EMSCRIPTEN",
                "-DNDEBUG",
                "-Iinc",
                "-I" + name,
                "-c",
                copy,
                "-o",
                obj,
            ],
            check=True,
        )
    return obj


units = []
for path in sorted(selected):
    code = path.read_text().split("static bool _G_initialized")[0]
    for k in initializers:
        if providers[k] == path:
            code += "void startup_" + k + "(void) {\n" + values[k] + "}\n"
    units.append((path, code))
startup = (
    "void initialize_values(void) {\n"
    + "".join(
        "extern void startup_" + k + "(void); startup_" + k + "();\n"
        for k in initializers
    )
    + "}\n"
)
units.append((Path("startup.c"), startup))
for path in (app / "sample.c", app / "leanfran.c", Path("../../wasm/bridge.c")):
    code = path.read_text()
    if path.name == "leanfran.c":
        assert code.count("lean_init_task_manager();") == 1
        code = code.replace("lean_init_task_manager();", "")
    units.append((path, code))
with ThreadPoolExecutor(max_workers=4) as pool:
    objects = list(pool.map(compile_c, units))
subprocess.run(
    [
        "em++",
        "-Oz",
        "-fwasm-exceptions",
        "--no-entry",
        "-sMODULARIZE=1",
        "-sEXPORT_ES6=1",
        "-sENVIRONMENT=worker,node",
        "-sALLOW_MEMORY_GROWTH=1",
        "-sSTACK_SIZE=4MB",
        "-sINITIAL_MEMORY=16MB",
        "-sMAXIMUM_MEMORY=268435456",
        "-sEXPORTED_RUNTIME_METHODS=ccall",
        "-sEXPORTED_FUNCTIONS=_run",
        "-sFILESYSTEM=0",
        "-Wl,--error-limit=0",
        *sorted(Path("obj").glob("*.o")),
        *objects,
        "-o",
        app / "engine.mjs",
    ],
    check=True,
)
