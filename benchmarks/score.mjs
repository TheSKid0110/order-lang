import {readFileSync} from 'node:fs';
import {workloads} from './workloads.mjs';
import assert from 'node:assert/strict';
const dir=process.argv[2]??'results';
const rows=readFileSync(dir+'/trials.csv','utf8').trim().split(/\r?\n/).slice(1).map(s=>s.replaceAll('"','').split(','));
const ratios=[];
for(const {id} of workloads){
 const times=['order','msvc'].map(c=>rows.filter(r=>r[0]===id && r[1]===c && r[2]==='O2' && !r[3] && r[6]==='false'));
 const [a,b]=times;
 assert.equal(a.length,32,id); assert.equal(b.length,32,id);
 for(const row of a){
   const other=b.find(r=>r[4]===row[4]);
   assert.deepEqual(row.slice(9,12),other.slice(9,12),id);
 }
 const [x,y]=times.map(rs=>rs.map(r=>Number(r[14])).sort((a,b)=>a-b)).map(s=>(s[15]+s[16])/2);
 assert(x>0&&y>0); ratios.push(x/y);
 console.log(id,x.toFixed(4),y.toFixed(4),(x/y).toFixed(3));
}
assert.equal(ratios.length,35);
console.log('35 matched workloads, geometric mean',Math.exp(ratios.reduce((s,r)=>s+Math.log(r),0)/ratios.length).toFixed(3));
