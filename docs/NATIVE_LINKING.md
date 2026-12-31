# Native linking and interoperability

Run commands in an x64 Developer Command Prompt, or point ORDERC_TOOLS at the directory containing ml64.exe and link.exe. The standalone compiler uses LINK /LIB to create archives and import libraries. The comparison benchmark also needs the C++ compiler and Windows SDK.

~~~bat
build\orderc -c examples\systems\math.ord -o build\math.obj
build\orderc -c examples\systems\main.ord -o build\app.obj
build\orderc build\app.obj build\math.obj -o build\direct.exe
build\orderc -lib build\math.obj -o build\utilities.lib
build\orderc examples\systems\main.ord build\utilities.lib -o build\app.exe
~~~

The default object path is the source basename with .obj in the current directory. Use distinct output names for same-basename inputs. The output directory must exist. Use lowercase extensions. Both direct objects and Microsoft-format static libraries can participate in the same link. For a single source without separate inputs, the original compiler path still diagnoses a missing main before assembly.

## Windows dependencies

At `-O2`, the compiler emits only the helpers required by the unit. A copy can still require both the short and large copy routines. Eligible leaf functions use no stack frame. Large allocations still probe stack pages.

Before linking, Order checks every object and every member of each archive for initialization and destruction records. Unused members can therefore keep startup code. Unknown inputs and linker directives keep both walks. When neither walk is required, the executable entry reserves 40 bytes for aligned calls, calls main and passes its result directly to ExitProcess. The empty ORD section disappears. A DLL with no global work simply returns success.

To inspect the difference, save `int main() { return 42; }` in `tiny.ord` and run these commands in an x64 Native Tools prompt.

~~~bat
build\orderc -O2 -c tiny.ord -o build\tiny.obj
build\orderc -O2 build\tiny.obj -o build\tiny.exe
dumpbin /disasm /headers build\tiny.obj
dumpbin /disasm /headers /unwindinfo /imports build\tiny.exe
~~~

The function takes six bytes and the entry code takes 17 bytes. LINK may add alignment padding. The entry has an unwind record and imports ExitProcess.

An object built with `-c` contains no executable startup, even when it defines `int main()`. A computation-only unit can link without Windows import libraries. Static archives preserve their members' dependencies. Executable startup imports `kernel32.dll!ExitProcess` for both subsystems. DLL startup does not require it. An explicit call to that function still needs the import in the calling unit.

To inspect an object and a linked image in an x64 Native Tools prompt, run

~~~bat
dumpbin /symbols /relocations build\math.obj
dumpbin /imports build\direct.exe
~~~

Look for undefined `__imp_` slots and their relocations. The example math unit needs none. The executable uses `ExitProcess`. Recompile older objects and rebuild their archives to remove any stale undefined import.

Allocation uses GetProcessHeap and HeapAlloc. Release uses GetProcessHeap and HeapFree. Resize also needs HeapReAlloc and retains HeapAlloc for null pointers. Unused DLL declarations still participate in provider checks without forcing an import slot.

## Unit contract

Include declarations through #include and a shared header. Use explicit parameter names. Overloads resolve in the caller before code generation. Use matching declarations, layouts and passing modes across units. Keep inline methods and templates in shared headers. Use `private` for definitions that stay in their file. Rebuild all inputs after upgrading.

Use a shared declaration for runtime arrays, array references and array pointers. Runtime value results use private stack transfer in unit mode, including explicit dependent sizes. Parameter shapes travel in separate slots. Parameter names in dependent expressions are normalized by position. Use identical expressions across declarations. See [return contracts](LANGUAGE.md#separate-runtime-results).

A public function or global defined in an included file can appear in several units. The linked image keeps one copy of it. A shared global is initialized and destroyed once. The definitions must match: the same file name and the same text after preprocessing. Anything else is an error that names the item. The check does not compare the functions a definition calls. A shared function uses the private items of the unit whose copy the linker keeps. Each EXE and DLL has its own copy. Do not list an included file as an input too, because that defines its items twice.

Define declared members in the surrounding namespace with `T::T`, `T::~T` or `int T::read() const`. In unit mode a field declared `static int n;` requires one `int T::n=0;` definition when used. An initialized in-class field has one address and lifetime per linked image and template specialization. Keep definitions and referenced helper behavior identical across units. Independent images have separate state. Ownership classification must be available from the common header.

Storage begins zero-filled. Initialization functions run in linked contribution order, then the executable calls main. Within each unit definitions initialize in source order. A header-only extern declaration never initializes storage. On normal return, teardown uses reverse unit order and reverse construction order. A startup record alone never selects an archive member. Direct objects follow input order in the tested linker. Archive contributions follow linker extraction and placement. Use explicit initialization calls for dependencies between libraries. The driver still inspects metadata for all members, so raw /include symbols or exports can select additional members. An explicit process termination bypasses ordinary executable cleanup. See [DLL lifecycle](DLL_DEVELOPMENT.md).

## Inferred returns

~~~bat
build\orderc -c examples\alpha\provider.ord -o build\p.obj
build\orderc -lib build\p.obj -o build\p.lib
build\orderc -c --use build\p.lib examples\alpha\consumer.ord -o build\c.obj
build\orderc build\c.obj build\p.lib -o build\alpha.exe
build\alpha.exe
~~~

Alternatively compile both sources in one invocation, provider first. Objects and libraries on the link line are scanned before any source. Repeat --use with an object or archive to read dependencies without linking them. Supply actual providers again at final link. Build in dependency order and break cycles with concrete or independently resolvable typeof contracts.

Final linking checks expected records against supplied providers and the linker resolves type-specific symbols. Stale here means a contract mismatch. No source timestamp or body freshness check is performed. Rebuild changed providers and their dependents. All archive member records participate in validation even when LINK later extracts only some members. Foreign COFF has no Order contract checks.

## Foreign boundary

~~~cpp
extern int coefficient;
extern int add(int a,int b);
extern "foreign.dll" double blend(int tag,...);
extern "foreign.dll" int shared_data;
~~~

Supply the object or archive containing a raw symbol as a link input. Raw names resolve through linker aliases, which also permit C names that coincide with MASM opcodes. Raw declarations force inclusion of the corresponding symbol. Supply C linkage from C++ counterparts. A DLL declaration instead resolves by its exact export name through an import address slot. An imported data access reads the slot before accessing storage. Avoid ambiguous same-name imports from different DLLs.

The driver uses /NODEFAULTLIB. Missing external runtime symbols produce linker diagnostics. Supply self-contained compatible code or explicitly arrange its dependencies. Check final imports with dumpbin /imports, including dependencies of third-party DLLs. Ordinary Order programs require no CRT.

Win64 uses RCX, RDX, R8 and R9 or the XMM register at the corresponding argument position. The caller supplies 32 bytes of home space and eight-byte stack slots after position four with 16-byte call alignment. Integer and pointer results use RAX, Boolean results use AL and floating results use XMM0. Order long is 64 bits, so model a Windows LONG or BOOL as int. Order bool occupies one byte.

Apply @layout("win64") recursively to by-value records and unions. Primitive, enum, ordinary pointer, compatible nested and nonempty fixed-array fields are supported. References, atomic fields, empty fields and methods are rejected. Sizes 1, 2, 4 and 8 travel as integer bits. Other records travel by aligned temporary address and use a hidden destination in argument position one for returns. An aggregate callback signature in a native declaration selects Win64 recursively for its by-value record operands and result. A native function address retains that convention through auto inference. An ordinary Order function with aggregate operands cannot substitute for that callback. A variadic declaration needs at least one fixed argument. Trailing float becomes double and narrower integers become int. Floating arguments in the first four positions also enter the integer register for variadic calls. Variadic definitions and addresses of variadic functions are unsupported. Do not cast an incompatible callback to bypass the signature checks.

## Direct assembly

Use asm_x64("pause") as a statement. The allowlist also accepts nop, lfence, sfence, mfence and int 3. Each call emits one literal instruction. There are no operands, general-purpose register outputs, stack adjustments, branches or user labels. No instruction on the list writes a general-purpose or XMM register. The breakpoint instruction can interrupt execution and should only be used with a debugger. The compiler treats every admitted instruction as a barrier. A pause is a spin hint and supplies no synchronization by itself. For unrestricted code, assemble a separate COFF file with ML64 and declare its exact Win64 interface.

© 2026 Order Project · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Example code may be reused without attribution.

## Choosing a Windows subsystem

Use --subsystem windows for a desktop executable that starts without an automatic console. Use --subsystem console or omit the option for normal console startup. Both call int main() through the same Order startup code, with identical stack settings, global initialization, destruction and exit status. No WinMain is needed.

~~~bat
build\orderc examples\stability\window.ord --subsystem windows -o build\chart.exe
build\orderc -c examples\stability\window.ord -o build\chart.obj
build\orderc build\chart.obj --subsystem windows -o build\chart.exe
build\orderc examples\first.ord --subsystem console -o build\first.exe
~~~

Specify the option once, on the final executable link. The lowercase names above are the only choices. The compiler rejects the option with -c, -lib, -dll or --emit-asm. In a Native Tools prompt, run dumpbin /headers build\chart.exe and look for subsystem 2 (Windows GUI). Console images use 3 (Windows CUI).

## Grouped foreign declarations

Win64 is the default and only supported ABI. Write extern(win64) before an optional DLL filename to select it explicitly. Use @export extern on a single function definition or a group such as @export extern { int one(){return 1;} int two(){return 2;} }. Exports require non-variadic function bodies and cannot name an import DLL. The previous ASM headers are rejected.

An external header may precede one declaration or a nonempty braced sequence of semicolon-terminated function prototypes and global variable declarations. Each member inherits the linkage, calling convention and optional DLL exactly as if the header were repeated. Braces add no scope. For example, call ui::UpdateWindow(hwnd) from outside the namespace. Without a filename, supply the COFF definitions at link time.

~~~cpp
namespace ui {
    extern "user32.dll" {
        int ShowWindow(void* hwnd, int command);
        int DestroyWindow(void* hwnd);
        int UpdateWindow(void* hwnd);
    }
}

extern {
    int coefficient;
    int add(int a, int b);
}
~~~

The usual Win64 restrictions apply. A variadic prototype needs a named fixed argument, for example double blend(int tag, ...). Overload selection happens in Order. Every overload of a foreign name still targets the same unmangled symbol, so callers must ensure ABI compatibility. Use separate native wrapper names for distinct exports. Keep each import name associated with one DLL. Import groups reject function bodies, data initializers, nested blocks and declarations with their own linkage.
