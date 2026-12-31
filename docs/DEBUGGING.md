# Debugging Order 0.10.13 Alpha

~~~bat
build\orderc -O0 -g -c examples\systems\math.ord -o build\math.obj
build\orderc -O0 -g examples\systems\main.ord build\math.obj -o build\debug.exe
dumpbin /headers build\debug.exe
dumpbin /unwindinfo build\debug.exe
~~~

Use -g when compiling each unit and when linking. Load the executable in a Windows native debugger with its matching PDB beside it. The .map file lists final addresses. The debugger may display mangled names for Order routines. An existing object compiled without -g cannot recover its missing source lines at link time.

The compiler retains files such as math.obj.unit0.asm and debug.exe.unit0.asm. Search for ;@function and ;@source to follow source locations. The ;@home entries give an RBP-relative offset for a named stack local or parameter. With indirect=1, read the address stored in that slot first. Read storage only within the lexical lifetime of the variable. Separate scopes can share offsets. At -O0, direct non-enum primitive stack homes also produce CodeView S_REGREL32 records with scalar type, source name, register 334 (RBP) and displacement. Parameter homes appear as named data. Debugger parameter classification and lexical lifetime ranges are incomplete. Avoid inspecting a home before the prologue and parameter stores complete.

Use dumpbin /headers to check the RSDS record. Keep the matching PDB and source files for debugging. Debug builds and retained assembly can reveal local paths. Review them before sharing.

Optimized builds accept -g. Folded statements may have no instruction address, and inlined, register-resident or omitted values may lack a home. Rich aggregate types, optimized location lists, lexical blocks and macro expansion maps remain incomplete. Use -O0 for diagnosis.

Ordinary functions retain FRAME, stack allocation, frame register, GP saves and XMM saves. The CRT-free startup also describes its stack allocation. An unknown-size private return can switch stack ownership after restoring nonvolatile registers. Asynchronous stack walking during that transition is unsupported. No exception-handling mechanism is added.

© 2026 Order Project · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Example code may be reused without attribution.
