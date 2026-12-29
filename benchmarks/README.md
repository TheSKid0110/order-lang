# Measuring Order and MSVC

Benchmark code is [MIT licensed](LICENSE.txt). Measurements may be reused without attribution.

The published measurements are from Order 0.10.0. The MSVC comparison has not been rerun for 0.10.5.

The geometric mean of Order -O2 execution time divided by MSVC /O2 time was **1.372×** on one Windows x64 host across 35 matched workloads. Lower is faster. Order took about 37.2% longer by this measure. Six matched workloads had lower Order medians. This result does not predict performance on another machine or application.

The host used an Intel Core i5-11400H, Windows build 10.0.26300.10251 and MSVC 19.44.35227. Measurements used rotating execution order, QueryPerformanceCounter, four warm-ups and 32 timed trials per configuration. Each workload contributes one equally weighted ratio of medians. Five additional representation comparisons are excluded from the headline. Some verification jobs ran concurrently. The timed alpha build preceded final changes. All 120 linked Order code sections were independently rebuilt with the release binary and matched the timed SHA-256 hashes.

[Trials](results/trials.csv) and [summary](results/summary.csv) contain Order and MSVC rows for 40 workloads at three levels. The original run included another compiler version. Those rows are excluded, so execution-order numbers have gaps. The published comparison retains the original observations. Running just two compilers changes scheduling.

## Recalculate and rerun

In this benchmarks directory use Node.js 22 or newer. The first command only reads the supplied CSV and checks paired seeds, digests and payload sizes. A full rerun requires Microsoft's x64 Native Tools prompt with cl.exe, ml64.exe, link.exe, dumpbin.exe, the Windows SDK and the supplied Order compiler.

~~~bat
node score.mjs
node run.mjs --no-controls --warmups=4 --trials=32 --out=local-run
node score.mjs local-run
~~~

Use a fresh output folder. For a quick harness check add --only=simple-loop and skip scoring that partial run. The generator uses workloads.mjs and specific.mjs with driver.txt, the benchmark API, a C++ timing DLL and a stack probe. It emits both source variants for inspection. Timings exclude separate instrumented stack samples. Check for zero build and measurement failures before interpreting results. Generated logs, maps, paths and binaries are local artifacts. Do not commit the output directory.
