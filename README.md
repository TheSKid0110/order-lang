# Order 0.10.7 Alpha

Order is an experimental native systems programming language for Windows x64. Arrays have value semantics, references can own temporaries, and raw pointers occupy eight bytes. Order emits x64 assembly directly. Ordinary programs need no C or C++ runtime or mandatory standard library.

[Website](https://theskid0110.github.io/order-lang/) · [Download Windows x64](https://github.com/TheSKid0110/order-lang/releases/download/v0.10.7-alpha/Order-v0.10.7-alpha-windows-x64.zip) · [SHA-256](https://github.com/TheSKid0110/order-lang/releases/download/v0.10.7-alpha/Order-v0.10.7-alpha-windows-x64.zip.sha256)

**v0.10.7-alpha** is an experimental prerelease. The proprietary compiler is free for unlimited personal and commercial use, including paid hosted compilation. Installation or use signifies acceptance of the [compiler license](LICENSE.txt). Redistribution outside the permitted internal sharing arrangements requires prior written permission. Your applications remain royalty-free. This repository contains documentation, examples, editor support, benchmarks and the website. The compiler source is private.

## Upgrading to 0.10.7

`private` now keeps a function, global, type or template inside the file that declares it, even when another file includes that file. Two files can reuse the same private name. Breaking change: replace `static` with `private` on functions and globals outside a type. `static` inside a type is unchanged. Existing 0.10.6 objects remain compatible. No ABI changes. [Read the rules](docs/LANGUAGE.md#private-items).

## Licensing

Examples and benchmark results may be reused without attribution. The [editor](editor/order/LICENSE.txt) and [benchmark code](benchmarks/LICENSE.txt) use MIT. Documentation is © 2026 Order Project under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See section 9 of the license for scope.

## Install

Download the Windows x64 ZIP and matching SHA-256 file from [the GitHub prerelease](https://github.com/TheSKid0110/order-lang/releases/tag/v0.10.7-alpha). Run the commands below from the extracted package. GitHub source archives omit the compiler. In PowerShell, compare the full hash with the checksum before extracting.

~~~powershell
Get-FileHash .\Order-v0.10.7-alpha-windows-x64.zip -Algorithm SHA256
Get-Content .\Order-v0.10.7-alpha-windows-x64.zip.sha256
~~~

Extract to a writable folder. Install Visual Studio Build Tools with the MSVC v143 x64/x86 build tools component. Microsoft supplies the required ml64.exe and link.exe separately. Open the x64 Native Tools Command Prompt and change to the extracted folder. Alternatively set ORDERC_TOOLS to the full Hostx64\x64 directory containing both installed tools. Keep their supporting files in place. Compiling ordinary Order programs does not invoke cl.exe or require SDK libraries.

Create a file named hello.ord in that folder:

~~~cpp
extern "msvcrt.dll" int puts(const char* text);

int main() {
    puts(&"Hello from Order");
    return 0;
}
~~~

Then compile and run it:

~~~bat
build\orderc --version
build\orderc hello.ord -o hello.exe
hello.exe
~~~

The last line you see is `Hello from Order`. Order has no print function of its own, so this borrows `puts` from msvcrt.dll, which is part of Windows. The `&` is there because text is an array, and arrays do not turn into pointers by themselves. Run build\orderc --help for all options.

Use -O0 for debugging, -O1 for basic optimization and -O2 for the default optimized build. Use -g for debug information, -I for includes and -D for macros. The listing command works without external tools.

~~~bat
build\orderc -O2 examples\first.ord --emit-asm build\first.asm
build\orderc examples\alpha\provider.ord examples\alpha\consumer.ord -o build\shared.exe
build\shared.exe
powershell.exe -NoProfile -File smoke-test.ps1
~~~

Check ORDERC_TOOLS if discovery fails. Create output folders first. Rebuild all units when changing versions. For a missing inferred result, compile the provider first and pass its object with --use. For a narrowing diagnostic, inspect brace initializers and convert explicitly when loss is intentional.

## Guides

- [C++ vs Order](https://theskid0110.github.io/order-lang/cpp_vs_order.html), side by side with tested code
- [Language reference](docs/LANGUAGE.md) and [worked examples](examples/README.md)
- [Objects, static libraries and Win64 calls](docs/NATIVE_LINKING.md) and [DLLs](docs/DLL_DEVELOPMENT.md)
- [Threads and atomics](docs/CONCURRENCY.md), [debugging](docs/DEBUGGING.md) and [VS Code](editor/order/README.md)
- [Performance and reproduction](benchmarks/README.md), [changelog](CHANGELOG.md) and [limitations](KNOWN_LIMITATIONS.md)

The syntax and private ABI can change. Unsafe operations can corrupt memory. Use small test cases and verify results before relying on generated code.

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
