import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../dist/server/index.js'
test('published worker serves clients, shares builds, preserves old rooms and advances on demand',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 db.exec("INSERT INTO rooms VALUES ('works:old',44,'original')")
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
 const a=crypto.randomUUID(),b=crypto.randomUUID()
 const send=(id,op,path='/world')=>worker.fetch(new Request('https://example.org'+path,{method:op?'POST':'GET',headers:{'X-Player':id,'Content-Type':'application/json'},body:op&&JSON.stringify(op)}),{DB})
 const real=Date.now
 let now=real()
 const {create}=await import('../sim.mjs')
 db.prepare('INSERT INTO rooms VALUES (?,0,?)').run('mm:green-mars:district-2',JSON.stringify(create(now)))
 Date.now=()=>now
 try{
  assert((await (await send(a,null,'/')).text()).includes('Mechanical Munchies'))
  assert((await (await send(a,null,'/app.js')).text()).includes('mm.operator'))
  assert.equal((await (await send(a,{action:'pledge'})).json()).pledge,12)
  const quote=await (await send(b)).json()
  assert.equal(quote.rush.goal,10)
  const rush={action:'pledge',kind:'rush',goal:10,fleet:1,ahead:0}
  assert.match((await (await send(b,rush)).json()).error,/Manifest changed/)
  const accepted=await (await send(b,{...rush,ahead:12})).json()
  assert.equal(accepted.signed.deadline,accepted.due-45)
  assert.equal(accepted.signed.miss,10)
  assert(!accepted.signed.operator)
  const op={action:'build',type:'grill',cells:['0,1']}
  const pair=await Promise.all([send(a,op).then(x=>x.json()),send(b,op).then(x=>x.json())])
  assert.equal(pair.filter(x=>x.error).length,1)
  now+=90000
  const other=await (await send(b)).json()
  assert(other.pledge===10&&other.ahead===12&&!other.book&&other.delivered>0&&other.stock===42)
  now+=45000
  const expired=await (await send(b)).json()
  assert.equal(expired.signed.status,'missed')
  assert.equal(expired.me.debt,10)
  assert.equal((await (await send(a)).json()).me.debt,0)
  now+=7205000
  for(const remaining of [3605,5]){
   const progress=await send(b)
   assert.equal(progress.status,202)
   assert.equal((await progress.json()).remaining,remaining)
  }
  const latest=await (await send(a)).json()
  assert.equal(latest.now,Math.floor(now/1000))
  assert.equal(latest.me.credit,20)
  assert.equal(db.prepare("SELECT data FROM rooms WHERE id='works:old'").get().data,'original')
 }finally{Date.now=real;db.close()}
})

test('one GET advances six hours after disconnect and a newer revision wins',async()=>{
 const {create,command,advance}=await import('../sim.mjs')
 const now=Date.now(),start=now-21600000,real=Date.now
 const state=create(start)
 command(state,{action:'build',type:'grill',cells:['0,1']},'a')
 command(state,{action:'pledge'},'a')
 const key='mm:green-mars:district-2'
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
 Date.now=()=>now
 try{
  const expected=structuredClone(state)
  advance(expected,now)
  for(const conflict of [false,true]){
   db.prepare('INSERT OR REPLACE INTO rooms VALUES (?,0,?)').run(key,JSON.stringify(state))
   let work
   const r=await worker.fetch(new Request('https://example.org/world',{headers:{'X-Player':crypto.randomUUID()}}),{DB},{waitUntil:p=>work=p})
   assert.equal(r.status,202)
   assert.equal((await r.json()).remaining,18000)
   if(conflict)db.prepare('UPDATE rooms SET rev=rev+1,data=? WHERE id=?').run('new revision',key)
   await work
   const row=db.prepare('SELECT * FROM rooms WHERE id=?').get(key)
   if(conflict)assert.equal(row.data,'new revision')
   else assert.deepEqual(JSON.parse(row.data),JSON.parse(JSON.stringify(expected)))
  }
 }finally{Date.now=real;db.close()}
})

test('first-harvest progress is private and reflects only accepted cargo on your own route',async()=>{
 const {create,command,advance}=await import('../sim.mjs')
 const {suggestFirstGrill,suggestFirstRoute}=await import('../first-harvest.mjs')
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
 const a=crypto.randomUUID(),b=crypto.randomUUID(),now=Date.now(),real=Date.now
 const s=create(now-20000),k=suggestFirstGrill(s)
 command(s,{action:'build',type:'grill',cells:[k]},'setup')
 advance(s,now)
 const route=suggestFirstRoute(s);assert(route)
 db.prepare("INSERT INTO rooms VALUES ('mm:green-mars:district-2',0,?)").run(JSON.stringify(s))
 let clock=now;Date.now=()=>clock
 const send=async(id,op)=> (await worker.fetch(new Request('https://example.org/world',{method:op?'POST':'GET',headers:{'X-Player':id,'Content-Type':'application/json'},body:op&&JSON.stringify(op)}),{DB})).json()
 try{
  const placed=await send(a,{action:'build',type:'belt',cells:route.cells,firstHarvest:true})
  assert.equal(placed.firstHarvest.status,'queued')
  assert.equal((await send(b)).firstHarvest,null)
  for(const name of ['harvest','harvestActive'])assert(!Object.hasOwn(placed,name))
  clock+=60000
  const delivered=await send(a);assert.equal(delivered.firstHarvest.status,'delivered')
  assert.equal(delivered.firstHarvest.item,route.item)
  assert.equal((await send(b)).firstHarvest,null)
 }finally{Date.now=real;db.close()}
})

test('new planet is empty, both operators share real builds and the old world remains unchanged',async()=>{
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 const old='mm:green-mars:district-1'
 db.prepare('INSERT INTO rooms VALUES (?,4,?)').run(old,'old-world')
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
 const a=crypto.randomUUID(),b=crypto.randomUUID()
 const send=async(id,op)=> (await worker.fetch(new Request('https://example.org/world',{method:op?'POST':'GET',headers:{'X-Player':id,'Content-Type':'application/json'},body:op&&JSON.stringify(op)}),{DB})).json()
 let clock=Date.now();const real=Date.now;Date.now=()=>clock
 try{
  const fresh=await send(a)
  assert.deepEqual(fresh.structures,{});assert.deepEqual(fresh.belts,[])
  assert.equal(fresh.workers.length,3);assert.equal(fresh.stock,100);assert.equal(fresh.me.debt,0)
  const {suggestRecoveryStage}=await import('../first-harvest.mjs')
  const plot=suggestRecoveryStage(fresh)
  assert.equal(plot.type,'farm')
  const build=await send(a,{action:'build',type:'farm',cells:[plot.cell]})
  assert(!build.error)
  clock+=30000
  const other=await send(b);assert.equal(other.structures[plot.cell].type,'farm');assert(other.structures[plot.cell].output>0)
  assert.equal(db.prepare('SELECT data FROM rooms WHERE id=?').get(old).data,'old-world')
 }finally{Date.now=real;db.close()}
})
