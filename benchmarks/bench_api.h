#pragma once
extern "C" {
__declspec(dllimport) int BenchNext(unsigned int* seed);
__declspec(dllimport) unsigned int BenchStart();
__declspec(dllimport) void BenchStop(unsigned int result);
__declspec(dllimport) void BenchMetadata(unsigned int bytes);
__declspec(dllimport) unsigned long long StackPointer();
__declspec(dllimport) void SampleStack();
__declspec(dllimport) void Retained(unsigned long long bytes);
}
