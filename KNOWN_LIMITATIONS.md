# Alpha limitations

## Intentional semantics

Order is unsafe. No automatic bounds checks, ownership enforcement or synchronization protect raw pointers. Dangling references, invalid union lifetimes, races, source overreads from array widening and invalid runtime sizes can cause undefined behavior. A static member is shared within one linked image. To share across DLLs use a native interface. Allocation and deallocation must agree.

## Implementation restrictions

- Windows x64 only. Use the Microsoft x64 assembler and linker. Use lowercase input extensions and distinct object output names. Syntax, diagnostics, object metadata and the private ABI can change. Rebuild all units together.
- In separate units a bare non-template static member declaration needs a single qualified definition. Keep header definitions identical. Fingerprints compare layouts and initializer structure but cannot prove arbitrary helper bodies equivalent. Archive validation also sees unselected members. Trust only known object files and libraries.
- Inferred interfaces need an already built provider and compatible locally visible type declarations. The compiler checks metadata consistency without tracking source dates. Function-pointer results cannot be serialized as inferred interfaces. Give a concrete signature. Explicit typeof contracts target ordinary free functions. Avoid additional pointer or const modifiers on the contract and layouts first instantiated only in that expression. Break unresolved inference cycles with explicit types.
- The Win64 boundary excludes private runtime shapes, references and heterogeneous results. Use plain compatible records and native signatures. Keep loader-lock operations minimal. Debug information for optimized locals, aggregates and stack transfers is incomplete.
- Runtime arrays and some returned objects consume stack space. A nontrivial return can retain part of its callee frame. Overlapping representation changes may need a stack snapshot. Very deep recursion or large allocations can exhaust the stack.
- Atomic qualification protects the declared storage. Indirect pointers to atomic storage and atomic reference returns are unsupported. See [concurrency](docs/CONCURRENCY.md). No additional atomic syntax or synchronization is implied.
- Optimization is workload dependent. See the [benchmark results](benchmarks/README.md). The compiler and test suite cannot establish exhaustive correctness.

## Deferred work

Inheritance, exceptions, modules, garbage collection, a standard library, other targets and a language server are outside this release. Further atomic design, richer debugging and ABI stabilization remain open.
