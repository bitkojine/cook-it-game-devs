import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from './dist/server/index.js'
import {fresh,tiles,apply,advance,power,period,hub,stage,capacity,status,migrate,previewBelt,beltError,priceLabel} from './rules.js'
const gather={op:'gather',k:'-3,1'}
const build=(k,type)=>({op:'build',k,type})
const belt=(...path)=>({op:'belt',path})
const doIt=(s,...moves)=>moves.forEach(m=>assert.equal(apply(s,m,s.time),undefined,JSON.stringify(m)))
const wait=(s,n)=>advance(s,s.time+n*period)
const start=()=>{
 const s=fresh()
 doIt(s,gather,gather,gather,build('-3,1','dust'),belt('-3,1','-2,1','-1,1',hub))
 wait(s,55)
 doIt(s,build('-2,1','press'))
 wait(s,80)
 return s
}
function cleaning(){
 const s=start()
 doIt(s,build('-2,0','power'),build('-1,-2','plate'),build('3,-2','soap'),build('3,0','water'),build('2,-2','mix'),build('0,-1','wash'),
  belt('3,0','3,-1','2,-1','2,-2'),belt('3,-2','2,-2'),belt('2,-2','1,-2','0,-1'),belt('-1,-2','-1,-1','0,-1'),belt('0,-1','0,0',hub))
 wait(s,70)
 return s
}
function dinner(){
 const s=cleaning()
 doIt(s,gather,gather,gather,gather,build('-2,2','power'),build('-2,3','veg'),build('2,2','water'),build('0,3','cook'),build('1,1','serve'),
  belt('-2,3','-1,3','0,3'),belt('2,2','1,3','0,3'),belt('0,3','0,2','1,1'),belt('0,0','1,0','1,1'),belt('1,1',hub))
 wait(s,110)
 return s
}
test('169 hexes and no early unlocks',()=>{
 assert.equal(Object.keys(tiles).length,169)
 const s=fresh()
 assert.match(apply(s,build('0,0','press'),s.time),/delivery/)
 assert.match(apply(s,belt('-3,1',hub),s.time),/obstacles/)
 assert.deepEqual(s.links,{})
})
test('scrap, inline press, typed parts and cleaning unlock',()=>{
 const s=start()
 assert.equal(stage(s),2);assert.ok(s.made>=12)
 assert.equal(s.components,s.made)
})
test('5 clean plates unlock the kitchen',()=>{
 const s=cleaning();assert.equal(stage(s),3);assert.ok(s.shipped>=5)
})
test('full chain from hand collection through ten orders and split routing',()=>{
 const s=dinner()
 assert.equal(stage(s),4)
 assert.ok(s.orders>=10)
 doIt(s,belt('0,0',hub));assert.equal(s.links['0,0'].length,2)
 const {orders,shipped}=s;wait(s,60);assert.ok(s.orders>orders&&s.shipped>shipped)
})
test('starvation identifies exact ingredient, bounded queue recovers',()=>{
 const s=cleaning()
 doIt(s,{op:'remove',k:'3,-1'});wait(s,100)
 assert.match(status(s,'2,-2'),/Water/)
 assert.equal(s.bins['2,-2'].soap,capacity)
 assert.match(status(s,'3,-2'),/input full/)
 const n=s.shipped
 doIt(s,belt('3,0','3,-1','2,-1'));wait(s,70)
 assert.ok(s.shipped>n)
})
test('blocked output cascades upstream, clears without restart',()=>{
 const s=cleaning()
 doIt(s,{op:'remove',k:'0,0'});wait(s,100)
 assert.match(status(s,'0,-1'),/Output full/)
 assert.equal(s.bins['0,-1'].gel,capacity)
 assert.ok(s.cargo['1,-2'])
 const n=s.shipped;doIt(s,belt('0,-1','0,0',hub));wait(s,40);assert.ok(s.shipped>n)
})
test('overload stops production, refund restores it',()=>{
 const s=dinner()
 doIt(s,{op:'remove',k:'-2,2',expected:'power'})
 assert.ok(power(s)[0]>power(s)[1])
 const n=s.orders;wait(s,40);assert.equal(s.orders,n)
 doIt(s,build('-2,2','power'));wait(s,40);assert.ok(s.orders>n)
})
test('wrong inputs stay blocked without destroying cargo',()=>{
 const s=start()
 doIt(s,belt('-2,1','-2,0'),build('-2,0','mix'))
 wait(s,20);assert.match(status(s,'-2,1'),/rejects Components/)
})
test('old washer recipes, refunds and saved balances survive migration',()=>{
 const v3={version:3,parts:12,shipped:22,tech:[1],machines:{[hub]:'hub','0,0':'wash'},bins:{'0,0':{soap:1,plate:1}},links:{'0,0':[hub]}}
 const s=migrate(v3);wait(s,10);assert.equal(s.shipped,23)
 doIt(s,{op:'remove',k:'0,0',expected:'wash'})
 assert.equal(s.parts,17);assert.equal(v3.parts,12);assert.equal(v3.bins['0,0'].soap,1)
 assert.throws(()=>migrate({version:5}))
})
test('split routes never duplicate cargo',()=>{
 const s=fresh();s.tech=[1];s.cargo['0,0']='part'
 doIt(s,belt('0,0',hub),belt('0,0','1,0'))
 wait(s,1);assert.equal(Object.keys(s.cargo).length+s.components,1)
})
function server(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
 const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
 let id
 const client=()=>{const player=crypto.randomUUID();return async data=>{
  const r=await worker.fetch(new Request('https://game.test/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,player,...data})}),{DB})
  assert.equal(r.status,200);const out=await r.json();if(out.id)id=out.id;return out
 }}
 return {client,db}
}
test('simultaneous purchases cannot double spend shared scrap',async()=>{
 const {client}=server(),a=client(),b=client()
 await a({op:'create'});await Promise.all([a(gather),b(gather)]);await a(gather)
 const results=await Promise.all([a(build('-3,1','dust')),b(build('-4,1','dust'))])
 assert.equal(results.filter(x=>x.error).length,1)
 const s=await a();assert.equal(s.parts,0);assert.equal(s.players,2)
 assert.deepEqual(s.machines,(await b()).machines)
})
test('retried commands only debit once, reconnect sees storage',async()=>{
 const {client}=server(),a=client()
 await a({op:'create'})
 const msg={...gather,actionId:crypto.randomUUID()}
 await a(msg);await a(msg);assert.equal((await client()()).parts,1)
})
test('D1 room migration is durable and preserves prior inventory',async()=>{
 const {client,db}=server(),a=client()
 await a({op:'create'})
 db.prepare('UPDATE rooms SET data=?').run(JSON.stringify({...fresh(),version:3,parts:91}))
 const s=await a();assert.equal(s.parts,91)
 assert.equal(JSON.parse(db.prepare('SELECT data FROM rooms').get().data).version,4)
})
test('rolling order goal unlocks express processing permanently',()=>{
 const s=dinner()
 for(let n=0;n<30;n++){
  s.cargo['-1,2']='order'
  s.links['-1,2']=[hub]
  wait(s,1)
 }
 assert.ok(s.express)
 s.links={}
 wait(s,150)
 assert.equal(s.rate,0)
 assert.ok(s.express)
})
test('disconnecting and replacing a machine refunds only its original inputs',()=>{
 const s=start(),before=s.components
 doIt(s,build('3,0','water'))
 assert.equal(s.components,before-1)
 const remove={op:'remove',k:'3,0',expected:'water'}
 doIt(s,remove)
 assert.equal(s.components,before)
 assert.match(apply(s,remove,s.time),/changed/)
 assert.equal(s.components,before)
})
test('an occupied scrap pile can still fund emergency power',()=>{
 const s=fresh()
 doIt(s,gather,gather,gather,build('-3,1','dust'))
 doIt(s,gather,gather,gather,gather,build('-2,0','power'))
 assert.equal(power(s)[1],11)
})

function crowded(){
 const s=fresh()
 Object.assign(s.machines,{'0,0':'serve','3,1':'cook','2,0':'mix','0,-1':'wash','3,0':'water','3,2':'veg'})
 s.links={'0,-1':['0,0'],'0,0':[hub],'3,0':['3,1'],'3,2':['3,1']}
 return s
}
const viaDepot=['3,1','2,1','1,2','0,2',hub,'0,0']
test('five-segment depot crossing is rejected atomically; detour delivers meals to original plater',()=>{
 const s=crowded(),before=structuredClone(s.links)
 assert.match(apply(s,belt(...viaDepot),s.time),/blocked by Depot \(0,1\)/)
 assert.deepEqual(s.links,before)
 const plan=previewBelt(s,viaDepot,'0,0')
 assert.ok(plan.detour)
 assert.equal(plan.path[0],'3,1')
 assert.equal(plan.path.at(-1),'0,0')
 assert.deepEqual(s.links,before)
 doIt(s,belt(...plan.path))
 for(const [k,out] of Object.entries(before))assert.deepEqual(s.links[k],out)
 s.machines['-2,0']='power'
 s.cargo['3,1']='meal'
 wait(s,plan.path.length)
 assert.equal(s.bins['0,0'].meal,1)
})
test('surrounded plater gives blocker coordinates and offers no path',()=>{
 const s=crowded()
 Object.assign(s.machines,{'1,0':'power','1,-1':'power','-1,0':'power','-1,1':'power'})
 const plan=previewBelt(s,viaDepot,'0,0')
 assert.equal(plan.path,undefined)
 assert.match(plan.error,/Depot \(0,1\)/)
})
test('preserve valid hand routing and reject off-grid, truncated and invalid endpoints',()=>{
 const s=crowded(),path=['3,1','2,1','1,1','1,0','0,0']
 assert.deepEqual(previewBelt(s,path,'0,0'),{path})
 assert.match(previewBelt(s,path,undefined).error,/Missing endpoint/)
 assert.match(previewBelt(s,path.slice(0,-1),'0,0').error,/interrupted/)
 assert.match(previewBelt(s,['3,1','3,0'],'3,0').error,/cannot receive/)
 assert.equal(priceLabel('water'),'1 part')
 assert.equal(priceLabel('serve'),'2 parts')
})
test('new co-op machine invalidates a pending route without phantom changes',()=>{
 const s=crowded(),plan=previewBelt(s,viaDepot,'0,0')
 const k=plan.path[1],before=structuredClone(s.links)
 s.machines[k]='press'
 const reason=beltError(s,plan.path)
 assert.match(reason,/blocked by Press/)
 assert.equal(apply(s,belt(...plan.path),s.time),reason)
 assert.deepEqual(s.links,before)
})
