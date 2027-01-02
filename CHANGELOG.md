# v0.11.0-alpha

Types can now be used above the line that declares them, in one file and across included files.

~~~cpp
int area(Size size) { return size.width * size.height; }

struct Parent { Child* child; };
struct Child { Parent* parent; };
struct Size { int width; int height; };
~~~

* This covers structs, classes, unions, enums, typedefs and type templates. `struct Child;` still works but is not needed.
* Files can include each other.
* A member such as `int S::f() { ... }` can stand above `struct S`, and an enum can use a value of an enum further down.
* A variable, parameter, field or function keeps its name when a type further down has the same one.
* A type cannot need itself. The message says so, as in `'A' contains itself (use a pointer, such as A* next)`.
* Macros, type names inside a function and the setup of globals keep their written order.

Programs written for 0.10.15 need no changes, with one exception. In a namespace, a type of that namespace now wins over an outer one with the same name, even when it stands further down.

# v0.10.15-alpha

A `const` reference parameter now takes a number variable of another type, as a value parameter already did.

~~~cpp
int look(const int& v) { return v; }

double d{2.5};
look(2.5);    // 2
look(d);      // 2, an error before
~~~

* The function gets a copy that was cast. Plain `int&` still needs an `int` variable, because the function may change it.
* Other overloads that fit win over this, so existing calls keep the function they used.
* Braces stay strict. `S s{d};` is an error when the constructor takes a `const int&` and `d` is a `double`.
* Messages name enums, as in `cannot convert int to Color` and `Box<Color>`. They named the integer type before.
* `p = {3, 4};` explains that braces need a type there, as in `Point{3, 4}`.

Programs written for 0.10.14 need no changes.

# v0.10.14-alpha

There is now one rule for braces and `=` when you create something: braces are strict about types, and `=` casts. Otherwise they do the same.

~~~cpp
Point p = {1.5, 2};            // 1 and 2
Point q{1.5, 2};               // error, 1.5 is not an int

auto numbers = int[]{1, 2, 3}; // an array written as a value
print(int[]{4, 5, 6});

Two t{{1, 2}, {3}};            // a constructor that takes two arrays
~~~

* `= {...}` casts the numbers inside, as `=` already did for a single value.
* `int[]{1, 2, 3}` is an array value. Use it as an argument, in `return`, in a loop or after `auto x =`. It works for any element type.
* Inner braces fill an array or object parameter of a constructor. `list<int> a{1, 2, 3};` still works and means `list<int> a{{1, 2, 3}};`.
* Braces that fit two types are an error. Write the type to choose, as in `Point{1, 2}` or `int[]{1, 2}`.
* `auto q{p};` and `Point q{p};` copy a struct without constructors. `auto q{p};` gave wrong values before.
* `(Point{1, 2}).x` and `countof(list<int>{1, 2})` compile.
* Copying between arrays of different sizes gives a warning, because the copy leaves out values or reads past the end. Sizes only known while the program runs are not checked.
* A constructor with `auto` or `...` parameters is an error. It was silently ignored before.
* Text in a longer field or global, as in `char name[10] = "abc";`, is followed by zeros, as in local variables. It was followed by other memory before.

Programs written for 0.10.13 need no changes, except that a number in braces no longer becomes text, so `string s{65};` is an error, and that constructors with `auto` are refused.

# v0.10.13-alpha

Values can be written directly when you create something.

~~~cpp
string name = "Ada";
list<int> numbers{1, 2, 3};
list<string> names = {"Ada", "Bob"};

for (int x : {1, 2, 3}) print(x);
~~~

* `T x = value;` converts to an object the same way `T x{value};` does. This includes array elements and field defaults. Arguments, returned values and later assignments still need the type written.
* When no constructor takes the values in braces one by one, they fill an array for a constructor that takes one. Any type with such a constructor works.
* `for (T x : {...})` goes over values in braces.
* Errors and warnings name template types as you write them, such as `list<int>`.
* The [library](https://github.com/TheSKid0110/order-lang-library) types `string` and `list` work this way without changes.

Programs written for 0.10.12 need no changes.

# v0.10.12-alpha

Your own types can be used in the short loop, and `countof` works on them.

~~~cpp
struct Scores {
    int v[10];
    int used;
    int& operator[](Scores& scores, long i) { return scores.v[i]; }
    long operator countof(const Scores& scores) { return scores.used; }
};

for (int& x : scores) x += 1;
~~~

* A type joins in when it has `operator[]` and the new `operator countof`. Nothing changes for other types.
* `operator countof` takes the object and returns any integer type. `countof(scores)` gives that result.
* The loop asks for the count before every step, so removing elements inside it does not run past the end.
* The [library](https://github.com/TheSKid0110/order-lang-library) uses this for `list` and `string`.

Programs written for 0.10.11 need no changes.

# v0.10.11-alpha

You can loop over the elements of an array, and the compiler warns about three common mistakes.

~~~cpp
int sum(int a[]) {
    int total{0};
    for (int x : a) total += x;
    return total;
}

int a[3] = {1, 2, 3};
for (int& x : a) x *= 2; // a is now {2, 4, 6}
~~~

* `int x` copies each element and `int& x` is the element itself. This works inside functions, with sizes known only at run time, and row by row with `for (int& row[] : table)`.
* The loop needs an array. A pointer is an error, because it does not know how many elements it has. Use `for (int x : *p)` with an array pointer.
* `int x; return x;` warns that `x` is used before it has a value. A variable that is set on only some paths does not warn.
* `if (x = 2)` warns that the condition sets `x`. Write `==` to compare, or `if ((x = next()))` to set it.
* `x / 0` warns when both sides are integers, and so do `%`, `/=` and `%=`.
* The benchmark results are measured with 0.10.10.

Programs written for 0.10.10 need no changes. A program with one of these mistakes still compiles.

# v0.10.10-alpha

Structs are faster at `-O1` and `-O2`. Your code stays the same, and so do its results.

~~~cpp
struct Quad { int a; int b; int c; int d; };

Quad make(int a, int b) {
    Quad q{a, b, 0, 0};
    for (int i = 0; i < 4; ++i) { q.c += a ^ i; q.d = q.d * 33 + q.c; }
    return q;
}
~~~

* `Quad q = make(1, 2);` builds the result directly in `q` instead of copying it there. This applies to structs without their own copy constructor or destructor. A type with its own copy constructor still runs it.
* At `-O2`, the fields of a small struct variable can stay in registers. The struct has up to 8 number fields, and your code does not take its address or pass it to another function.
* The benchmark script works with current compilers again. It had failed since 0.10.4.
* The ZIP includes the Mandelbrot example and the README pictures.

Programs written for 0.10.9 need no changes.

# v0.10.9-alpha

Breaking change. Operators inside a type now name both sides, and `this` is the object itself.

~~~cpp
struct Money {
    int cents;
    void operator+=(Money& left, const Money& right) { left.cents += right.cents; }
    bool operator==(const Money& left, const Money& right) { return left.cents == right.cents; }
    bool operator<(const Money& left, const Money& right) { return left.cents < right.cents; }
    Money& add(int cents) { this.cents += cents; return this; }
};
~~~

* An assignment operator with the result type `void` gives back its left side.
* `!=` follows from `==`, and `>`, `<=` and `>=` follow from `<`. An operator you write yourself is used instead.
* The type can be on the right only, as in `string operator+(const char* left, const string& right)`.
* Operators can be templates, as in `template<T> bool operator==(const Money& left, const T& right)`. Before, they compiled but were never used.
* An error inside a template also shows the line that used it.

To update a program:

* Name the left side of every operator inside a type, and remove the `const` after it. Operators outside a type stay as they are.
* Replace `this->x` with `this.x` and `*this` with `this`. Where you need the address, write `&this`.
* Check `operator-`, `operator+`, `operator*` and `operator&` with one parameter inside a type. One parameter now means one operand, as in `-a`.

The compiler reports the old forms and shows what to write. Rebuild all files that use operators inside a type. Generated code for programs that need no edits is unchanged.

# v0.10.8-alpha

Separately compiled files can now include the same public functions and global variables.

~~~cpp
// math.ord
int calls{0};
int add(int a, int b) { ++calls; return a + b; }

// a.ord
#include "math.ord"
int more();
int main() { return add(1, 2) + more() + calls; }   // 3 + 7 + 2

// b.ord
#include "math.ord"
int more() { return add(3, 4); }
~~~

`orderc a.ord b.ord` used to stop with a duplicate definition error. Now it links and returns 12. No keyword or flag is needed.

* The program keeps one copy of each function and one of each global. Every file sees the same value.
* A shared global is initialized once and destroyed once.
* This also works for objects built with `-c` and static libraries built with `-lib`.
* Two included files that define the same name differently are still an error. The message names the function or global.
* Each EXE and DLL has its own copy. `private` items still belong to one file.

List only your own files. Passing `math.ord` to the compiler as well as including it defines everything in it twice, which is an error.

There are no language, ABI or command-line changes. Existing 0.10.7 objects remain compatible. Rebuild them to share what they include. Generated code for single-file programs is unchanged.

# v0.10.7-alpha

`private` now keeps a declaration inside its own file. It replaces `static` outside a type.

~~~cpp
// list.ord
private struct Node { int value; };
private int next(int n) { return n + 1; }
Node make(int v) { return Node{next(v)}; }

// main.ord
#include "list.ord"
struct Node { char a; char b; };   // no clash with the private Node
int main() {
    auto n = make(6);
    return n.value - 7;
}
~~~

Write `private` first on a function, global, struct, class, union, enum, typedef or template. Only the file that declares the item can name it, even when another file includes that file.

* Two files can each have a private item with the same name. A public item in another file can reuse the name too. The private one is used in its own file and the public one everywhere else.
* Public functions and templates still reach the private items beside them, and can return or accept private types. Hold such a value with `auto`.
* Each compilation unit gets its own copy of a private item, including the static fields of a private type.
* Using a private item from another file is an error that names the file and line of its declaration.

Breaking change. `static` on a function or global outside a type is now an error. Replace it with `private`. A file that used a `static` item from a header it includes can no longer name it. Make the item public, or define it in one source file and declare it in the header. `static` inside a type is unchanged.

Macros are not file-private. Namespaces, `main` and `extern` declarations cannot be private.

There are no ABI or command-line changes. Existing 0.10.6 objects and libraries remain compatible, and generated code for unchanged programs is identical.

# v0.10.6-alpha

The compiler now warns when mixed-type arithmetic loses information. The left operand selects the calculation type, so a floating right operand can lose its fraction and a wider integer can lose its high bits. Comparisons and compound assignments are checked too.

~~~cpp
int n = 3;
double a = n * 0.5;          // warning: 0.5 converts to int, result is 0
double b = (double)n * 0.5;  // 1.5
~~~

Cast either operand to choose the type. Constants that lose nothing, such as `c & 0xff`, stay quiet. Warnings go to stderr and leave the exit status and generated code unchanged. Existing 0.10.5 objects remain compatible. No language or ABI changes.

# v0.10.5-alpha

Rebuild objects and static libraries with `-O2` (the default) to get smaller native code. Order now omits unused helpers, skips stack frames for eligible leaf functions and removes unnecessary startup loops. Existing 0.10.4 objects remain compatible. No language or ABI changes.

In a separate build of `int main() { return 42; }`, the function, helpers and startup went from 420 to 23 bytes before padding. Console and GUI executables still exit through `ExitProcess`. Unknown link inputs keep full initialization and destruction support. [Inspect the generated code](docs/NATIVE_LINKING.md#windows-dependencies).

# v0.10.4-alpha

Windows x64 objects built with `-c` no longer acquire an unused `__imp_ExitProcess` symbol. This also applies to objects that define `main`. Console and GUI startup still call `ExitProcess` after global cleanup. Explicit calls continue to import it.

The compiler selects heap imports by the operations it emits, even if another DLL is declared first. Unused DLL declarations retain their linkage checks without creating unresolved import slots.

Recompile older objects and rebuild static libraries to remove stale dependencies. No new flags, language changes or ABI changes. See [Windows dependencies](docs/NATIVE_LINKING.md#windows-dependencies).

# v0.10.3-alpha

Returned arrays now stay alive for the scope of their owning reference. Recompile callers that use returned arrays. Directly binding a stored reference to an element or row of an unnamed temporary now fails at compile time. Bind the complete result first, or copy the value.

~~~cpp
auto& matrix = grid(2, 3);
auto& row = matrix[1];       // borrows the named matrix
row[2]++;
int copy[] = grid(2, 3)[1];  // independent row
int cell = grid(2, 3)[1][2]; // independent element
~~~

Fixed-array reference members initialized with a complete array in constructor braces now preserve the returned elements. The private ABI is unchanged.

# v0.10.2-alpha

Breaking change. Replace the old ASM linkage header with `extern` for COFF or `extern "file.dll"` for a DLL. Use `@export extern` for definitions. Both single declarations and blocks accept an optional unquoted `(win64)` immediately after `extern`. Win64 is the default and the only supported ABI. The old headers and bare export attributes are rejected. Rebuild all units. Record layout annotations and binary calling conventions are unchanged.

# v0.10.1-alpha

Choose the Windows GUI subsystem with --subsystem windows and keep int main(). Console remains the default. Group Win64 function and data imports under one external header in global or namespace scope.

- Set the subsystem when linking a single source file or separate objects. Other output modes reject this option.
- Group DLL or COFF declarations, including overloads and variadic prototypes. Individual declarations continue to work. Repeated references to one native symbol share its declaration.
- Updated the window example and editor package. The private ABI and startup routine are unchanged.

# v0.10.0-alpha

Windows x64 Alpha.

- Separate compilation supports inferred auto declarations from provider objects and libraries, and explicit typeof expressions. Declaration expressions do not run.
- Trivial overlapping array assignments preserve original values. Nontrivial assignments visit ascending indices.
- Initialized static members have one lifetime and address per linked image and template specialization.
- The package includes a VS Code grammar, examples, benchmark workloads and a PowerShell installation test.

Rebuild all Order objects and static libraries. Binary compatibility is experimental. See [known limitations](KNOWN_LIMITATIONS.md).
