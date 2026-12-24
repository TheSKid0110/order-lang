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
