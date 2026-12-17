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
