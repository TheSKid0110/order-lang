![Order: write it how you think about it. A language like C and C++, made to fix their shortcomings.](images/banner.png)

[**Download for Windows**](https://github.com/TheSKid0110/order-lang/releases/tag/v0.11.0-alpha) · [Website](https://theskid0110.github.io/order-lang/) · [C++ vs Order](https://theskid0110.github.io/order-lang/cpp_vs_order.html) · [Language reference](docs/LANGUAGE.md) · [Changelog](CHANGELOG.md)

Order keeps the syntax, the pointers and the direct control of C and C++. Arrays, `switch`, files and function results work the way they look.

![The same switch without break returns 20 in C++, because every case runs, and 5 in Order, because only the matching case runs.](images/switch.png)

## What is different

| | C++ | Order |
| --- | --- | --- |
| `int b[3] = a;` for an array `a` | Does not compile | Copies the array |
| `sizeof` of an `int a[3]` parameter | 8, the size of a pointer | 12, the size of the array |
| Calling a function defined further down | Needs a declaration first | Works |
| Including a file twice | Needs a guard in every file | Included once |
| Adding 1 to the largest `int` | Undefined | Wraps around |

Every result comes from a real compiler. [See all the comparisons](https://theskid0110.github.io/order-lang/cpp_vs_order.html), including what Order does not fix.

Your own types can use operators. Each one names both sides:

~~~cpp
struct Money {
    int cents;
    void operator+=(Money& left, const Money& right) { left.cents += right.cents; }
    bool operator==(const Money& left, const Money& right) { return left.cents == right.cents; }
};
~~~

## Small programs, straight to Windows

<img src="images/window.png" width="642" alt="A window titled Made with Order, showing the Mandelbrot set in green.">

This window comes from [one short Order file](examples/mandelbrot.ord). The finished program is 5 KB and only uses functions that are part of Windows. Order needs no C or C++ runtime and has no garbage collector.

## Get started

1. Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/downloads/) with the MSVC v143 x64/x86 build tools. Order uses Microsoft's assembler and linker from it.
2. Download the Windows x64 ZIP from [the latest release](https://github.com/TheSKid0110/order-lang/releases/tag/v0.11.0-alpha) and extract it to a folder you can write to.
3. Open the **x64 Native Tools Command Prompt** and go to that folder.
4. Create a file named `hello.ord`:

~~~cpp
extern "msvcrt.dll" int puts(const char* text);

int main() {
    puts(&"Hello from Order");
    return 0;
}
~~~

5. Compile and run it:

~~~bat
build\orderc hello.ord -o hello.exe
hello.exe
~~~

~~~text
Hello from Order
~~~

Order has no print function of its own, so this borrows `puts` from msvcrt.dll, which is part of Windows. The `&` is there because text is an array, and arrays do not turn into pointers by themselves.

<details>
<summary>Check the download, compiler options and troubleshooting</summary>

Compare the full hash with the checksum file before extracting:

~~~powershell
Get-FileHash .\Order-v0.11.0-alpha-windows-x64.zip -Algorithm SHA256
Get-Content .\Order-v0.11.0-alpha-windows-x64.zip.sha256
~~~

Use `-O0` for debugging, `-O1` for basic optimization and `-O2` for the default optimized build. Use `-g` for debug information, `-I` for includes and `-D` for macros. Run `build\orderc --help` for all options.

~~~bat
build\orderc -O2 examples\first.ord --emit-asm build\first.asm
build\orderc examples\alpha\provider.ord examples\alpha\consumer.ord -o build\shared.exe
build\shared.exe
powershell.exe -NoProfile -File smoke-test.ps1
~~~

If the compiler cannot find the Microsoft tools, set `ORDERC_TOOLS` to the full `Hostx64\x64` folder that contains `ml64.exe` and `link.exe`. Keep their supporting files in place. Compiling ordinary Order programs does not use `cl.exe` or the Windows SDK. GitHub source archives do not contain the compiler. Create output folders first, and rebuild all files when you change versions. If a separate file needs an inferred result, compile the file that provides it first and pass its object with `--use`.

</details>

## Upgrading to 0.11.0

Programs written for 0.10.9 or later need no changes, except that a number in braces no longer becomes text, as in `string s{65};`. In a namespace, its own type now wins over an outer one with the same name, even when it stands further down. If you come from 0.10.8 or older, operators inside a type now name both sides, and `this` is the object itself, so write `this.x` instead of `this->x`. The compiler shows what to change. Rebuild all files when you change versions. See the [changelog](CHANGELOG.md).

## Guides

- **Learn:** [language reference](docs/LANGUAGE.md) and [examples](examples/README.md)
- **Build:** [objects, libraries, Windows calls and subsystems](docs/NATIVE_LINKING.md) and [DLLs](docs/DLL_DEVELOPMENT.md)
- **Go further:** [threads and atomics](docs/CONCURRENCY.md), [debugging](docs/DEBUGGING.md) and [VS Code](editor/order/README.md)
- **Know the limits:** [performance compared with MSVC](benchmarks/README.md) and [known limitations](KNOWN_LIMITATIONS.md)

## Before you rely on it

Order is an experimental alpha for Windows x64. The syntax can still change, and like C and C++ it lets you corrupt memory. Test the programs you build with it.

## License

The compiler is free to use for personal and commercial work, including paid hosted compilation, and the programs you make with it are yours, without royalties. Its source is private and redistribution is limited. Installing or using it means you accept the [compiler license](LICENSE.txt).

Examples and benchmark results may be reused without attribution. The [editor support](editor/order/LICENSE.txt) and [benchmark code](benchmarks/LICENSE.txt) use MIT. Documentation is © 2026 Order Project under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See section 9 of the license for the details.
