// Run inside the target checkout. Reference module is the exact earlier sim.mjs
// copied beside the new one, so imports use identical world and fleet code.
// Example: git show <previous-commit>:sim.mjs > sim-reference.mjs
// node benchmarks/simulation-compare.mjs ./sim-reference.mjs
import * as actual from '../sim.mjs'
import {expandedFactory} from '../tests/simulation-fixtures.mjs'
import {performance} from 'node:perf_hooks'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import os from 'node:os'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const filepath=process.argv[2];if(!filepath)throw new Error('Provide local pre-change simulation module path')
const reference=await import(pathToFileURL(resolve(filepath)))
const median=xs=>xs.toSorted((a,b)=>a-b)[Math.floor(xs.length/2)]
const fixtures=[]
for(const extra of [0,16,48,96]){
 const seed=expandedFactory(reference,extra),same=expandedFactory(actual,extra)
 assert.deepEqual(seed,same)
 for(const mod of [reference,actual])mod.advance(structuredClone(seed),(seed.now+180)*1000)
 const raw=[];let state
 for(let n=0;n<5;n++){
  const row={trial:n+1};for(const [label,mod] of (n%2?[['after',actual],['before',reference]]:[['before',reference],['after',actual]])){
   const s=structuredClone(seed),cpuStart=process.cpuUsage(),start=performance.now();mod.advance(s,(seed.now+600)*1000);row[label+'Ms']=+(performance.now()-start).toFixed(3);const usage=process.cpuUsage(cpuStart);row[label+'CpuMs']=+((usage.user+usage.system)/1000).toFixed(3)
   row[label+'Digest']=createHash('sha256').update(JSON.stringify(s)).digest('hex');state=s
  }
  assert.equal(row.beforeDigest,row.afterDigest,'Matched simulation state must be byte-equivalent');raw.push(row)
 }
 const before=median(raw.map(r=>r.beforeMs)),after=median(raw.map(r=>r.afterMs)),beforeCPU=median(raw.map(r=>r.beforeCpuMs)),afterCPU=median(raw.map(r=>r.afterCpuMs))
 const result={extraStructures:extra,structures:Object.keys(seed.structures).length,workers:state.workers.length,secondsPerTrial:600,trials:5,beforeMedianMs:before,afterMedianMs:after,beforeCpuMedianMs:beforeCPU,afterCpuMedianMs:afterCPU,cpuSpeedup:+(beforeCPU/afterCPU).toFixed(2),speedup:+(before/after).toFixed(2),bytes:Buffer.byteLength(JSON.stringify(state)),raw};fixtures.push(result);console.log(JSON.stringify(result))
}
await writeFile(process.env.MUNCH_BENCH_OUT||'simulation-compare.json',JSON.stringify({schema:1,at:new Date().toISOString(),node:process.version,cpu:os.cpus()[0].model,logicalCPUs:os.availableParallelism(),referenceCommit:process.env.MUNCH_BEFORE_SHA||'record separately',note:'Alternating order, warmed-up, 5 matched trials per size on local Node only. Not a hosted D1/Worker CPU benchmark.',fixtures},null,2)+'\n')
