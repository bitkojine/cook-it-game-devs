import {create,command,advance} from '../sim.mjs';
import {terrain} from '../world.mjs';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs/promises';
const out=process.env.MUNCH_BENCH_OUT||'benchmark-results.json';
const kind=process.argv[2]||'simulation';
const header={schema:1,kind,at:new Date().toISOString(),node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0].model,logicalCPUs:os.availableParallelism(),ramMB:Math.round(os.totalmem()/2**20),sourceCommit:process.env.MUNCH_SOURCE_SHA||'record separately',note:'Local deterministic simulation and Node/SQLite adapter. Not a Cloudflare D1 capacity or real-device GPU test.'};
function stats(xs){const a=xs.toSorted((a,b)=>a-b);function pct(q){return a[Math.max(0,Math.ceil(q*a.length)-1)]} return {n:a.length,min:+a[0]?.toFixed(3),p50:+pct(.5)?.toFixed(3),p95:+pct(.95)?.toFixed(3),p99:+pct(.99)?.toFixed(3),max:+a.at(-1)?.toFixed(3),mean:+(a.reduce((s,n)=>s+n,0)/a.length).toFixed(3)}}
function factory(extra){
 const s=create(0);command(s,{action:'build',type:'grill',cells:['0,1']},'setup');advance(s,60000);
 const seen=new Set(['0,0']),q=['0,0'];for(let i=0;i<q.length;i++)for(const p of terrain[q[i]].neighbors)if(!seen.has(p)){seen.add(p);q.push(p)}
 const blocked=new Set([...Object.keys(s.structures),...s.belts.flatMap(b=>b.path)]);
 const choices=q.filter(k=>!blocked.has(k));const cycle=['farm','mill','oven','garden','grill','garage','port','garage'];
 for(let i=0;i<extra;i++)s.structures[choices[i]]={type:cycle[i%cycle.length],second:0,input:0,output:0,progress:0};
 return s;
}
function sim(){
 const results=[];
 for(const extra of [0,16,48,96]){
  const seed=factory(extra);advance(structuredClone(seed),(seed.now+10)*1000);
  const batches=[];let last;let fleet=[];
  for(let i=0;i<5;i++){
   const s=structuredClone(seed),start=s.now;const t=performance.now();advance(s,(start+180)*1000);batches.push(performance.now()-t);fleet.push(s.sent);last=s;
  }
  const catchup=structuredClone(seed),t=performance.now();advance(catchup,(seed.now+600)*1000);const ms=performance.now()-t;
  results.push({extraStructures:extra,structures:Object.keys(seed.structures).length,workers:last.workers.length,secondsPerTrial:180,elapsedMs:stats(batches),simSecondsPerWallSecond:+(180000/stats(batches).p50).toFixed(1),catchup600Ms:+ms.toFixed(1),stateBytes:Buffer.byteLength(JSON.stringify(catchup)),shippedPerTrial:fleet,rssMB:+(process.memoryUsage().rss/2**20).toFixed(1)});
  console.log(JSON.stringify(results.at(-1)));
 }
 return results;
}
async function http(){
 const base=process.env.MUNCH_BENCH_URL||'http://127.0.0.1:18787';if(!['127.0.0.1','localhost'].includes(new URL(base).hostname))throw new Error('Load test must target local isolated server only');
 const assets=await Promise.all(['/','/app.js'].map(async path=>{const t=performance.now();const r=await fetch(base+path);const bytes=(await r.arrayBuffer()).byteLength;return {path,status:r.status,bytes,requestMs:+(performance.now()-t).toFixed(2),encoding:r.headers.get('content-encoding')}}));
 const setup=randomUUID();const send=async(token,op)=>{const t=performance.now();try{const r=await fetch(base+'/world',{headers:{'X-Player':token,'Content-Type':'application/json'},method:op?'POST':'GET',body:op?JSON.stringify(op):undefined}); const b=await r.text();return {status:r.status,ms:performance.now()-t,bytes:Buffer.byteLength(b),body:JSON.parse(b)}}catch(e){return {status:0,ms:performance.now()-t,bytes:0,error:e.message}}};
 const init=await send(setup,{action:'build',type:'grill',cells:['0,1']});if(init.status!==200||init.body.error)throw new Error('Seed build failed '+JSON.stringify(init));
 const stages=[];
 for (const users of [1,8,32,64]){
   const tokens=Array.from({length:users},randomUUID),records=[];const start=performance.now(),seconds=12;const poll=850;
   await Promise.all(tokens.map(async(id,i)=>{await new Promise(r=>setTimeout(r,i/users*poll));let next=performance.now();while(performance.now()-start<seconds*1000){const r=await send(id);records.push(r);next+=poll;await new Promise(r=>setTimeout(r,Math.max(0,next-performance.now())))}}));
   const statuses={};for(const r of records)statuses[r.status]=(statuses[r.status]||0)+1;
   const stage={users,pollMs:poll,elapsedSeconds:+((performance.now()-start)/1000).toFixed(2),requests:records.length,rps:+(records.length/((performance.now()-start)/1000)).toFixed(2),statuses,latencyMs:stats(records.map(r=>r.ms)),responseBytes:stats(records.map(r=>r.bytes)),maxWorldRevision:Math.max(...records.map(r=>r.body?.rev??0))};stages.push(stage);console.log(JSON.stringify(stage));
 }
 const bursts=[];for(const users of [16,64,128]){const start=performance.now(),records=await Promise.all(Array.from({length:users},()=>send(randomUUID())));const statuses={};for(const r of records)statuses[r.status]=(statuses[r.status]||0)+1;bursts.push({users,totalMs:+(performance.now()-start).toFixed(1),statuses,latencyMs:stats(records.map(r=>r.ms))});console.log(JSON.stringify(bursts.at(-1)))}
 const contested=await Promise.all(Array.from({length:32},()=>send(randomUUID(),{action:'build',type:'farm',cells:['0,2']})));const successes=contested.filter(r=>r.status===200&&!r.body.error).length;let statusCounts={};for(const r of contested)statusCounts[r.status]=(statusCounts[r.status]||0)+1;
 const contest={attempts:contested.length,successes,rejected:contested.filter(r=>r.body?.error).length,statusCounts,latencyMs:stats(contested.map(r=>r.ms))};console.log(JSON.stringify({assets,contest}));return {assets,stages,bursts,contest};
}
const result=kind==='simulation'?sim():await http();await fs.writeFile(out,JSON.stringify({...header,result},null,2)+'\n');
