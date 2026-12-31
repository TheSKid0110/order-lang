
import {spawn, spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {existsSync as exists, mkdirSync as mkdir, readFileSync as read, writeFileSync as write, copyFileSync as copy} from 'node:fs';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {workloads, source} from './workloads.mjs';
import {linkedMetrics} from './stack.mjs';
import {specific} from './specific.mjs';

const onlyTrialCount = 4;
const args = new Map(process.argv.slice(2).map(arg => {
    const split = arg.indexOf('=');
    return [split < 0 ? arg : arg.slice(0,split), split < 0 ? true : arg.slice(split+1)];
}));
const trials = Number(args.get('--trials') ?? 32);
const warmups = Number(args.get('--warmups') ?? 4);
const output = resolve(args.get('--out') ?? 'local-run');
const order = resolve(args.get('--order') ?? '../build/orderc.exe');
const isOrder = name => name === 'order';
const filters = (args.get('--only') ?? '').split(',').filter(Boolean);
const selected = [...workloads,...specific].filter(w => !filters.length || filters.includes(w.id));
if (!selected.length || !Number.isSafeInteger(trials) || trials<1 || !Number.isSafeInteger(warmups) || warmups<0)
    throw new Error('Expected nonempty workloads and valid trial counts');
const driver = read('driver.txt','utf8');
const toolDir = join(process.env.VCToolsInstallDir ?? '', 'bin','Hostx64','x64');
const tool = name => join(toolDir,name+'.exe');
const configurations = [
    ['order','O0','-O0'], ['msvc','Od','/Od'], ['order','O1','-O1'],
    ['msvc','O1','/O1'], ['order','O2','-O2'], ['msvc','O2','/O2']
].filter(config =>
        !args.has('--controls-only') || config[0]==='msvc' && config[1]==='O2');
const shared = ['/nologo','/std:c++20','/EHsc','/MD','/fp:precise'];
const commands = [];
const failures = [];
const measurementFailures = [];
const metrics = [];
const raw = [];
const stack = [];
const summaries = [];

if(exists(output)) throw new Error('Choose a new output directory with --out=folder');
mkdir(output,{recursive:true});
function invoke(cmd, argv, cwd = output, allowError=false) {
    commands.push({cwd,cmd,argv});
    let call;
    for (let attempt=0;attempt<4;++attempt) {
        call=spawnSync(cmd, argv, {cwd, windowsHide:true, encoding:'utf8', maxBuffer:32*1024*1024});
        if (call.error?.code !== 'EBUSY') break;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,120);
    }
    const log = (call.stdout ?? '') + (call.stderr ?? '') + (call.error ? String(call.error) : '');
    if (call.status !== 0 && !allowError) throw new Error(cmd+' '+argv.join(' ')+'\n'+log);
    return {log, status:call.status};
}
const environment = {
    order:invoke(order,['--version']).log.trim(),
    orderSHA256:createHash('sha256').update(read(order)).digest('hex'),
    orderBytes:read(order).length,
    msvc:invoke(tool('cl'),['/Bv'],output,true).log,
    ml64:invoke(tool('ml64'),['/?'],output,true).log.split(/\r?\n/).slice(0,3).join('\n'),
    link:invoke(tool('link'),['/?'],output,true).log.split(/\r?\n/).slice(0,3).join('\n'),
    node:process.version, os:invoke('cmd.exe',['/d','/c','ver']).log.trim(),
    cpu:invoke('reg.exe',['query','HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0','/v','ProcessorNameString']).log.trim(),
    architecture:process.env.PROCESSOR_ARCHITECTURE, logicalProcessors:process.env.NUMBER_OF_PROCESSORS,
    affinity:'logical processor 2 when available, otherwise least significant allowed affinity bit',
    trials,warmups
};
if (environment.order!=='orderc 0.10.12 Alpha')
    throw new Error('Unexpected Order version for selected comparison');
write(join(output,'environment.json'),JSON.stringify(environment,null,2));

const infrastructure = join(output,'infrastructure');
mkdir(infrastructure,{recursive:true});
for (const name of ['bench.cpp','probe.asm','bench_api.h','bench_api.ord']) copy(name,join(infrastructure,name));
invoke(tool('ml64'), ['/nologo','/c','/Foprobe.obj','probe.asm'],infrastructure);
invoke(tool('cl'), ['/nologo','/O2','/GS-','/Zl','/c','/Fobench.obj','bench.cpp'],infrastructure);
invoke(tool('link'), ['/nologo','/dll','/noentry','/nodefaultlib','/out:bench.dll','bench.obj','probe.obj','kernel32.lib',
    ...['BenchNext','BenchStart','BenchStop','BenchMetadata','SampleStack','StackPointer','Retained'].map(name=>'/export:'+name)],infrastructure);
write(join(infrastructure,'bench.imports.txt'),invoke(tool('dumpbin'),['/nologo','/imports','bench.dll'],infrastructure).log);

function csv(name, rows) {
    const keys=[...new Set(rows.flatMap(x=>Object.keys(x)))];
    const cell=value=>value===undefined||value===null?'':('"'+String(value).replaceAll('"','""')+'"');
    write(join(output,name),[keys.join(','),...rows.map(row=>keys.map(key=>cell(row[key])).join(','))].join('\n')+'\n');
}
function save() {
    csv('trials.csv',raw);csv('summary.csv',summaries);csv('stack.csv',stack);csv('binary.csv',metrics);
    csv('failures.csv',failures);csv('measurement-failures.csv',measurementFailures);
    write(join(output,'commands.json'),JSON.stringify(commands,null,2));
}
function configuration(workload, [compiler,level,flag], probe, control = '') {
    const folder = join(output,workload.id);
    const dir=join(folder,probe?'stack':control?'controls':'code',compiler+'-'+level+(control?'-'+control:''));
    mkdir(dir,{recursive:true});
    const exe=join(dir,'program.exe');
    const lang=isOrder(compiler)?'ord':'cpp';
    const executable=order;
    const input='program.'+lang;
    const program=source(workload,isOrder(compiler)?'order':'msvc',probe)+'\n'+driver;
    write(join(dir,input),program);
    const mainSource=join(folder,compiler+'.'+lang);
    if (!probe && !control && !exists(mainSource)) write(mainSource,program);
    copy('bench_api.'+(isOrder(compiler)?'ord':'h'),join(dir,'bench_api.'+(isOrder(compiler)?'ord':'h')));
    copy(join(infrastructure,'bench.dll'),join(dir,'bench.dll'));
    if (isOrder(compiler)) {
        const begin=process.hrtime.bigint();
        invoke(executable,[flag,input,'--emit-asm','program.asm'],dir);
        const initialEmit=Number(process.hrtime.bigint()-begin)/1e6;
        if (!probe) {
            const samples=[];
            for (let i=0;i<3;++i) {
                const begin=process.hrtime.bigint();
                invoke(executable,[flag,input,'--emit-asm','program.asm'],dir);
                samples.push(Number(process.hrtime.bigint()-begin)/1e6);
            }
            write(join(dir,'compile-ms.txt'),[initialEmit,...samples].join('\n')+'\n');
        }
        const listing=read(join(dir,'program.asm'),'utf8');
        const names=[...listing.matchAll(/^; ([^\r\n]+)\r?\n(ord\$fn_\d+)_frame EQU (\d+)/gm)];
        // Changing COFF visibility preserves the emitted instructions and
        // permits exact symbol attribution through LINK's MAP output.
        write(join(dir,'mapped.asm'),listing.replace(/^(ord\$fn_\d+ PROC) PRIVATE FRAME$/gm,'$1 PUBLIC FRAME'));
        invoke(tool('ml64'),['/nologo','/c','/Foprogram.obj','mapped.asm'],dir);
        const importBuild = ['kernel32','bench'].map((dll,index)=>{
            const block=listing.match(new RegExp('^; Imports from '+dll+'\\.dll\\r?\\n((?:EXTERN(?:DEF)?[^\\r\\n]+\\r?\\n)+)','m'))?.[1] ?? '';
            const exports=[...block.matchAll(/EXTERN(?:DEF)? __imp_(\w+):/g)].map(match=>match[1]);
            if (!exports.length) return null;
            const stem='import'+index;
            write(join(dir,stem+'.def'),'LIBRARY "'+dll+'.dll"\n');
            write(join(dir,stem+'.rsp'),'/nologo /machine:x64 /def:'+stem+'.def /out:'+stem+'.lib\n'+
                exports.map(name=>'/export:'+name).join('\n')+'\n');
            invoke(tool('link'),['/lib','@'+stem+'.rsp'],dir);
            return stem+'.lib';
        }).filter(Boolean);
        invoke(tool('link'),['/nologo','/machine:x64','/subsystem:console','/entry:order$start','/nodefaultlib',
            '/incremental:no','/stack:16777216','/map:program.map','/out:program.exe','program.obj',...importBuild],dir);
        {
            invoke(executable,[flag,input,'-o','direct.exe'],dir);
            const textHash = path => {
                const pe=read(path), start=pe.readUInt32LE(60);
                const section=start+24+pe.readUInt16LE(start+20);
                const length=pe.readUInt32LE(section+8), offset=pe.readUInt32LE(section+20);
                return createHash('sha256').update(pe.subarray(offset,offset+length)).digest('hex');
            };
            // Time only the executable produced by the unchanged Order driver.
            write(join(dir,'direct-code-sha256.txt'),textHash(join(dir,'direct.exe'))+'\n'+textHash(exe)+'\n');
        }
    } else {
        const tweaks=control==='no-vector'?['/Qvec-']:control==='no-inline'?['/Ob0']:[];
        const cc=invoke(tool('cl'),[...shared,flag,...tweaks,'/c','/FAcs','/Faprogram.asm','/Foprogram.obj',input],dir);
        write(join(dir,'build.log'),cc.log);
        invoke(tool('link'),['/nologo','/machine:x64','/incremental:no','/subsystem:console','/stack:16777216',
            '/map:program.map','/out:program.exe','program.obj',join(infrastructure,'bench.lib')],dir);
    }
    const entry={compiler,level,control,dir,exe:isOrder(compiler)?join(dir,'direct.exe'):exe,workload:workload.id};
    if (probe) return entry;
    const imports=invoke(tool('dumpbin'),['/nologo','/imports',exe],dir).log;
    const disasm=invoke(tool('dumpbin'),['/nologo','/disasm:bytes',exe],dir).log;
    write(join(dir,'program.imports.txt'),imports);
    write(join(dir,'program.disasm.txt'),disasm);
    const map=read(join(dir,'program.map'),'utf8');
    const assembly=read(join(dir,'program.asm'),'utf8');
    const orderFunctions=[...assembly.matchAll(/^; ([^\r\n]+)\r?\n(ord\$fn_\d+)_frame EQU \d+/gm)];
    let symbol=isOrder(compiler)?orderFunctions.find(m=>m[1]==='kernel')?.[2]:
        [...map.matchAll(/^\s*[0-9a-f]+:[0-9a-f]+\s+(\?kernel@@\S+)\s/igm)][0]?.[1];
    let region='kernel';
    if (compiler==='msvc' && !symbol) {symbol='main'; region='main including inlined computation and driver';}
    const scope=symbol?linkedMetrics(exe,map,symbol,disasm):{extent:'kernel symbol unavailable',programBytes:read(exe).length};
    const {disassembly,...counters}=scope;
    write(join(dir,'kernel.disasm.txt'),(disassembly??'')+'\n');
    const orderStart=symbol?assembly.indexOf(symbol+' PROC'):-1;
    const msvcStart=assembly.search(symbol?.startsWith('?kernel') ? /^\?kernel@@\S+\s+PROC\b/m : /^main\s+PROC\b/m);
    const start=isOrder(compiler)?orderStart:msvcStart;
    const listing=start<0?'':assembly.slice(start).split(/\bENDP\b/,1)[0]+'ENDP\n';
    write(join(dir,'kernel.asm.txt'),listing);
    const marked=isOrder(compiler)?listing.match(/; scalar spill/g)?.length??0:undefined;
    const importedDLLs=[...imports.matchAll(/^\s+(\S+\.dll)\s*$/igm)].map(match=>match[1]).join(' ');
    metrics.push({workload:workload.id,compiler,level,control,region,...counters,marked,importedDLLs});
    if(isOrder(compiler)) {
        for(const item of orderFunctions) {
            if(item[1]==='kernel'||item[1]==='main'||['prepare','payload'].includes(item[1])) continue;
            const helper=linkedMetrics(exe,map,item[2],disasm);
            write(join(dir,item[2].replace('$','_')+'.disasm.txt'),'; '+item[1]+'\n'+(helper.disassembly??'')+'\n');
        }
    }
    return entry;
}

function client(item) {
    const child=spawn(item.exe,[],{cwd:item.dir,stdio:['pipe','pipe','pipe'],windowsHide:true});
    const rows=createInterface({input:child.stdout,crlfDelay:Infinity})[Symbol.asyncIterator]();
    let stderr='';
    child.stderr.on('data',bytes=>{stderr+=String(bytes);});
    child.stdin.on('error',()=>{});
    const exit=new Promise((done,reject)=>{
        child.on('error',reject);child.on('close',done);
    });
    return {item, child, async next() {
        const line=await new Promise((done,reject)=>{
            const alarm=setTimeout(()=>{child.kill();reject(new Error('Trial timed out'));},90000);
            rows.next().then(value=>{clearTimeout(alarm);done(value);},reject);
            child.stdin.write('x');
        });
        if (line.done) throw new Error('Process exited '+await exit+' '+stderr);
        const data=line.value.split(',').map(Number);
        if (data.length!==7 || !data.every(Number.isSafeInteger) || data[1]<=0)
            throw new Error('Invalid trial data '+line.value);
        const [ticks,frequency,seed,digest,payload,peak,retained]=data;
        return {ticks,frequency,seed,digest,payload,peak,retained,ms:ticks/frequency*1000};
    }, async close() {
        child.stdin.end('q');
        await exit;
    }};
}
function stats(values) {
    const x=[...values].sort((a,b)=>a-b), n=x.length;
    const median=n%2?x[n>>1]:(x[n/2-1]+x[n/2])/2;
    const mean=x.reduce((a,b)=>a+b,0)/n;
    return {n,median,mean,sd:n>1?Math.sqrt(x.reduce((a,b)=>a+(b-mean)**2,0)/(n-1)):0,
        min:x[0],max:x[n-1],p95:x[Math.ceil(0.95*n)-1],p25:x[Math.ceil(0.25*n)-1],p75:x[Math.ceil(0.75*n)-1]};
}
function rotatedOrder(items,trial) {
    const offsets=items.map((_,i)=>i);
    if (trial%2) offsets.reverse();
    return offsets.map(index=>items[(index+Math.floor(trial/2))%items.length]);
}
async function measure(workload, programs, instrumented) {
    const clients=programs.map(client);
    const columns=new Map(clients.map(c=>[c,[]]));
    try {
        const total=instrumented?onlyTrialCount:trials+warmups;
        for (let i=0;i<total;i++) {
            let reference;
            for (const [rank,next] of rotatedOrder(clients,i).entries()) {
                const datum=await next.next();
                if (!reference) reference=datum;
                else if (datum.seed!==reference.seed || datum.digest!==reference.digest ||
                    (!workload.specific && datum.payload!==reference.payload))
                    throw new Error('Result mismatch at '+next.item.compiler+'/'+next.item.level+' seed '+datum.seed+
                        ' digest '+datum.digest+' expected '+reference.digest+' bytes '+datum.payload+' expected '+reference.payload);
                const {compiler,level,control}=next.item;
                if (instrumented) stack.push({workload:workload.id,compiler,level,trial:i+1,
                    payload:datum.payload,peak:datum.peak,retained:datum.retained});
                else {
                    const warmup=i<warmups;
                    raw.push({workload:workload.id,compiler,level,control,trial:warmup?i-warmups:i-warmups+1,
                        order:rank+1,warmup,...datum});
                    if (!warmup) columns.get(next).push(datum.ms);
                }
            }
        }
        if (!instrumented) for (const item of clients) {
            const {compiler,level,control}=item.item;
            summaries.push({workload:workload.id,compiler,level,control,...stats(columns.get(item))});
        }
    } finally { await Promise.allSettled(clients.map(entry=>entry.close())); }
}

for (const workload of selected) {
    console.log('Building and measuring '+workload.id);
    const timed=[], probed=[];
    for (const config of configurations) {
        for (const probe of (args.has('--no-stack')?[false]:[false,true])) {
            try { (probe?probed:timed).push(configuration(workload,config,probe)); }
            catch(error) {failures.push({workload:workload.id,compiler:config[0],level:config[1],probe,message:error.message});
                console.error(error.message);}
        }
    }
    try {
        if (timed.length && !args.has('--controls-only')) await measure(workload,timed,false);
        if (probed.length) await measure(workload,probed,true);
        const control=['sequential-array','multidimensional-array','simple-loop'].includes(workload.id)?'no-vector':
            ['small-inline','fixed-aggregate-return','object-lifetime'].includes(workload.id)?'no-inline':'';
        if (control && !args.has('--no-controls')) {
            const baseline=timed.find(p=>p.compiler==='msvc'&&p.level==='O2');
            if (baseline) {
                await measure(workload,[{...baseline,control:'control-baseline'},configuration(workload,configurations.at(-1),false,control)],false);
            }
        }
    } catch(error) {
        measurementFailures.push({workload:workload.id,message:error.message});
        console.error(error.message);
    }
    save();
}
console.log('Finished '+selected.length+' workloads. Build failures '+failures.length+', measurement failures '+measurementFailures.length);
if (failures.length||measurementFailures.length) process.exitCode=1;

