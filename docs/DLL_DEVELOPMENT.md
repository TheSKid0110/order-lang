# Developing an Order DLL

~~~cpp
@export extern "ASM"("win64")
int add(int a,int b){return a+b;}
~~~

Build from the extracted folder. The consumer imports add by name from bridge.dll and returns zero after checking the result.

~~~bat
build\orderc -dll examples\systems\bridge.ord -o build\bridge.dll
build\orderc examples\systems\consume.ord -o build\consume.exe
build\consume.exe
dumpbin /exports build\bridge.dll
dumpbin /imports build\consume.exe
~~~

Keep the DLL beside the consumer. A matching import library is created for exports. Agree on field order, size and offsets for records. See [native signatures](NATIVE_LINKING.md#foreign-boundary).

Process attach initializes selected units. Process detach reverses cleanup. Thread notifications do no work. Loader lock makes blocking calls, new workers, COM, GUI operations and loading libraries unsafe during these phases. Put substantial work in explicit functions called outside initialization and teardown.

Agree on buffer capacities and lifetimes. Release memory through its original allocator. Stop workers and release callbacks before unloading the DLL. Use exported accessors to share state between images.

© 2026 Order Project · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Example code may be reused without attribution.
