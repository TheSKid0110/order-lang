const hash = 'return result;';
const count = n => `for (int i=0; i<${n}; ++i)`;
const spec = (id, rationale, code, options = {}) => ({id, rationale, code, ...options});
const arithmetic = (id, n, body, rationale, before = '') => spec(id, rationale, `
unsigned int kernel(unsigned int seed) {
    unsigned int result = seed;
    ${before}
    ${count(n)} {
        unsigned int j = (unsigned int)i;
        ${body}
    }
    ${hash}
}`);
const memory = (id, rationale, body, globals = '', prep = '', payload = '0', n = 262144) => spec(id,rationale,`
${globals}
void prepare(unsigned int seed) { ${prep} }
unsigned int payload() { return ${payload}; }
unsigned int kernel(unsigned int seed) {
    unsigned int result = seed;
    ${count(n)} {
        unsigned int j = (unsigned int)i;
        ${body}
    }
    return result;
}`);
const recursive = (id, tail) => spec(id, tail
    ? 'Order reuses a self-tail frame. Inspect whether MSVC eliminates recursion or rewrites the recurrence.'
    : 'The operation after the recursive call keeps frames live. Compare argument staging, saved registers and recursive frame cost.', `
unsigned int recurse(unsigned int n, unsigned int x) {
    #if STACK_SAMPLE
    if (n == 0u) SampleStack();
    #endif
    if (n == 0u) return x;
    return ${tail ? 'recurse(n-1u, x*33u+n)' : 'recurse(n-1u, x*33u+n) ^ (n*x)'};
}
unsigned int kernel(unsigned int seed) {
    unsigned int result = seed;
    ${count(16384)} result=recurse(20u+(result&7u), result);
    return result;
}`);
const data = 'unsigned int data[4096];';
const sorted = 'unsigned int data[4096];';
const pattern = 'for(int i=0;i<4096;++i){ seed=seed*1664525u+1013904223u; data[i]=seed; }';
export const workloads = [
    arithmetic('integer-arithmetic', 1500000, 'result = (result + j*17u) * 33u - (j ^ 113u);',
        'Unsigned wrap is shared. Compare strength reduction, arithmetic dependencies and loop-resident registers.'),
    arithmetic('integer-divrem', 700000, 'unsigned int d = (j&511u)+1u; result = (result/d + result%d)*33u+j;',
        'Quotient and remainder share operands. Inspect whether div supplies both results or the backend issues it twice.'),
    arithmetic('logic-and-shifts', 1000000, 'unsigned int n = j&127u; unsigned int l=0u; unsigned int r=0u; if (n<32u) {l=result<<n; r=result>>n;} result=(l|r)^~(result&j);',
        'The explicit range guard makes every C++ shift defined. It also reveals whether Order eliminates its redundant internal count guards.'),
    spec('floating-point','The binary-exact constants and multiply-by-power-of-two output give a comparable checksum. Inspect XMM residency and stack traffic.',`
unsigned int kernel(unsigned int seed) {
    double result = (double)(seed&255u);
    for(int i=0;i<1000000;++i) {
        double x=(double)(i&255);
        result=(result*0.625+x*0.25)/1.25+result*0.125;
    }
    return (unsigned int)(result*1024.0);
}`),
    spec('mixed-conversions','Explicit casts force identical left-operand computation types. All float-to-int conversions are in range.',`
unsigned int kernel(unsigned int seed) {
    double accumulator=(double)(seed&1023u);
    unsigned int result=seed;
    for(int i=0;i<750000;++i) {
        float f=(float)(i&127)*0.125f;
        unsigned int scaled=(unsigned int)((double)f*16.0+accumulator);
        result=(result+scaled)*17u;
        accumulator=(double)(result&1023u)*0.5;
    }
    return result;
}`),
    arithmetic('complex-cse', 1000000, 'unsigned int x=(result+j)*(result+j); result=(x+result)*(x+result)+(x^j);',
        'Repeated pure common terms stress local and global common subexpression elimination.'),
    arithmetic('register-pressure', 420000,`a+=result; b+=a+j; c^=b; d+=c; e^=d; f+=e; g^=f; h+=g; k^=h;
        result=a+(b*(c+(d*(e+(f*(g+(h*k)))))));`,
        'Nine live recurrence values and a right-associated expression expose whole-function vs expression-only allocation.',
        'unsigned int a=seed+1u,b=seed+2u,c=seed+3u,d=seed+4u,e=seed+5u,f=seed+6u,g=seed+7u,h=seed+8u,k=seed+9u;'),
    arithmetic('simple-loop', 2300000, 'result += (j ^ seed)&127u;',
        'A reducible unsigned sum allows loop vectorization and unrolling even though scalar iteration is legal.'),
    spec('nested-loops','Check loop induction, invariants and unrolling without introducing memory traffic in the source.',`
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<1200u;++i)
        for(unsigned int j=0u;j<900u;++j)
            result=(result*17u)^(i+j+seed);
    return result;
}`),
    arithmetic('conditional-branches', 1300000, 'if ((result&64u)!=0u) result=(result*13u)^j; else result=(result*31u)+j;',
        'A data-dependent branch permits prediction or branchless selection; the wrapping checksum depends on decisions.'),
    arithmetic('switch', 1000000, `switch (result&7u) {
            case 0: result=result*11u+j; break;
            case 1: result=result*13u^j; break;
            case 2: result=result*17u+j; break;
            case 3: result=result*19u^j; break;
            case 4: result=result*23u+j; break;
            case 5: result=result*29u^j; break;
            case 6: result=result*31u+j; break;
            default: result=result*33u^j; break;
        }`, 'The same eight cases and explicit breaks permit a jump table, tree or linear dispatch.'),
    recursive('recursion', false),
    recursive('tail-recursion', true),
    arithmetic('local-access', 1150000, 'a=a+j; b=b^a; c=c+b; result=(result+c)^(a*b);',
        'The locals do not escape. Inspect whether loop state is kept in registers across iterations.', 'unsigned int a=seed+1u,b=seed+2u,c=seed+3u;'),
    memory('pointer-deref','The pointer targets one element, while the other global accesses prevent a trivial closed-form result.',
        'unsigned int* at=&data[j&4095u]; result=(result+*at)*33u;',data,pattern,'sizeof(data)',1500000),
    memory('pointer-arithmetic','Both versions step through the same contiguous data in groups of four. Order indexing yields an address.',
        'unsigned int* at=&data[(j&1023u)*4u]; result+=POINTER_ITEM(at, 1)+POINTER_ITEM(at, 2);',data,pattern,'sizeof(data)',1250000),
    spec('sequential-array','The pass index perturbs each contiguous read, keeping every reduction relevant. The unsigned sum allows packed SIMD and exposes scalar indexing overhead.',`
${data}
void prepare(unsigned int seed) { ${pattern} }
unsigned int payload() { return sizeof(data); }
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int r=0;r<512;++r)
        for(int i=0;i<4096;++i) result+=data[i] ^ (unsigned int)r;
    return result;
}`),
    memory('random-array','The next index depends on an LCG recurrence and the buffer is initialized anew outside timing.',
        'index=index*1664525u+1013904223u; result+=data[index&4095u];',data+'unsigned int index;',pattern+' index=seed;', 'sizeof(data)',1800000),
    spec('array-copy','A genuine Order array assignment is paired with a C++ struct containing just the same array. The next read and write depend on the copy.',`
ARRAY_COPY_DECL
void prepare(unsigned int seed) { for(int i=0;i<4096;++i){ seed=seed*1664525u+1013904223u; ARRAY_INPUT[i]=seed; } }
unsigned int payload() { return ARRAY_BYTES; }
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int i=0;i<2500;++i) {
        ARRAY_COPY
        unsigned int j=result&4095u;
        result=(result+ARRAY_OUTPUT[j])*17u;
        ARRAY_INPUT[(j+1u)&4095u]=result;
    }
    return result;
}`),
    spec('structure-copy','The matched packed records move 32 bytes by value via an ordinary assignment. The edited source makes each next copy distinct.',`
PACK_BEGIN
struct Block { unsigned int a; unsigned int b; unsigned int c; unsigned int d;\n    unsigned int e; unsigned int f; unsigned int g; unsigned int h; };
PACK_END
Block source; Block destination;
void prepare(unsigned int seed) { source=Block{seed,2u,3u,4u,5u,6u,7u,8u}; }
unsigned int payload() { return sizeof(source)+sizeof(destination); }
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int i=0;i<800000;++i) {
        destination=source;
        result=(result+destination.a+destination.h)*33u;
        source.a=result; source.h^=result;
    }
    return result;
}`),
    spec('multidimensional-array','The same row-major layout permits inner-loop SIMD, invariant address hoisting, and simplified address computation.',`
unsigned int rows[64][64];
void prepare(unsigned int seed) {
    for(int i=0;i<64;++i)
        for(int j=0;j<64;++j) {seed=seed*1664525u+1013904223u; rows[i][j]=seed;}
}
unsigned int payload() { return sizeof(rows); }
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int r=0;r<384;++r)
        for(int i=0;i<64;++i)
            for(int j=0;j<64;++j) result+=rows[i][j] ^ (unsigned int)r;
    return result;
}`),
    spec('matrix-multiply','The same unsigned ijk multiplication uses the same row-major representation. The loop deliberately retains the strided right input.',`
unsigned int a[24][24]; unsigned int b[24][24];
void prepare(unsigned int seed) {
    for(int i=0;i<24;++i) for(int j=0;j<24;++j) {
        seed=seed*1664525u+1013904223u; a[i][j]=seed&127u; b[i][j]=(seed>>8)&127u;
    }
}
unsigned int payload() { return sizeof(a)+sizeof(b); }
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int r=0;r<96;++r) for(int i=0;i<24;++i) for(int j=0;j<24;++j) {
        unsigned int sum=0u;
        for(int k=0;k<24;++k) sum+=a[i][k]*(b[k][j]+(unsigned int)r);
        result+=sum*(unsigned int)(j+1);
    }
    return result;
}`),
    spec('ordinary-calls','A helper big enough to exceed trivial inlining cost still gives the optimizer a choice. Inspect the final call sites.',`
unsigned int mix(unsigned int x,unsigned int j) {
    for(int step=0; step<7; ++step) x=((x*33u+j)^(x>>13))+(unsigned int)step;
    return x;
}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int i=0;i<200000;++i) result=mix(result,(unsigned int)i);
    return result;
}`),
    spec('many-arguments','Ten scalar arguments exercise Win64 register and stack positions whenever the call is retained. Inlining is permitted.',`
unsigned int ten(unsigned int a,unsigned int b,unsigned int c,unsigned int d,unsigned int e,
                 unsigned int f,unsigned int g,unsigned int h,unsigned int i,unsigned int j) {
    return (a*b+c*d)^(e*f+g*h)^(i*j);
}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<500000u;++i)
        result=ten(result,i,seed,result>>1,result+9u,seed+i,result^i,11u,result+1u,33u);
    return result;
}`),
    spec('function-pointer','The target starts in a runtime-selected function pointer. Indirect calls and register saves can remain even under MSVC.',`
unsigned int first(unsigned int x,unsigned int i) { return x*33u+i; }
unsigned int second(unsigned int x,unsigned int i) { return (x*17u)^i; }
unsigned int kernel(unsigned int seed) {
    CALLBACK chosen = (seed&1u)!=0u ? &first : &second;
    unsigned int result=seed;
    for(unsigned int i=0u;i<900000u;++i) result=(*chosen)(result,i);
    return result;
}`),
    spec('small-inline','A four-operation helper with per-iteration inputs exposes the cost of an uninlined call in the hot loop.',`
unsigned int mix(unsigned int x,unsigned int j) { return (x*17u+j)^(x>>13); }
unsigned int kernel(unsigned int seed) {
    for(unsigned int i=0u;i<1100000u;++i) seed=mix(seed,i);
    return seed;
}`),
    spec('fixed-aggregate-return','Both versions return the same packed 16-byte value. Direct return and inlining can remove its materialization.',`
PACK_BEGIN
struct Quad { unsigned int a; unsigned int b; unsigned int c; unsigned int d; };
PACK_END
Quad make(unsigned int a,unsigned int b) { return Quad{a,b,a+b,a*b}; }
unsigned int payload() { return sizeof(Quad); }
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int i=0u;i<700000u;++i) { Quad q=make(result,i); result=q.c+q.d+q.a-q.b; }
    return result;
}`),
    spec('template-specialization','One explicitly instantiated unsigned specialization performs the same wrapped arithmetic and may inline.',`
TEMPLATE_T T polynomial(T x,T y) { return (x+y)*(x+y)+(x*(T)16); }
unsigned int kernel(unsigned int seed) {
    for(unsigned int i=0u;i<950000u;++i) seed=polynomial<unsigned int>(seed,i);
    return seed;
}`),
    spec('object-lifetime','Explicit copy construction and reverse destruction update a nonvolatile checksum. No optional return copy or elision is involved.',`
unsigned int events;
PACK_BEGIN
struct Item {
    unsigned int value;
    Item(unsigned int n) CTOR_BEGIN(value,n) events=events*33u+value; }
    Item(const Item& src) CTOR_BEGIN(value,src.value) events=events*17u+value; }
    ~Item() { events=events*13u+value; }
};
PACK_END
unsigned int payload() { return sizeof(Item)*2u; }
unsigned int kernel(unsigned int seed) {
    events=seed;
    for(unsigned int i=0u;i<350000u;++i) {
        Item a{events+i}; Item b{a}; b.value+=a.value;
    }
    return events;
}`),
    spec('sorting','Both versions perform bottom-up merge sort, using the same fixed-size scratch array and copying each completed pass back.',`
unsigned int original[8192]; unsigned int work[8192]; unsigned int tmp[8192];
void prepare(unsigned int seed) {
    for(int i=0;i<8192;++i){seed=seed*1664525u+1013904223u; original[i]=seed^(seed>>11);}
}
unsigned int payload(){return sizeof(original)+sizeof(work)+sizeof(tmp);}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(int repetition=0;repetition<5;++repetition) {
        for(int i=0;i<8192;++i) work[i]=original[i]^(unsigned int)(repetition*4093);
        for(int width=1;width<8192;width*=2) {
            for(int lo=0;lo<8192;lo+=2*width) {
                int a=lo,b=lo+width,ae=b,be=lo+2*width;
                for(int j=lo;j<be;++j) {
                    if (b==be || (a<ae && work[a]<=work[b])) {tmp[j]=work[a]; ++a;}
                    else {tmp[j]=work[b]; ++b;}
                }
            }
            for(int i=0;i<8192;++i) work[i]=tmp[i];
        }
        for(int i=0;i<8192;++i) result=(result*33u)^work[i];
    }
    return result;
}`),
    spec('binary-search','The iterative lower-bound search uses identical unpredictable key sequences and a power-of-two sorted input length.',`
${sorted}
void prepare(unsigned int seed) { for(int i=0;i<4096;++i) data[i]=(unsigned int)i*7u+(seed&4095u); }
unsigned int payload() {return sizeof(data);}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed,x=seed;
    for(int i=0;i<200000;++i) {
        x=x*1664525u+1013904223u;
        unsigned int key=x&32767u;
        int lo=0,hi=4096;
        while(lo<hi) {int m=lo+(hi-lo)/2;if (data[m]<key) lo=m+1;else hi=m;}
        result+=(unsigned int)lo;
    }
    return result;
}`),
    spec('prime-sieve','The same byte sieve uses Eratosthenes from p*p and counts every marked entry. Byte clear and count loops permit vectorization.',`
unsigned char composite[131072];
unsigned int payload(){return sizeof(composite);}
unsigned int kernel(unsigned int seed) {
    unsigned int result=0u;
    for(int pass=0;pass<12;++pass) {
        int n=129000+(int)((seed+(unsigned int)pass)&1023u);
        for(int i=0;i<n;++i) composite[i]=(unsigned char)0;
        for(int p=2;p*p<n;++p) if (composite[p]==(unsigned char)0)
            for(int j=p*p;j<n;j+=p) composite[j]=(unsigned char)1;
        for(int i=2;i<n;++i) if (composite[i]==(unsigned char)0) ++result;
    }
    return result;
}`),
    spec('numerical-integration','Midpoint quadrature computes the same double expression in the same summation order. The seed perturbs the input interval.',`
unsigned int kernel(unsigned int seed) {
    double sum=0.0, step=1.0/1200000.0, bias=(double)(seed&1023u)*step;
    for(int i=0;i<1200000;++i) {double x=((double)i+0.5)*step+bias; sum+=4.0/(1.0+x*x);}
    return (unsigned int)(sum*step*1000000.0);
}`),
    spec('mandelbrot','The same scalar escape-time algorithm counts iterations. Floating-point arithmetic is compiled in precise mode.',`
unsigned int kernel(unsigned int seed) {
    unsigned int result=0u;
    double offset=(double)(seed&127u)/32768.0;
    for(int row=0;row<220;++row) for(int col=0;col<300;++col) {
        double cx=(double)col/128.0-2.0+offset,cy=(double)row/128.0-0.875;
        double x=0.0,y=0.0;
        unsigned int i=0u;
        while(i<64u && (x*x+y*y)<=4.0) {double xx=x*x-y*y+cx; y=2.0*x*y+cy; x=xx; ++i;}
        result+=i;
    }
    return result;
}`),
    spec('hash-table','Matched open addressing with linear probing and the same seed-derived keys, load factor, collision policy and output checksum.',`
unsigned int keys[8192]; unsigned int values[8192];
unsigned int payload(){return sizeof(keys)+sizeof(values);}
unsigned int kernel(unsigned int seed) {
    unsigned int result=seed;
    for(unsigned int pass=0u;pass<36u;++pass) {
        for(int i=0;i<8192;++i) keys[i]=0u;
        for(unsigned int i=1u;i<=4096u;++i) {
            unsigned int key=(i^(seed|8192u))|1u;
            unsigned int j=((key*2654435761u)>>16)&8191u;
            while(keys[j]!=0u && keys[j]!=key) j=(j+1u)&8191u;
            keys[j]=key; values[j]=i+pass;
        }
        for(unsigned int i=1u;i<=4096u;++i) {
            unsigned int key=(i^(seed|8192u))|1u;
            unsigned int j=((key*2654435761u)>>16)&8191u;
            while(keys[j]!=0u && keys[j]!=key) j=(j+1u)&8191u;
            if (keys[j]==key) result=(result*17u)^values[j];
        }
    }
    return result;
}`)
];

const replacements = {
    POINTER_ITEM: [/POINTER_ITEM\((\w+), (\d+)\)/g, '*$1[$2]', '$1[$2]'],
    PACK_BEGIN: [/PACK_BEGIN/g, '', '#pragma pack(push, 1)'],
    PACK_END: [/PACK_END/g, '', '#pragma pack(pop)'],
    TEMPLATE: [/TEMPLATE_T/g, 'template<T>', 'template<class T>'],
    CTOR: [/CTOR_BEGIN\((\w+),([^)]*)\)/g, '{ $1{$2};', ': $1{$2} {'],
};
export function source(workload, language, probe) {
    const order = language === 'order';
    const index = order ? 1 : 2;
    let text = workload[language] ?? workload.code;
    if (!workload[language]) {
        for (const [pattern, ...replacementsForLanguage] of Object.values(replacements)) {
            text = text.replace(pattern, replacementsForLanguage[index-1]);
        }
        text = text.replace('CALLBACK chosen', order ? 'unsigned int(unsigned int,unsigned int)* chosen' :
            'unsigned int (*chosen)(unsigned int,unsigned int)');
        text = text.replace('ARRAY_COPY_DECL', order ? 'unsigned int input[4096]; unsigned int output[4096];' :
            'struct Buffer { unsigned int data[4096]; }; Buffer input, output;');
        text = text.replace('ARRAY_BYTES', 'sizeof(input)+sizeof(output)');
        text = text.replace('ARRAY_COPY', 'output=input;');
        text = text.replaceAll('ARRAY_INPUT', order ? 'input' : 'input.data');
        text = text.replaceAll('ARRAY_OUTPUT', order ? 'output' : 'output.data');
    }
    if (!text.includes('void prepare(')) text += '\nvoid prepare(unsigned int seed) {}\n';
    if (!text.includes('unsigned int payload(')) text += '\nunsigned int payload() { return 0u; }\n';
    if (probe) text = text.replace(/(unsigned int kernel\(unsigned int seed\) \{)/,
        '$1\n    SampleStack();');
    const header = '#include "' + (order ? 'bench_api.ord' : 'bench_api.h') + '"\n';
    return '#define STACK_SAMPLE ' + Number(probe) + '\n' + header + text.trimStart();
}
