# Examples

Use, modify and redistribute these example programs freely, including commercially, without attribution.

Run from the extracted root. Exit codes can represent calculated results.

~~~bat
build\orderc examples\arrays.ord -o build\arrays.exe
build\arrays.exe
echo %ERRORLEVEL%
~~~

Expect 42. The function taking an array by value changes its own copy. The reference parameter changes the original.

| Topic | Starting point |
| --- | --- |
| Values and ownership | [Arrays](arrays.ord), [objects](objects.ord), [unions](union_lifetimes.ord) |
| Allocation | [Heap arrays](heap_arrays.ord), [heap objects](heap_objects.ord), [raw storage](raw_memory.ord) |
| Generic code | [Templates](templates.ord), [parameter packs](variadic.ord) |
| Runtime typing | [Alternatives](runtime_types.ord), [lifetimes](runtime_lifetimes.ord) |
| Separate units | [Provider](alpha/provider.ord), [consumer](alpha/consumer.ord), [commands](../docs/NATIVE_LINKING.md) |
| Native integration | [DLL](systems/bridge.ord), [client](systems/consume.ord), [threads](systems/threads.ord) |
| Windows | [Mandelbrot window](mandelbrot.ord) |

Build the Mandelbrot window with `build\orderc examples\mandelbrot.ord --subsystem windows -o build\mandelbrot.exe`.

Build DLLs with -dll and place them beside their consumers. Files containing only providers require -c or a linked main. Network and window demonstrations use operating system resources. Run the stability server before its matching client. The systems TCP sample expects a separate loopback echo service.
