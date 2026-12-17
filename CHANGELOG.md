# v0.10.0-alpha

Windows x64 release candidate. Publication is pending.

- Separate compilation supports inferred auto declarations from provider objects and libraries, and explicit typeof expressions. Declaration expressions do not run.
- Trivial overlapping array assignments preserve original values. Nontrivial assignments visit ascending indices.
- Initialized static members have one lifetime and address per linked image and template specialization.
- The package includes a VS Code grammar, examples, benchmark workloads and a PowerShell installation test.

Rebuild all Order objects and static libraries. Binary compatibility is experimental. See [known limitations](KNOWN_LIMITATIONS.md).
