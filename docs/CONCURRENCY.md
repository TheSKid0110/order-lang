# Order 0.10.10 Alpha concurrency

The operating system creates and joins threads. The compiler supplies no scheduler, thread pool, locks or reference counting. [The numerical example](../examples/systems/threads.ord) publishes four independent partial sums, uses a shared atomic total and waits for worker termination before its stack parameters expire.

## Storage and operations

Use `@atomic` on a mutable local, global or field in a non-union `@layout("win64")` record. Every enclosing record must preserve alignment. Supported types are signed or unsigned char, short, int and long, bool and ordinary data pointers. The annotation on `@atomic int* p` protects the address value. Its pointee remains ordinary. The compiler rejects implicit record copies containing atomic fields. Initialize before publication. Storage and natural alignment are 1, 2, 4 and 8 bytes respectively. An external declaration uses `@atomic extern int count;`. Do not expose this storage through ordinary pointers, references or unqualified foreign data declarations. Direct address-taking and ordinary reference binding are rejected. Reading a value into an ordinary temporary makes a snapshot.

~~~cpp
@atomic int count{0};
int publish(int value){
    atomic_store(count,value,memory_order::release);
    return atomic_load(count,memory_order::acquire);
}
~~~

| Operation | Result | Native operation |
| --- | --- | --- |
| count or atomic_load(count) | Observed value | Aligned MOV |
| count = v or atomic_store(count,v) | Stored value | XCHG for sequential consistency, MOV for relaxed or release |
| ++count, --count, count += n, count -= n | New value | LOCK XADD |
| count++, count-- | Previous value | LOCK XADD |
| atomic_exchange(count,v) | Previous value | XCHG |
| atomic_compare_exchange(count,expected,desired) | True if the write occurred | LOCK CMPXCHG |
| count &= mask, count \|= mask, count ^= mask | New value | LOCK CMPXCHG retry loop |

Use `@atomic int& r=count;` or `void increment(@atomic int& r){r++;}` for mutable aliases. They require a matching atomic place. Plain value parameters receive snapshots. Qualification of an indirect pointer to an atomic object and atomic reference returns remain unsupported. Integer updates truncate to storage width. Bool accepts loads, stores, exchange and CAS. Pointer increments use element stride, with byte stride for void. Updates wrap at that width. Compare-and-exchange is strong and takes expected by value. A mismatch leaves storage unchanged and returns false. No spurious failure is allowed. The expression `count = count + 1;` performs a load, a calculation and a separate store. Other threads can intervene between the two memory operations.

## Memory model

The optional last argument of each intrinsic is a constant order number. Its omission means sequential consistency. The provisional names `memory_order::relaxed`, `memory_order::acquire`, `memory_order::release`, `memory_order::acq_rel` and `memory_order::seq_cst` map to 0 through 4 respectively. Ordinary lookup takes precedence. The numbers remain valid.

| Code | Meaning | Valid operations |
| --- | --- | --- |
| 0 | Relaxed | All |
| 1 | Acquire | Load, exchange, compare-and-exchange |
| 2 | Release | Store, exchange, compare-and-exchange |
| 3 | Acquire and release | Exchange, compare-and-exchange |
| 4 | Sequentially consistent | All |

Every atomic object has a modification order. A relaxed access guarantees indivisibility and coherence for that object. A release publishes earlier accesses. An acquire observing that release, or its uninterrupted sequence of subsequent atomic read-modify-write operations, makes the published accesses visible to the acquiring thread. Program order and these synchronization edges form a transitive happens-before relation. Sequentially consistent operations also participate in a single order consistent with those edges and modification order. Failed compare-and-exchange performs a load, with no release effect. The native exchange and compare-and-exchange instructions can provide stronger ordering than requested.

Two conflicting non-atomic accesses in different threads, at least one a write, with neither ordered before the other, have undefined behavior. Use suitable OS synchronization or publish with a release and acquire. Ordinary variables remain ordinary. Do not mix ordinary and atomic accesses to one storage location. Unchecked casts and external assembly remain the programmer's responsibility.

See [the threaded application](../examples/stability/threads.ord).

© 2026 Order Project · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Example code may be reused without attribution.
