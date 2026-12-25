// Run after npm run build. Real bundled Worker, synthetic in-memory room.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {create,command,advance} from '../sim.mjs'
import worker from '../dist/server/index.js'
const real=Date.now
for(const active of [false,true])for(const hours of [6,24]){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 const DB={prepare(q){const st=db.prepare(q);return {bind(...args){return {first:()=>st.get(...args),run:()=>({meta:st.run(...args)})}}}}}
 const s=create(0),end=hours*3600000
 if(active)command(s,{action:'build',type:'grill',cells:['0,1']},'builder')
 db.prepare('INSERT INTO rooms VALUES (?,0,?)').run('mm:green-mars:district-1',JSON.stringify(s))
 const id=crypto.randomUUID()
 Date.now=()=>end
 try{
  const jobs=[]
  const get=()=>worker.fetch(new Request('http://localhost/world',{headers:{'X-Player':id}}),{DB},{waitUntil:p=>jobs.push(p)})
  const t=performance.now(),first=await get(),firstMs=performance.now()-t
  await Promise.all(jobs)
  const settled=performance.now()-t
  const next=await get(),warm=performance.now()-t-settled
  assert.equal(next.status,200)
  const row=db.prepare('SELECT * FROM rooms').get()
  for(let time=1000;time<=end;time+=1000)advance(s,time)
  assert.deepEqual(JSON.parse(row.data),JSON.parse(JSON.stringify(s)))
  console.log({active,hours,status:first.status,firstMs:Math.round(firstMs),settledMs:Math.round(settled),warmMs:+warm.toFixed(2),writes:row.rev})
 }finally{Date.now=real;db.close()}
}
