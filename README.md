# Order 0.10.0 Alpha

Order is an experimental native systems programming language for Windows x64. Arrays have value semantics, references can own temporaries, and raw pointers occupy eight bytes. Order emits x64 assembly directly. Ordinary programs need no C or C++ runtime or mandatory standard library.

[Website](https://theskid0110.github.io/order-lang/) · [Download Windows x64](https://github.com/TheSKid0110/order-lang/releases/download/v0.10.0-alpha/Order-v0.10.0-alpha-windows-x64.zip) · [SHA-256](https://github.com/TheSKid0110/order-lang/releases/download/v0.10.0-alpha/Order-v0.10.0-alpha-windows-x64.zip.sha256)

**v0.10.0-alpha** is an experimental prerelease. The proprietary compiler is free for unlimited personal and commercial use, including paid hosted compilation. Installation or use signifies acceptance of the [compiler license](LICENSE.txt). Redistribution outside the permitted internal sharing arrangements requires prior written permission. Your applications remain royalty-free. This repository contains documentation, examples, editor support, benchmarks and the website. The compiler source is private.

## Licensing

Examples and benchmark results may be reused without attribution. The [editor](editor/order/LICENSE.txt) and [benchmark code](benchmarks/LICENSE.txt) use MIT. Documentation is © 2026 Order Project under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See section 9 of the license for scope.

## Install

Download the Windows x64 ZIP and matching SHA-256 file from [the GitHub prerelease](https://github.com/TheSKid0110/order-lang/releases/tag/v0.10.0-alpha). Run the commands below from the extracted package. GitHub source archives omit the compiler. In PowerShell, compare the full hash with the checksum before extracting.

~~~powershell
Get-FileHash .\Order-v0.10.0-alpha-windows-x64.zip -Algorithm SHA256
Get-Content .\Order-v0.10.0-alpha-windows-x64.zip.sha256
~~~

Extract to a writable folder. Install Visual Studio Build Tools with the MSVC v143 x64/x86 build tools component. Microsoft supplies the required ml64.exe and link.exe separately. Open the x64 Native Tools Command Prompt and change to the extracted folder. Alternatively set ORDERC_TOOLS to the full Hostx64\x64 directory containing both installed tools. Keep their supporting files in place. Compiling ordinary Order programs does not invoke cl.exe or require SDK libraries.

~~~bat
build\orderc --version
build\orderc --help
build\orderc examples\first.ord -o build\first.exe
build\first.exe
echo %ERRORLEVEL%
~~~

This program returns zero. It prints nothing.

~~~cpp
int plus(int a,int b){return a+b;}
int main(){return plus(20,22)-42;}
~~~

Use -O0 for debugging, -O1 for basic optimization and -O2 for the default optimized build. Use -g for debug information, -I for includes and -D for macros. The listing command works without external tools.

~~~bat
build\orderc -O2 examples\first.ord --emit-asm build\first.asm
build\orderc examples\alpha\provider.ord examples\alpha\consumer.ord -o build\shared.exe
build\shared.exe
powershell.exe -NoProfile -File smoke-test.ps1
~~~

Check ORDERC_TOOLS if discovery fails. Create output folders first. Rebuild all units when changing versions. For a missing inferred result, compile the provider first and pass its object with --use. For a narrowing diagnostic, inspect brace initializers and convert explicitly when loss is intentional.

## Guides

- [Language reference](docs/LANGUAGE.md) and [worked examples](examples/README.md)
- [Objects, static libraries and Win64 calls](docs/NATIVE_LINKING.md) and [DLLs](docs/DLL_DEVELOPMENT.md)
- [Threads and atomics](docs/CONCURRENCY.md), [debugging](docs/DEBUGGING.md) and [VS Code](editor/order/README.md)
- [Performance and reproduction](benchmarks/README.md), [changelog](CHANGELOG.md) and [limitations](KNOWN_LIMITATIONS.md)

The syntax and private ABI can change. Unsafe operations can corrupt memory. Use small test cases and verify results before relying on generated code.
