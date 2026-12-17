
import {readFileSync as read} from 'node:fs';

export function linkedMetrics(exe, mapText, symbol, disassembly) {
    const pe = read(exe);
    const header = pe.readUInt32LE(60);
    const count = pe.readUInt16LE(header + 6);
    const optional = header + 24;
    const section = optional + pe.readUInt16LE(header + 20);
    const imageBase = pe.readBigUInt64LE(optional + 24);
    const sections = [];
    for (let i = 0; i < count; i++) {
        const at = section + i * 40;
        sections.push({rva: pe.readUInt32LE(at+12), length: pe.readUInt32LE(at+8),
            raw: pe.readUInt32LE(at+20)});
    }
    const toOffset = rva => {
        const area = sections.find(s => rva >= s.rva && rva < s.rva+s.length);
        return area ? rva-area.rva+area.raw : null;
    };
    const entries = [];
    const exception = optional + 112 + 8*3;
    const table = toOffset(pe.readUInt32LE(exception));
    if (table !== null) {
        for (let i=0, size=pe.readUInt32LE(exception+4);i+12<=size;i+=12)
            entries.push({start:pe.readUInt32LE(table+i), end:pe.readUInt32LE(table+i+4),
                unwind:pe.readUInt32LE(table+i+8)});
    }
    const address = mapText.match(new RegExp('^\\s*\\w+:\\w+\\s+' + symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
        '\\s+([0-9a-fA-F]{12,})\\s', 'm'))?.[1];
    const start = address ? Number(BigInt('0x'+address)-imageBase) : null;
    if (start === null) return {extent:'symbol unavailable', programBytes:pe.length};
    const fn = entries.find(f=>f.start===start);
    const assembly = [];
    const stream=[];
    for (const line of disassembly.split(/\r?\n/)) {
        const start=line.match(/^[ \t]*([0-9A-Fa-f]{12,}):[ \t]+((?:[0-9A-Fa-f]{2}(?:[ \t]+|$))+)(.*)$/);
        if (start) {
            stream.push({rva:Number(BigInt('0x'+start[1])-imageBase),hex:start[2].trim(),asm:start[3].trim()});
        } else if (stream.length && /^[ \t]+[0-9a-f]{2}(?:[ \t]+[0-9a-f]{2})*[ \t]*$/i.test(line)) {
            stream.at(-1).hex+=' '+line.trim();
        }
    }
    const bounds=[...mapText.matchAll(/^[ \t]*0001:[0-9a-f]+[ \t]+\S+[ \t]+([0-9a-f]{12,})[ \t]/igm)]
        .map(match=>Number(BigInt('0x'+match[1])-imageBase)).filter(rva=>rva>start);
    const nextSymbol=Math.min(...bounds,sections[0].rva+sections[0].length);
    const fragments=fn?[fn]:[];
    if (fn) {
        for (;;) {
            const tail=fragments.at(-1);
            const next=entries.find(entry=>entry.start===tail.end && entry.start<nextSymbol);
            if (!next) break;
            const location=toOffset(next.unwind);
            const slots=location===null?0:pe[location+2];
            if (location===null || (pe[location]&0x20)===0) break;
            const previous=location+4+2*((slots+1)&~1);
            if (!fragments.some(part=>part.start===pe.readUInt32LE(previous))) break;
            fragments.push(next);
        }
    }
    let end = fragments.at(-1)?.end;
    if (!end) {
        const index = stream.findIndex(i=>i.rva===start);
        if (index !== -1) {
            // Absent unwind metadata, use the next MAP symbol or the end of
            // the mapped text contribution, and mark the result as a bound.
            end = nextSymbol;
        }
    }
    let memory = 0, stack = 0, calls=0, branches=0, simd=0, packed=0, divisions=0, effectiveEnd;
    const registers = new Set();
    for (const item of stream) {
        if (item.rva < start || item.rva >= end || !item.asm) continue;
        if (/^(int\s+3|nop\b)/i.test(item.asm)) continue;
        const opcode = item.asm.split(/\s+/)[0].toLowerCase();
        if (opcode !== 'lea' && item.asm.includes('[')) {
            memory++;
            if (/\[(rsp|rbp)(?=\]|\+|-|\s)/i.test(item.asm)) stack++;
        }
        if (opcode === 'call') calls++;
        if (/^(j|loop)/.test(opcode)) branches++;
        if (/\b[xyz]mm\d+\b/i.test(item.asm)) simd++;
        if (/^(v?(?:padd|psub|pmul|pxor|pand|por|addp|mulp|subp|divp|xorps|movdqa|movdqu))/.test(opcode))
            packed++;
        if (opcode === 'div' || opcode === 'idiv') divisions++;
        for (const reg of item.asm.matchAll(/\b(?:r(?:1[0-5]|[8-9])(?:[bwd])?|[xyz]mm\d+|[re](?:ax|bx|cx|dx|si|di|bp|sp)|(?:[abcd][lh]|[abcd]x|[sd]il|[sb]pl))\b/gi))
            registers.add(reg[0].toLowerCase());
        assembly.push(item.rva.toString(16).padStart(5,'0') + '  ' + item.hex.padEnd(26) + ' ' + item.asm);
        effectiveEnd = Math.max(effectiveEnd ?? 0,item.rva + item.hex.split(/\s+/).length);
    }
    let frame;
    if (fn) {
        const addr = toOffset(fn.unwind);
        if (addr !== null) {
            frame = 0;
            for (let i=0,n=pe[addr+2];i<n;i++) {
                const loc=addr+4+i*2, op=pe[loc+1]&15, info=pe[loc+1]>>4;
                if (op===0) frame+=8;
                if (op===1) {
                    frame+=info===0?pe.readUInt16LE(loc+2)*8:pe.readUInt32LE(loc+2);
                    i+=info===0?1:2;
                }
                if (op===2) frame+=info*8+8;
                if ([4,8].includes(op)) i++;
                if ([5,9].includes(op)) i+=2;
            }
        }
    } else if (effectiveEnd) frame = 0;
    return {extent:fn?(fragments.length>1?'PE unwind chain':'PE unwind range'):effectiveEnd?'MAP bound, trimmed padding':'unavailable',
        frame, bytes:fn?end-start:effectiveEnd?effectiveEnd-start:undefined,
        instructions:assembly.length, memory, stack, calls, branches, simd, packed, divisions,
        registers:[...registers].sort().join(' '), disassembly:assembly.join('\n'),
        programBytes:pe.length};
}
