import {test} from 'node:test'
import assert from 'node:assert/strict'
import {serveTerrain,tileAddress} from '../../mars/terrain-delivery.mjs'
const url='https://game.example/terrain/mola-v2/'
test('validates a finite read-only tile address',()=>{
 assert.equal(tileAddress('/terrain/mola-v2/128/40/82.bin').key,'mola-v2/128/40/82.bin')
 for(const path of ['32/999/0.bin','128/20/0.bin','128/0/177.bin','16/01/3.bin','4/0/0.bin','16/0/0.bin/extra'])assert.equal(tileAddress('/terrain/mola-v2/'+path),null)
})
test('exact signed samples are cached and served immutably, no upstream repeat',async()=>{
 const map=new Map(),bucket={get:async k=>map.has(k)?{size:map.get(k).length,body:map.get(k)}:null,put:async(k,b)=>map.set(k,b)}
 let calls=0
 const fetcher=async(_,opt)=>{
  calls++;const [,a,b]=opt.headers.Range.match(/bytes=(\d+)-(\d+)/)
  const size=Number(b)-Number(a)+1,bytes=new Uint8Array(size);for(let i=0;i<size;i+=2){bytes[i]=0xff;bytes[i+1]=0x9c}
  return new Response(bytes,{status:206,headers:{'Content-Range':`bytes ${a}-${b}/129761280`}})
 }
 const req=new Request(url+'128/40/82.bin')
 const first=await serveTerrain(req,bucket,fetcher);assert.equal(first.status,200);assert.equal(first.headers.get('Cache-Control'),'public, max-age=31536000, immutable');const bytes=new Uint8Array(await first.arrayBuffer());assert.equal(bytes.length,33800);assert.deepEqual([...bytes.slice(0,4)],[255,156,255,156])
 const initial=calls;const second=await serveTerrain(req,bucket,fetcher);assert.equal(second.status,200);assert.equal(calls,initial);assert.deepEqual(new Uint8Array(await second.arrayBuffer()),bytes)
 assert.equal((await serveTerrain(new Request(req,{method:'POST'}),bucket,fetcher)).status,405)
})
test('failed upstream never becomes a cached or successful tile',async()=>{
 let puts=0;const bucket={get:async()=>null,put:async()=>puts++}
 assert.equal((await serveTerrain(new Request(url+'128/40/82.bin'),bucket,async()=>new Response('wrong'))).status,502)
 assert.equal(puts,0)
})
test('adjacent tiles reuse the same source range instead of repeating megabyte downloads',async()=>{
 const bucket={get:async()=>null,put:async()=>{}}
 let calls=0
 const fetcher=async(_,opt)=>{calls++;const [,a,b]=opt.headers.Range.match(/bytes=(\d+)-(\d+)/)
  return new Response(new Uint8Array(Number(b)-Number(a)+1),{status:206,headers:{'Content-Range':`bytes ${a}-${b}/129761280`}})
 }
 const rs=[];for(const x of [40,41,42])rs.push(await serveTerrain(new Request(url+'128/'+x+'/82.bin'),bucket,fetcher))
 assert.deepEqual(rs.map(r=>r.status),[200,200,200]);assert.equal(calls,1)
})
