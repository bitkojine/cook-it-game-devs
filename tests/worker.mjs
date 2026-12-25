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
  now+=1205000
  assert.equal((await send(b)).status,202)
  assert.equal((await send(b)).status,202)
  const latest=await (await send(a)).json()
  assert.equal(latest.now,Math.floor(now/1000))
  assert.equal(latest.me.credit,20)
  assert.equal(db.prepare("SELECT data FROM rooms WHERE id='works:old'").get().data,'original')
 }finally{Date.now=real;db.close()}
})
