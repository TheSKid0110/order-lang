# Order 0.11.0 Alpha language specification

This document describes the implemented 0.11.0 Alpha rules. Provisional choices and remaining restrictions are listed in [../KNOWN_LIMITATIONS.md](../KNOWN_LIMITATIONS.md). Order targets native Windows x64 and provides an unsafe object model with explicit pointers and no bundled standard library.

## Types, literals, and conversions

| Type | Storage |
|---|---:|
| `bool`, `char` | 8 bits |
| `short` | 16 bits |
| `int` | 32 bits |
| `long` | 64 bits |
| `float` | IEEE 754 binary32 |
| `double` | IEEE 754 binary64 |
| Pointer | 64 bits |
| `void` | No storage |

The integer types `char`, `short`, `int`, and `long` have signed and unsigned variants. Plain `char` is signed. Signed integers use two's complement. Integer arithmetic wraps and integer narrowing discards high bits. Arithmetic between operands of the same integer type retains that type. For primitive arithmetic, bitwise operations, and numeric comparisons, the unqualified type of the left operand determines the operation type. The right operand converts to that type. The compiler warns when this converts a floating right operand to an integer type, or a wider integer to a narrower one, including in comparisons and compound assignments. Integer constants that keep their value, or whose low bits suffice for the operation, do not warn. Cast either operand explicitly to choose the type and silence the warning. It also warns when the right operand of `/`, `%`, `/=` or `%=` is a literal zero and the calculation uses integers. Comparisons return bool. Shifts keep their separate count rules, and the conditional operator retains its established branch conversions. Floating-to-integer conversion truncates toward zero and has undefined behavior outside the destination range.

Creating a value with `=`, including `= {...}`, and assignment permit supported numerical narrowing. Braces without `=` reject narrowing, with the usual constant-expression exceptions for representable values. Array brace conversion checks the element types independently of individual runtime element values.

Integer literals accept decimal and the `0x`, `0b`, and `0o` prefixes. Leading zeroes alone leave a literal decimal. The implemented width suffixes are `i8`, `i16`, `i32`, and `i64`, with `s` and `l` aliases for `i16` and `i64`. An optional `u` before or after a width suffix selects unsigned. Unsuffixed positive literals choose `int` or `long` when representable. Large nondecimal literals can select `unsigned long`. A decimal point or exponent introduces a floating literal. A trailing `f` selects binary32. Character literals hold a single byte. Boolean literals are `true` and `false`. `nullptr` converts to pointer types.

A string literal is a constant `char` array containing a trailing zero byte. String and character literals accept the escapes `\\`, `\'`, `\"`, `\n`, `\r`, `\t`, and `\0`. Initializing a one-dimensional character array directly from a string copies its terminator and zeroes remaining storage.

## Expressions and control flow

Arithmetic, bitwise operations, shifts, comparisons, short-circuit logical operations, the conditional operator, compound assignments, and prefix and postfix increment/decrement are available. Arithmetic operators leave narrow integers at their declared width. Over-wide shifts produce zero, except arithmetic right shift of a negative value produces minus one. Shift width is the storage width of the left operand. Statically known negative shift counts are errors. Runtime negative counts are undefined.

Precedence follows C++ with one shared comparison tier. An unparenthesized chain of comparisons is invalid. `for`, `while`, `do-while`, and `if/else` have ordinary structured control flow. `break` exits the nearest loop or switch. `continue` goes to the nearest loop's next iteration. Each switch arm has its own scope and exits the switch when it reaches the end. A final top-level `fallthrough;` at the end of a non-final arm instead transfers control to the next arm. Case labels are integer constants converted to the selector type.

The compiler warns when the whole condition of `if`, `while`, `do-while` or `for` is a plain assignment. A second pair of parentheses, as in `if ((x = next()))`, marks it as intended.

The compiler warns when a local number, enumeration or pointer is read before any assignment can have reached it. A variable set on only some paths does not warn, and neither does one whose address or reference is taken. Reading an unset variable remains undefined.

`for (T x : a) body` runs once for each element of the array `a`, in index order. It means `for (unsigned long i = 0; i < countof(a); ++i) { T x = a[i]; body }` with an index that source code cannot name, so `T x` copies or converts the element, `T& x` refers to it, and `auto` takes its type. Rows of a multidimensional array are elements, as in `for (int& row[] : table)`. `a` can be any array expression, or values in braces as in `for (int x : {1, 2, 3})`. Those fill an array of `T`, and `auto` takes the type of the first value. It is evaluated once, and an array returned by a function lives until the loop ends. Pointers are errors. An object can stand in for the array when its type has `operator countof` and `operator[]`. The index then has the result type of `operator countof`, which runs before every step, as in the written-out loop. `for (int x : *p)` walks the array an array pointer designates.

`sizeof` returns `unsigned long` and rejects `void`. Fixed storage sizes come from the type. A runtime array operand uses its already established extent values. A subscript into a rectangular array does not need to run to discover a row's size.

## Pointers, references, and casts

`p[i]` yields the offset address and `*p[i]` accesses the element. Typed pointer offsets scale by pointee size. `void*` offsets are measured in bytes. Dereferencing `void*` is invalid. Pointers contain addresses only.

References use `T&`. An initialized reference aliases a compatible existing object or owns the scalar temporary it materializes from a value. An array reference can own brace-initialized array storage. A reference bound to a returned array value keeps the caller's temporary for its scope. Subsequent bindings alias the same storage. Reference arguments can materialize temporaries for the call. A `const` number reference parameter also takes a variable of another number type, by casting a copy for the call. Other overloads that fit win over this. Reference returns never extend the referent's lifetime. Dangling reference returns are accepted. Const applies independently to the base object and to pointer levels.

- `static_cast<T>(x)` supports numerical conversions, compatible pointer conversions, and conversion from `void*` to an object pointer with sufficient qualification. It also supports discarding to `void` and qualification-only lvalue reference casts.
- `reinterpret_cast<T>(x)` reads the source representation. Primitive value casts preserve equal-width bits, discard high bits when narrowing, and zero-extend when widening. This includes integer and floating-point bit patterns, signed zero, and Boolean bytes. Boolean operations interpret zero as false and nonzero as true. Pointer-to-integer, integer-to-pointer, and object pointer reinterpretation remain available subject to the implemented const checks. A reference cast reuses the address with a new scalar referent type.
- `const_cast<T>(x)` changes qualification on matching pointer or lvalue reference types. Modifying an originally const object remains undefined.
- C-style casts cover the supported explicit numerical, pointer, and lvalue reference conversions. Pointer-to-integer casts keep the destination's low bits. Whole-array representation casts remain unresolved.

## Arrays

### Owning a temporary array

Returned arrays now stay alive for the scope of their owning reference. Recompile callers that use returned arrays. Directly binding a stored reference to an element or row of an unnamed temporary now fails at compile time. Bind the complete result first, or copy the value.

~~~cpp
auto& matrix = grid(2, 3);
auto& row = matrix[1];       // borrows the named matrix
row[2]++;
int copy[] = grid(2, 3)[1];  // independent row
int cell = grid(2, 3)[1][2]; // independent element
~~~

This rule applies to typed and inferred references, including const references and reference members, for fixed and runtime arrays of any rank. Immediate reads and copies remain valid through the full expression. Raw pointers and escaped references remain unsafe.

### Array storage and extents

Arrays are values and never decay implicitly. Local extents use the enclosing scope and are evaluated once in declaration order. Constant extents use fixed stack storage. Runtime arrays use automatic stack storage. The compiler captures each runtime extent at construction. Mutating a variable used to calculate an extent leaves the constructed shape unchanged. Array element storage contains only contiguous elements. Extents are separate compiler-managed integer values. Extent zero is valid. A known negative extent is an error. Runtime negative extents, size overflow, and accesses outside valid source storage have undefined behavior.

Arrays are contiguous and rectangular. Dimensions are written outermost first and subarrays can be copied or referenced. `&a` gives the first scalar element's address, including for multidimensional arrays. Copies use the destination shape and recursively use source and destination row strides. Each destination element is converted to its declared type. Widening is unsafe and can access storage past the source extent. The compiler warns when it knows that the extents differ. Brace array copies require equal extents. Nested brace lists zero-initialize unspecified elements. Empty brackets infer a dimension from the corresponding source dimension or a brace list.

Fixed or inferred parameters may be passed by value or by reference. Value parameters copy and reference parameters alias. Dependent expressions may refer to earlier parameters. Reference binding, including parameters and reference returns, preserves the actual object's shape. A provable mismatch is an error. A mismatch detected at runtime traps in this implementation. Ordinary array value conversion still uses the destination shape. Array return types precede the function name, as in `int[3] fixed()`, `int[] runtime(int n)`, and `int[]& alias(int (&a)[])`. A runtime value result can obtain dimensions from its return expression or from explicit extent expressions. A side-effect-free result extent that depends only on integral by-value arguments can be evaluated by the caller before the call. Other explicit extent expressions are evaluated once at function entry. Array references still follow the ordinary lifetime rules.

A fixed array alias can use reducible integral expressions. In a declaration such as `typedef int[3] Row; Row m[n];`, the declared outer extent precedes the alias dimensions. Array widening remains unsafe. For primitive and trivially copyable elements, overlapping assignment reads the original source values, including when row strides or numerical types differ. For nontrivial elements, assignment visits increasing indices in row-major order. Each assignment sees preceding writes and self-assignment remains observable. No extra object lifetimes arise. Whole-array reinterpretation remains unspecified.

## Aggregates and layout

`struct` and `class` use the same representation. Structures are public by default and classes are private by default. Both accept `public:` and `private:` sections. Non-static fields are stored in declaration order. The default layout has alignment one and zero padding. `@layout("win64")` aligns fields to their declared alignments and rounds the total size up to the largest field alignment. Order primitive widths apply in both modes. Instance functions and static members take no per-object bytes.

`sizeof(T)` and `sizeof(x)` return the size as `unsigned long`. `alignof(T)` and `alignof(x)` return the declared alignment in that type. `offsetof(T, field)` reports the actual offset of a non-static field, including a reference field's storage or address. Empty aggregates have size zero and alignment one. Multiple empty objects may share an address. Fixed or runtime arrays of empty objects have stride zero and execute lifetime operations once per element. Zero-stride pointer offsets leave the address unchanged, and subtracting such pointers yields zero in the prototype.

Array members require fixed extents, including for multidimensional and zero-length members. Local objects may still use runtime arrays. The field's type controls layout even when an enclosing object is packed and the field is consequently unaligned.

## Construction, copying, and references

### Creating a value with braces or with =

```cpp
struct Point { int x; int y{7}; };
struct Circle { int area; Circle(int r) { area{3 * r * r}; } };
struct Total { int sum; Total(const int[]& items) { sum{0}; for (int x : items) sum += x; } };
```

**`T x{value}` and `T x = value` do the same thing. The only difference is that braces are strict about types, and `=` casts.** `T x = {1, 2}` is the form with `=` for several values. Without braces, `=` takes one value, and that value has to be able to become a `T`: `Circle c = 2;` calls the constructor, but `Point p = 5;` and `int a[3] = 5;` are errors.

| Strict | Casts |
| --- | --- |
| `int x{2.5};` is an error | `int x = 2.5;` gives 2 |
| `Point p{1.5, 2};` is an error | `Point p = {1.5, 2};` gives 1 and 2 |
| `Circle c{2.5};` is an error | `Circle c = 2.5;` calls `Circle` with 2 |
| `int a[2]{1.5, 2};` is an error | `int a[2] = {1.5, 2};` gives 1 and 2 |

Strict means that a number must have the right type, or a smaller type of the same kind, such as `int` for `long` or `float` for `double`. Whole numbers and floating-point numbers do not mix: with `int i{5};`, `double d{i};` is an error. A constant only has to fit, so `long n{5};`, `float f{1.5};` and `double h{3};` work.

These rules are the same for both forms:

1. A value of the same type is copied. `Point q{p};` and `Point q = p;` both copy `p`.
2. Otherwise the values are used in order. They go into the elements of an array, the fields of a struct without constructors, or the parameters of a constructor. An element or field that is an array or a struct can have its own braces inside.
3. Too many values is an error.
4. Elements and fields without a value get their default, or zero if they have none. A constructor needs a value for every parameter. Constructors cannot have `auto` or `...` parameters.
5. Each value of a constructor fills one parameter. Inner braces fill a parameter that is an array or an object, taken by value or const reference. `Total t{{1, 2, 3}};` gives one array, and a constructor with two arrays takes `{{1, 2}, {3}}`.
6. When no constructor takes the values that way, all of them together fill the array of a constructor whose only parameter is an array. `Total t{1, 2, 3};` is short for `Total t{{1, 2, 3}};`. An array of `char` is only filled from `char` values, so a number never becomes text.

#### Values with and without a type

A type followed by braces is a value of that type: `Point{1, 2}` is a `Point` and `int[]{1, 2, 3}` is an array of three `int`. It can be used wherever a value can: as an argument, in `return`, in a loop, or after `auto x =`. An extent can be written, as in `int[4]{1, 2}`, and must be known at compile time. The values inside are strict.

Braces without a type are not a value. They take their type from the place they fill: a field, an element or a parameter. When two types fit, it is an error, and writing the type decides:

```cpp
struct Shape { Shape(const Point& p) { } Shape(const int[]& items) { } };

Shape a{{1, 2}};         // error: a Point or an array?
Shape b{Point{1, 2}};
Shape c{int[]{1, 2}};
```

A value that has a type is checked by that type. Two structs with the same fields are still different types, and neither becomes the other.

`T& x{y}` and `T& x = y` make another name for `y` and copy nothing. If `y` is a temporary object or array, `x` keeps it.

The cast of `=` reaches everything inside its braces, except a value that names its own type. `Point p = {Circle{2.5}.area, 1};` is an error because `Circle{2.5}` is strict. `new T{...}` is strict too, and so are values in the braces of a loop.

`T x;` without a value calls the constructor without parameters, or gives fields their defaults. Numbers and pointers without a default keep whatever was in memory.

These rules are for creating a value. Everywhere else, in arguments, returned values and later assignments, a number can be cast but an object cannot: it must already have the right type. `Circle c = 2;` creates a `Circle` from 2, while `c = 2;` and `area(2)` would have to turn an `int` into a `Circle`, so they are errors. Write `c = Circle{2};` and `area(Circle{2})`.

### Details

```cpp
struct Sample {
    const int id;
    int value = 1;

    Sample(int n) {
        value{n * 2};
        id{n};
    }

    Sample(const Sample& source) {
        id{source.id};
        value{source.value};
    }

    int get() const { return value; }
};
```

The compiler collects direct constructor-body member initializers and executes them once in declaration order before ordinary statements. An explicit initializer overrides a field default. A nested object invokes default construction when omitted. Omitted primitives in a user constructor or ordinary unbraced default initialization retain uninitialized storage unless they have defaults. Omitted fields in brace aggregate initialization receive their defaults or value initialization. Required references and const fields must have an initialization path. An ordinary assignment does not initialize them.

`T x{...}` is direct initialization, `T x = expression` copies, and `T& x = expression` binds. The rules above say what happens when the types differ.

Inner braces among the values of a constructor fill an array parameter, as in `list<int> a{{1, 2, 3}};`, or build an object parameter. An array parameter whose element type matches every value is preferred, and several equal choices are an error. An array parameter with a fixed extent can get fewer values when its elements have a default. The array lives until the full expression ends.

A borrow stores an address, and an owning reference can use the temporary's storage directly. A member's borrow-versus-own classification must agree across construction paths. Each borrowed member takes an eight-byte address on x64. Each owning member takes exactly the owned representation. Member copying replicates a borrow and independently copies an owned value. Member assignment writes through the existing reference, preserving its binding. Pointer members copy their addresses. Custom copy constructors and assignment operators override memberwise behavior when selected. Implicit assignment is unavailable when a required field is const or unassignable.

A by-value return uses caller-provided payload storage. Returning a brace temporary or forwarding an object value call can construct directly in the payload. A local lvalue return copies. Copy initialization from a returned temporary preserves the copy constructor effect and destroys the temporary. Reference binding to a returned temporary directly owns that result and runs its destructor at the end of the owning scope. A reference return transfers an address without extending the referent's lifetime.

## Destruction and calls

Automatic objects and owning references are destroyed in reverse construction order, before leaving a scope or reclaiming its runtime array storage. A destructor body runs before its owned fields are destroyed in reverse declaration order. Elements are destroyed in reverse order. Borrowed references and raw pointers have no destruction effect on their targets. An explicit `x.~T()` leaves storage and aliases in place and cancels identifiable automatic cleanup for that lifetime. A named local can be reconstructed in the same storage.

Methods use `x.member`, `ptr->member`, implicit field lookup, and `this`. In a `const` method the object is const. Static functions have no receiver. Static fields and namespace globals use program storage addressed by a native symbol. Initialization runs before `main` and object destruction runs in reverse order after it.

Functions, methods, constructors, and operators resolve overloads at compile time. Exact types have the lowest conversion cost, followed by reference qualification and supported conversions. A candidate must be at least as good in every argument and better in at least one to dominate another candidate. An undominated tie is ambiguous. Underlying parameter types alone determine whether changing value/reference passing would create an invalid duplicate signature. Return type alone does not distinguish overloads. `operator=` inside its type and ordinary arithmetic, bitwise, comparison, subscript and increment/decrement overloads require an object operand. Address-of, short-circuit operators, and native introspection remain built in. Binary operator AND is independent of unary address-of.

### Operators and this

An operator names every operand, inside a type and outside it. Inside a type it can use the private members of all operands of that type.

~~~cpp
struct Money {
private:
    int cents;
public:
    Money(int n) { cents = n; }
    void operator+=(Money& left, const Money& right) { left.cents += right.cents; }
    bool operator==(const Money& left, const Money& right) { return left.cents == right.cents; }
    bool operator<(const Money& left, const Money& right) { return left.cents < right.cents; }
};
~~~

`operator=` must be inside its type. The left operand of an assignment operator is a reference it can change. With the result type `void`, the expression gives back the left operand, so `(a += b) += c` changes `a` twice. `!=` follows from `==`, and `>`, `<=` and `>=` follow from `<`, unless the type has its own. The `==` or `<` they follow from must return `bool`, except for `>`. Postfix `++` and `--` take an unused `int` as second operand.

`operator countof` takes one operand and returns an integer. It makes `countof(object)` work, and together with `operator[]` it lets a loop go over the object's elements.

~~~cpp
struct Scores {
    int v[10];
    int used;
    int& operator[](Scores& scores, long i) { return scores.v[i]; }
    long operator countof(const Scores& scores) { return scores.used; }
};

for (int& x : scores) x += 1;
~~~

Operators can be templates, inside a type and outside it.

~~~cpp
struct Meters {
    double value;
    bool operator==(const Meters& left, const Meters& right) { return left.value == right.value; }
    template<T> bool operator==(const Meters& left, const T& right) { return left.value == (double)right; }
};
~~~

An operator that fits its operands as written wins over a template. Adding `const` and passing an array of any size still count as fitting. A template wins over an operator that needs a conversion. A template `operator=` is never used to assign an object of the same type.

In a method, constructor or destructor `this` is the object itself. Write `this.value` or `return this`. Its address is `&this`. Operators and static functions have no `this`.

An array reference can be written `const int[]& items` or `const int (&items)[]`. Both mean the same.

## Unions, enumerations, and lexical names

Union fields all begin at offset zero. Size is the largest field size, rounded for the selected layout. Reads and writes use the selected field's primitive representation. A smaller write changes only its own bytes. Unions carry no active-member field. Nontrivial fields have explicit scoped construction and destruction.

`enum Color : unsigned char { Red, Green, Blue }` defines a distinct scoped type and uses the chosen integer representation. An omitted underlying type means `int`. Numbering begins at zero, advances after explicit values, and rejects overflow. Values can be compared for equality with the same enum and used in a switch. Explicit integer casts permit unnamed values. Named entries require qualification outside their enum declaration.

Namespaces nest and group names lexically. `typedef` creates an alias without a new type identity. The compiler accepts alias declarations in namespaces, aggregate definitions, and blocks. `using` syntax is outside Order. Enumerators and fixed field extents use the compiler's constant expression evaluator, including literal arithmetic and supported native introspection. Ordinary `const` can still be initialized at runtime.

## Full expressions and explicit lifetimes

An object temporary stays alive through its full expression. Calls, reference-returning receivers, arithmetic, and the executed arm of a conditional or short-circuit expression can all contribute temporaries. Their destructors run in reverse construction order after the result is used, including after initialization or copying to a return destination. A control-flow condition ends its full expression before control enters the selected statement. Binding a reference to an object value can extend the temporary's lifetime to the owning scope. Binding to a reference returned by a temporary's method borrows the referent and gives the receiver no lifetime extension.

A union declaration without an initializer reserves overlap storage. Construction selects a member using `d.member{args};`, `U d.member{args};`, or `U d.member = source;`. The last form uses copy construction. Assignment to a member presupposes its lifetime for nontrivial types. Brace construction operates at the member's own address. It can use a reference or a pointer to reach the storage. The compiler captures the constructed address and destroys that object on exit from its construction scope, in order with other objects in the scope. The union's storage can outlive that scope.

An explicit destructor ends the constructed object's lifetime without releasing its storage. A subsequent construction can reuse the same address. When the compiler identifies the corresponding cleanup, explicit destruction cancels it. Construction over an identifiable live object is rejected or trapped if the transition depends on runtime control flow. Destruction through an unrelated alias, overlapping objects beyond the compiler's lexical analysis, and the use of expired storage remain unsafe. No active-member field is added.

Whole-union copying and assignment require a trivial representation. Explicit member copy construction and assignment invoke that member's ordinary operations. Primitive punning remains available.

A caller-known array result uses caller-provided payload storage. An unknown-size nontrivial array result can be constructed in retained space on the ordinary stack. Elements keep their construction addresses. Where a return copies a named array, it invokes element copy construction and destroys the original array. An owning reference can acquire the result without another copy. Ordinary value initialization copies and then destroys the returned temporary.

## Manual heap storage

`new T` requests storage for one `T` and applies ordinary declaration initialization. For example, `new int` leaves the value uninitialized, `new int{}` sets it to zero, and `new int{42}` sets it to 42. Constructors and aggregate initializers target the allocated address directly. A successful allocation extends the storage lifetime until explicit deallocation. A reference bound to `*p` borrows that storage.

`new T[d1][d2]` returns a pointer to a complete array. Explicit extent expressions are evaluated once for the allocation. A single contiguous allocation holds the row-major elements. Constructors run in ascending row-major order. Brace lists initialize supplied elements and apply ordinary array initialization rules to the remainder. The allocation includes only the requested payload; zero-sized payloads still receive a releasable address on success. Invalid constant extents are rejected. An unrepresentable required size or platform allocation failure produces null. Constructors and initializers that require allocated storage run only after success.

### Array pointer types and shape

Modifiers compose from the base type outward. `int*[100]` is an array of 100 integer pointers. `int[100]*` points to an array of 100 integers, `int*[100]*` points to an array of 100 integer pointers, and `int[100]**` points to a fixed array pointer. The existing `int a[100]` declaration and `&a` element-address rule remain available. There is no implicit array decay. A cast such as `(int*)p` explicitly discards the array pointer's shape. A cast from a raw address cannot recover runtime extents. A cast to a fixed array pointer supplies the declared fixed shape, with storage validity left to the programmer.

For an array pointer `p`, `*p` denotes the array, `(*p)[i]` accesses an element, and `p[i]` offsets by whole arrays and yields another pointer. Pointer arithmetic scales by the byte size of the entire pointee. On x64, `sizeof(p)` is eight and `sizeof(*p)` is the pointee byte size. A rectangular subarray has the remaining dimensions. Runtime size expressions can use the current compiler-managed shape without evaluating the pointer's address when the shape is available independently.

A fixed dimension is a type constant. An explicit runtime extent in a declaration, such as `int[n]* p`, sets a constraint when the variable is initialized. Future changes to `n` do not change the constraint. Statically provable mismatches are errors. A mismatched non-null runtime assignment or conversion traps. Empty brackets in `int[]* p` designate an inferred dimension. Inferred dimensions follow the incoming non-null pointer on reassignment and update together. Reassignment leaves previous allocations alive. Null assignment preserves established local dimensions.

Private Order calls carry runtime dimensions separately from the address. A pointer reference such as `int[]*& r` aliases the address and associated extent slots, so reassignment through `r` updates the original binding. References cannot weaken a pointer binding's shape restrictions. Runtime array pointers can live in function bindings, temporaries, arguments and results. They cannot occur as fields, globals, array elements, or behind another raw pointer. Fixed-size pointer types can use ordinary raw storage. Foreign signatures cannot require runtime extent transport. Use a raw pointer conversion when the foreign function expects an element address.

### Deallocation and raw operations

- `delete p;` destroys one typed object if its type requires destruction, then releases the allocation. `delete p[];` takes an array pointer, destroys elements in reverse row-major construction order, and releases the complete allocation. Trivial destruction requires no element loop. Both evaluate the operand once, skip null addresses, and leave the pointer binding alone. Array deletion counts and prefix brackets are invalid.
- `alloc(size)` takes an integer byte count converted to `unsigned long` and returns a raw `void*`. The bytes are uninitialized. `free p;` releases the allocation without running a destructor, including when `p` is a typed address. Freeing null has no effect.
- `realloc(p, size)` requires a mutable `void*` lvalue. It returns `bool`. Success updates the lvalue and preserves bytes up to the smaller logical size. Failure leaves the address and bytes intact. A null input requests a new allocation, and a zero request produces a releasable zero-sized allocation on success. Resizing may move the allocation and never runs object lifetime operations.

An object can be constructed explicitly with `(*p){args};` using suitable raw storage. The object then has the construction scope's cleanup obligation while the allocation is still managed manually. An explicit destructor can end that obligation when the compiler recognizes the same lifetime. Destruction followed by reconstruction reuses the address. A manually destroyed object created with `new` can be followed by `free p;`. Aliases into freed or moved storage may dangle. The allocator supplies bytes and suitable alignment, while Order supplies initialization, shape and destruction semantics.

## Generics and deduction

`template<T, int N = 3>` declares a type parameter and an integral value parameter. Ordinary function templates resolve explicit arguments in declaration order, then deduce missing arguments from parameter types and constant extents, then from a concrete expected return type, then from defaults. Explicit arguments can allow ordinary parameter conversions. Conflicting deductions reject the candidate. Concrete instantiations use the ordinary type checker and native calling convention. Independent `auto` parameters deduce independently. Exact non-template overloads take priority over deduced templates, followed by ordinary overloads that require conversions. Unresolved ties are errors. After conversion ranking, a template pattern that matches a strict subset of another pattern takes precedence.

Aggregate templates produce concrete layouts. Dependent applications instantiate after their types and value arguments are known. Structural deduction can recover arguments from matching aggregate specializations and transparent pointer and array aliases. Alias templates are transparent. Member function templates have separate parameters. Template member bodies are parsed even when unused and checked when selected. Known template conditions discard unreachable branches. Instantiation has diagnostic depth and count limits. A local `auto` deduces from its initializer. A single deduced return is an ordinary concrete type. Value and reference binding follow their existing rules.

## Parameter sequences and function pointers

A final `T... args` parameter is a same-type parameter sequence. A final `auto... args` deduces each parameter independently. `args[i]` requires a valid compile-time index and `args...` expands into individual call arguments. `for (auto& item : args)` expands to scoped iterations with ordinary cleanup, break, and continue. The sequence itself is outside the object type system.

`countof(array)` returns the immediate dimension as `unsigned long`. Runtime arrays use their captured extents. `countof(args)` is constant per specialization. Obtain an array pointer's count through `countof(*p)`. For an object, `countof(object)` calls its `operator countof`.

`int(int, int)*` is an eight-byte address of code with a concrete signature. Take a function's address with `&name` and call a pointer with `(*pointer)(...)`. A concrete expected signature can resolve an overloaded address. Function code has no object size, and arithmetic on a pointer directly to code is invalid. A signature that exposes private Order metadata, references, or aggregate calling conventions cannot be passed as an ordinary native callback.

## Preprocessing and composition

`#include "file.ord"` searches the containing directory first and then each `-I` directory in command-line order. It includes each canonical file once, including in cycles. Object-like and function-like `#define` replacements operate on tokens. `#undef` removes a definition. `#if`, `#ifdef`, `#ifndef`, `#elif`, `#else`, and `#endif` choose active source. Conditions use integral operations and `defined`, with unknown identifiers treated as zero. `WINDOWS` starts defined to 1 for this target.

`#compose NAME { ... }` substitutes its enclosed tokens at uses of `NAME`. The outer braces delimit the replacement. Declarations are checked in their insertion context. Included tokens retain their original file and line. Macro body tokens are attributed to the expansion site.

Use `-D NAME` for a replacement of 1 or `-D NAME=value` for a token replacement before preprocessing. Within a directive, a trailing backslash at a token boundary continues onto the next physical line. Function-like arguments split on commas outside nested delimiters. Stringification with `#p` quotes the unexpanded argument and normalizes intervening whitespace. `a ## b` joins adjacent unexpanded boundary tokens into one lexed token before rescanning. Empty arguments can act as placeholders. Expansion recursion, malformed operators and excessive nesting are errors. Current limits include 64 nested includes, 96 expansion levels and a two-million-token work budget.

## Runtime-determined types

A heterogeneous `auto` result selects one of a finite set of concrete types. Its payload uses the selected type's declared size and alignment. A separate compiler-managed discriminator identifies the type. An initialized binding keeps its type. Assignment picks ordinary conversion or assignment for that concrete type. A concrete operation must be valid for all remaining alternatives. Const qualification applies to the concrete object through both a binding and its aliases. A by-value copy can remove top-level const while retaining pointee qualification. The compiler resolves operator overloads and template calls for the reachable combinations, including direct correlations.

`typeof(x) == T` tests type identity. Narrowing also applies to `&&` and `||` right operands and to conditional expression branches. `typeof(x) y = value;` initializes a new binding with the selected type. Static type tests fold. `sizeof(x)` and `countof(x)` use concrete size and shape. A result-producing call can execute to establish information unavailable independently. Runtime selections can include fixed arrays, arrays with runtime extents, and runtime-shaped array pointers. Their extents travel separately from their addresses and type tags. A pointer reference preserves access to its mutable extent storage. `countof` requires array types only among the alternatives that remain reachable.

A pointer retains an ordinary address and carries its interpretation separately. A cast to a raw pointer discards that information. References alias the selected object. Return construction precedes callee cleanup, and scope and full-expression cleanup dispatch to the selected destructor. Live nontrivial payloads keep their construction addresses during stack transfer. Persistent heterogeneous object layouts are outside the implementation. [Current limitations](../KNOWN_LIMITATIONS.md)

## Native boundaries

An application uses `int main()`. Named DLL imports use `extern "name.dll"`. The native boundary accepts primitive values, raw pointers, compatible callbacks and restricted fixed-layout records. Foreign variadic calls perform Win64 promotions only on trailing arguments. Foreign array, reference and runtime-dependent representations remain unsupported. Inheritance, exceptions, and library facilities remain deferred. See [limitations](../KNOWN_LIMITATIONS.md).



## Separate runtime results

An ordinary free function can use either inferred or explicit return information. In the [two-unit example](../examples/alpha/shared.ordh), `auto choose(bool flag);` imports the provider's complete ordered result set before the caller is lowered. Compile the provider first. See [link commands](NATIVE_LINKING.md#inferred-returns).

~~~cpp
private auto choices(bool b){ if(b)return 10; return 3.14; }
typeof(choices(false)) getValue(bool condition);
auto getValue(bool b){ if(b)return 42; return 2.5; }
~~~

Here the declaration describes the whole result set of the selected overload, int then double. No call runs and the literal false does not specialize the function body. A visible zero-argument call works too. A fixed expression such as `typeof(1+2)` establishes a single type. Use `&` on the result for reference passing. The implementation must agree with the types, their order and the passing mode. The declaration can be checked independently of the implementing object when its expression is fully typed locally. A referenced bodyless auto function itself needs interface metadata. Cyclic contracts without sufficient information are errors. Local runtime type selection follows the separate expression rules above.

A discriminator indexes that ordered set starting at zero. For scalar-only alternatives, the private ABI carries the payload in a register and a separate tag destination. Alternatives requiring storage use the existing caller/callee stack protocol. Runtime dimensions travel separately from the address. A reference result aliases its referent without transferring ownership. In separately compiled functions even explicit dependent array results use the stack protocol so callers need no access to the definition. Ordinary pointers remain eight bytes.

## Compiler optimization

The -O0, -O1, and -O2 compiler options affect implementation choices. Semantic checking, instantiation, integer overflow and conversion rules, cleanup and reference lifetimes apply at every level. The backend may reuse dead storage, omit unobservable computation, and forward directly into a compatible result destination when that preserves the language-visible behavior of a defined program. The compiler's stack and register layout is implementation-specific.


## Compilation units and storage in 0.11.0 Alpha

Executable startup supplies the process exit call. Compiling a unit that defines main does not itself require ExitProcess. Explicit foreign calls and operations that use the Windows heap retain their required imports.

A declared non-template member can be defined in the enclosing namespace using the owner name and `::`. Constructor and destructor definitions omit a return type. An uninitialized static field declaration in unit mode denotes external storage. Provide a single matching qualified definition for a shared field. Initialized in-class static fields share an address, initialization and destruction in each linked image. Template specializations have distinct storage. Separate executables and DLLs each have their own identity. Use an exported accessor when sharing across images. Program startup visits selected linked units in contribution order. Normal exit reverses that order. An archive member is not selected merely because it contains a global initializer.

The Win64 boundary permits recursively compatible records and unions with fixed nonempty arrays, enum fields, scalars and ordinary pointers. An aggregate callback in a foreign signature uses Win64 argument and return transport. Private Order calls keep the Order convention. Never pass a function address with a different convention through a raw cast.

Each input is preprocessed and type-checked independently. An included file contributes declarations in its inclusion context. File extensions do not change header semantics. A free function with a known representation can be declared with a trailing semicolon. An external global declaration uses `extern T name;`. A definition in the same unit must agree with the declaration. Units that include the same public function or global share one copy, as described in the [unit contract](NATIVE_LINKING.md#unit-contract). Top-level `private` limits a function, global, type or template to the file that declares it, as described in [private items](#private-items). Name lookup and overloading remain lexical within each translation unit.

### Types in any order

Structs, classes, unions, enums, typedefs and type templates can be used above the line that declares them, in one file and across included files. A declaration such as `struct Node;` is allowed but not needed. Files can include each other.

~~~cpp
int area(Size size) { return size.width * size.height; }
struct Size { int width; int height; };
~~~

* A variable, parameter, field or function keeps its name when a type further down has the same one.
* In a namespace, a type of that namespace wins over an outer one with the same name, even when it stands further down.
* A type cannot need itself. Two structs can hold pointers to each other, but one cannot contain the other both ways.
* Block aliases, macros and the setup of globals keep their written order.

### Private items

Write `private` first on a function, global, struct, class, union, enum, typedef or template in global or namespace scope to keep it in its own file.

~~~cpp
// math.ord
private struct Range { int low; int high; };
private int helper() { return 1; }
int add(int a, int b) { return a + b + helper(); }
~~~

A file that includes `math.ord` can call `add` but naming `helper` is an error. That file can declare its own private `helper`. A public template still reaches the private items beside it when another file instantiates it. The rule follows the file where the name is spelled, so a macro that names a private item works only in the file that declares it. A private item also has private linkage: each compilation unit that includes the file gets its own copy. One file cannot declare a private and a public item with the same name (or the same signature, for functions). A public item in another file does not conflict: the private one is used in its own file and the public one everywhere else.

Two files can each have a private type with the same name. They are different types. A public function can return or accept a private type. Another file can hold such a value with `auto` and use its public members, but cannot name the type. Members and static fields of a private type are separate in each compilation unit. Write `private` before `@layout`. Namespaces, `main` and `extern` declarations cannot be private. At file level `static` is an error. Inside a type `static` keeps its meaning and `private:` still starts a section.

Order calls use the private ABI. A DLL import supplies a DLL name in the Win64 declaration. A declaration without a DLL filename denotes a foreign COFF symbol. A definition with `@export extern` exposes a C-compatible DLL name. The [native linking rules](NATIVE_LINKING.md) specify layout restrictions, return transport, variadic promotion and initialization order.

The [concurrency specification](CONCURRENCY.md) defines integer, Boolean and pointer atomic storage, qualified references, memory orders, intrinsics and the restrictions on conflicting accesses. An ordinary assignment with an atomic read on the right remains two accesses. The [assembly subset](NATIVE_LINKING.md#direct-assembly) admits a single literal instruction at each compiler barrier. Neither facility introduces a scheduler or a library.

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
