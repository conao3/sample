#!/usr/bin/env bash
# Run from the repository root with Lean, leanfran and Emscripten on PATH.
set -euo pipefail
root=$(pwd)
work="$root/.claude-dev/wasm"
mkdir -p "$work"
export EM_CACHE="$work/cache"
[[ $(leanfran --version) == 'leanfran 0.20.0 (Lean 4.35.0)' ]]
[[ $(lean --version) == 'Lean (version 4.35.0,'* ]]
: "${UV_INCLUDE:?Set UV_INCLUDE to the directory containing uv.h}"
cd "$work"
if [[ ! -f lean.tar.gz ]]; then
  curl --retry 2 -fsSL https://codeload.github.com/leanprover/lean4/tar.gz/refs/tags/v4.35.0 -o lean.tar.gz
fi
echo '6747b099d03d3675f2716e7cf5924a16bfbf75822b13a3d36f51f933ffcc307b  lean.tar.gz' | sha256sum -c -
src=lean4-4.35.0/src
tar -xzf lean.tar.gz "$src"/{runtime,include,util,initialize} lean4-4.35.0/stage0/stdlib
mkdir -p inc obj
cp -r "$src/include/lean" inc/
cp -f "$(lean --print-prefix)/include/lean/version.h" inc/lean/
printf '#pragma once\n#include <lean/version.h>\n#define LEAN_IS_STAGE0 0\n' >inc/lean/config.h
echo '#define LEAN_GITHASH "v4.35.0"' >inc/githash.h
python3 - <<'PY'
from pathlib import Path
runtime = Path("lean4-4.35.0/src/runtime")
# List.nil is a scalar tag. On wasm32, boxing UInt32 allocates an object,
# which lean_string_mk would otherwise follow as another List.cons.
for file, old, new in [
    ("object.cpp", "obj_res  r = lean_box_uint32(0);", "obj_res  r = lean_box(0);"),
    # Match the stage0 IO declarations with erased world tokens.
    ("io.cpp", "lean_io_create_tempfile(lean_object * /* w */)", "lean_io_create_tempfile()"),
    ("io.cpp", "lean_io_create_tempdir(lean_object * /* w */)", "lean_io_create_tempdir()"),
]:
    path = runtime / file
    code = path.read_text()
    assert code.count(old) == 1, old
    path.write_text(code.replace(old, new))
PY
find "$src/runtime" -maxdepth 1 -name '*.cpp' ! -name mimalloc.cpp -print0 |
  xargs -0 -P4 -n1 bash -c '
    em++ -std=c++20 -Oz -fwasm-exceptions -DLEAN_EMSCRIPTEN -DNDEBUG -Iinc \
      -Ilean4-4.35.0/src -I"$UV_INCLUDE" -c "$0" -o "obj/$(basename "$0").o"
  '

if [[ $# == 0 ]]; then set -- leandantic schemafits; fi
for name in "$@"; do
  [[ $name == leandantic || $name == schemafits ]]
  dest="$work/$name"
  demo="$root/demos/$name"
  (
    cd "$demo"
    lake build --wfail DemoBridge
    lake env leanfran --lang c module generate --module-name DemoBridge --roots runDemo \
      --prefix sample --output-dir "$dest" --allow-lean-import --output text
    export LEAN_PATH="$(lake env printenv LEAN_PATH):$dest"
    cd "$dest"
    lean -o LeanfranC/Json.olean -c Json.c LeanfranC/Json.lean
    lean -c Export.c LeanfranExport/DemoBridge.lean
  )
  rm -rf "$dest/build"
  python3 "$root/wasm/link.py" "$name"
  (cd "$root" && node wasm/check.mjs "$name" "$dest")
  mkdir -p "$demo/public/engine"
  install -m644 "$dest/engine.mjs" "$dest/engine.wasm" "$demo/public/engine/"
done
