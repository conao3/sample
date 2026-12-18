#include "sample.h"
#include <lean/lean.h>
#include <string.h>

extern void lean_initialize_runtime_module(void);
extern void initialize_values(void);

// This worker only evaluates pure functions. No elaborator or task manager.
lean_object *initialize_LeanfranExport_DemoBridge(uint8_t builtin) {
    lean_initialize_runtime_module();
    initialize_values();
    return lean_io_result_mk_ok(lean_box(0));
}

char *run(const char *text) {
    static lf_str output;
    lf_free(output.ptr);
    output = (lf_str){0};
    lf_error err = {0};
    lf_str input = {(char *)text, strlen(text)};
    if (sample_init(&err) != LF_OK || sample_run_demo(input, &output, &err) != LF_OK) {
        lf_error_clear(&err);
        return NULL;
    }
    return output.ptr;
}

// The Emscripten runtime has no libuv. Lean's IO error formatter still
// references this symbol for negative errno codes.
const char *uv_strerror(int code) {
    return strerror(code < 0 ? -code : code);
}
