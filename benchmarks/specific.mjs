
const measured = (id, rationale, order, msvc) => ({id,rationale,order,msvc,specific:true});

const runtimeOrder = `
template<T> T poly(T x) { return x*x+(T)7; }
auto choose(bool small, unsigned int x) {
    if (small) return (unsigned short)x;
    return x;
}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<650000u;++i) {
        auto& x=choose((result&1u)!=0u,result^i);
        TYPE_BODY
    }
    return result;
}
unsigned int payload() {return 4u;}
`;
const runtimeCpp = `
#include <variant>
template<class T> T poly(T x) { return (T)((unsigned int)x*(unsigned int)x+7u); }
using Choice = std::variant<unsigned short,unsigned int>;
Choice choose(bool small, unsigned int x) {
    if (small) return (unsigned short)x;
    return x;
}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<650000u;++i) {
        Choice x=choose((result&1u)!=0u,result^i);
        TYPE_BODY
    }
    return result;
}
unsigned int payload() {return sizeof(Choice);}
`;
const arrayOrder = `
unsigned int[] make(unsigned int seed) {
    unsigned int n=32u+(seed&63u);
    unsigned int data[n];
    for (unsigned int i=0u;i<n;++i) data[i]=seed*33u+i;
    #if STACK_SAMPLE
    SampleStack();
    #endif
    return data;
}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<30000u;++i) {
        unsigned long base=0ul;
        #if STACK_SAMPLE
        base=StackPointer();
        #endif
        unsigned int& data[]=make(result);
        #if STACK_SAMPLE
        Retained(base-StackPointer());
        #endif
        result=(result*33u)^data[0]^(data[(int)countof(data)-1]+(unsigned int)countof(data));
    }
    return result;
}
unsigned int payload() {return 95u*4u;}
`;
const arrayCPP = (vector) => `
#include <vector>
${vector ? 'std::vector<unsigned int> make(unsigned int n, unsigned int seed) {\n    std::vector<unsigned int> data(n);' :
'void make(unsigned int n, unsigned int seed, unsigned int* data) {'}
    for(unsigned int i=0u;i<n;++i) data[i]=seed*33u+i;
    #if STACK_SAMPLE
    SampleStack();
    #endif
    ${vector?'return data;':''}
}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    ${vector?'':'unsigned int data[95];'}
    for(unsigned int i=0u;i<30000u;++i) {
        unsigned int n=32u+(result&63u);
        #if STACK_SAMPLE
        unsigned long long base=StackPointer();
        #endif
        ${vector?'auto data=make(n,result);':'make(n,result,data);'}
        #if STACK_SAMPLE
        Retained(base-StackPointer());
        #endif
        result=(result*33u)^data[0]^(data[n-1]+n);
    }
    return result;
}
unsigned int payload() {return 95u*4u${vector?'+sizeof(std::vector<unsigned int>)':''};}
`;

export const specific = [
    measured('selected-vs-variant', 'Order holds the selected 2- or 4-byte integer payload and separate tag. std::variant has an inline discriminated maximum-sized union. Reported footprint is maximum payload for Order and sizeof(Choice) for C++.',
        runtimeOrder.replace('TYPE_BODY','if (typeof(x)==unsigned short) result=result*33u+(unsigned int)x+7u;\n        else result=result*33u+x+9u;'),
        runtimeCpp.replace('TYPE_BODY','if (const auto* p=std::get_if<unsigned short>(&x)) result=result*33u+*p+7u;\n        else result=result*33u+std::get<unsigned int>(x)+9u;')),
    measured('runtime-specialization','Order dynamically selects the concrete template specialization and narrows with typeof. C++ uses a visitor over std::variant. The unsigned short specialization explicitly wraps in both versions.',
        runtimeOrder.replace('TYPE_BODY','auto y=poly(x);\n        if (typeof(y)==unsigned short) result=result*33u+(unsigned int)y;\n        else result=result*33u+y;'),
        runtimeCpp.replace('TYPE_BODY','result=result*33u+std::visit([](auto x){return (unsigned int)poly(x);},x);')),
    measured('runtime-array-vs-vector','Order uses an exact stack allocation. C++ uses vector storage with a heap allocation, contiguous payload, and a vector control object. The maximum payload is 380 bytes. C++ vector value-initializes elements before the fill and may optimize that initialization.',
        arrayOrder, arrayCPP(true)),
    measured('unknown-return-vs-caller','Order computes a runtime extent and returns using its private stack ABI. C++ uses a reused caller buffer sized for the known maximum plus an explicit extent. The same kernel consumes the same initialized elements.',
        arrayOrder, arrayCPP(false)),
    measured('unified-reference','Order binds a mutable reference that owns a materialized temporary and another that only borrows. C++ names the owner and binds two ordinary references. There is no heap allocation.',
`
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<1100000u;++i) {
        unsigned int& owner=result*13u+i;
        unsigned int& borrower=owner;
        borrower+=(result^i);
        result=owner*33u+i;
    }
    return result;
}
unsigned int payload(){return 4u;}
`,
`
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<1100000u;++i) {
        unsigned int storage=result*13u+i;
        unsigned int& owner=storage;
        unsigned int& borrower=owner;
        borrower+=(result^i);
        result=owner*33u+i;
    }
    return result;
}
unsigned int payload(){return 4u;}
`)
];
