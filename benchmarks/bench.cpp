#define WIN32_LEAN_AND_MEAN
#include <windows.h>

extern "C" unsigned long long stack_minimum;
unsigned long long stack_minimum;
extern "C" unsigned long long StackPointer();
namespace {
unsigned int seed = 314159265u;
LARGE_INTEGER start, frequency, stop;
unsigned int result;
unsigned long long baseline, retained;
HANDLE input, output;

void fail() { ExitProcess(6); }

void initialize() {
    input = GetStdHandle(STD_INPUT_HANDLE);
    output = GetStdHandle(STD_OUTPUT_HANDLE);
    DWORD_PTR process_mask, system_mask;
    if (!GetProcessAffinityMask(GetCurrentProcess(), &process_mask, &system_mask) ||
        !QueryPerformanceFrequency(&frequency)) fail();
    DWORD_PTR selected = process_mask & 4;
    if (!selected) selected = process_mask & (0 - process_mask);
    if (!SetThreadAffinityMask(GetCurrentThread(), selected)) fail();
}

void field(char*& out, unsigned long long value, char end) {
    char reversed[24];
    unsigned count = 0;
    do {
        reversed[count++] = static_cast<char>('0' + value % 10);
        value /= 10;
    } while (value);
    while (count) *out++ = reversed[--count];
    *out++ = end;
}
}

extern "C" int BenchNext(unsigned int* value) {
    if (!input) initialize();
    char command;
    DWORD read;
    if (!ReadFile(input, &command, 1, &read, nullptr) || read != 1 || command == 'q') return 0;
    if (command != 'x') fail();
    seed = seed * 1664525u + 1013904223u;
    *value = seed;
    return 1;
}

extern "C" unsigned int BenchStart() {
    retained = 0;
    stack_minimum = ~0ull;
    baseline = StackPointer();
    QueryPerformanceCounter(&start);
    return seed;
}

extern "C" void Retained(unsigned long long bytes) { if (bytes > retained) retained = bytes; }

extern "C" void BenchStop(unsigned int value) {
    QueryPerformanceCounter(&stop);
    result = value;
}

extern "C" void BenchMetadata(unsigned int bytes) {
    char buffer[144];
    auto* tail = buffer;
    field(tail, static_cast<unsigned long long>(stop.QuadPart - start.QuadPart), ',');
    field(tail, static_cast<unsigned long long>(frequency.QuadPart), ',');
    field(tail, seed, ',');
    field(tail, result, ',');
    field(tail, bytes, ',');
    field(tail, stack_minimum < baseline ? baseline - stack_minimum : 0, ',');
    field(tail, retained, '\n');
    DWORD written;
    const auto length = static_cast<DWORD>(tail - buffer);
    if (!WriteFile(output, buffer, length, &written, nullptr) || written != length) fail();
}
