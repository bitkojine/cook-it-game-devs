import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,command,advance} from '../sim.mjs'
import {checkPlan} from '../construction.mjs'
import {suggestFirstGrill,suggestFirstRoute} from '../first-harvest.mjs'
const build=(s,type,cells,id='a',firstHarvest=false)=>command(s,{action:'build',type,cells,firstHarvest},id)
test('first meaningful construction and real first cargo in representative starter timings',()=>{
 for(const enter of [0,20,60,120,240]){
  const s=create(0);advance(s,enter*1000)
  const before=structuredClone(s),k=suggestFirstGrill(s)
  assert.deepEqual(s,before)
  assert(k);assert.equal(checkPlan(s,{action:'build',type:'grill',cells:[k]}).error,undefined)
  assert.equal(build(s,'grill',[k]),undefined)
  // Actual worker travels/builds; no simulated credit for a queued grill.
  assert(!s.harvest);assert(!s.structures[k])
  for(let n=0;n<40&&!s.structures[k];n++)advance(s,(s.now+1)*1000)
  assert.equal(s.structures[k]?.type,'grill')
  const preview=structuredClone(s),route=suggestFirstRoute(s)
  assert.deepEqual(s,preview);assert(route)
  assert.equal(build(s,'belt',route.cells,'a',true),undefined)
  assert.equal(s.harvest.a.status,'queued');assert(!s.harvest.b)
  assert.equal(build(s,'belt',route.cells,'b',true),'Work already scheduled')
  for(let n=0;n<60&&s.harvest.a.status!=='delivered';n++)advance(s,(s.now+1)*1000)
  assert.equal(s.harvest.a.status,'delivered');assert.equal(s.harvest.a.item,route.item)
  assert(s.harvest.a.deliveredAt>=s.harvest.a.placedAt)
  assert(s.harvest.a.deliveredAt-enter<=60,'starter route delivered in target window')
  assert.deepEqual(s.harvestActive,{})
 }
})
test('unrelated cargo and prefilled output cannot complete the personal route; salvage resets it',()=>{
 const s=create(0)
 const k=suggestFirstGrill(s);build(s,'grill',[k])
 advance(s,20000)
 const route=suggestFirstRoute(s);assert(route)
 build(s,'belt',route.cells,'a',true)
 const source=route.cells[0]
 s.delivered=3
 assert.equal(s.harvest.a.status,'queued')
 for(let n=0;n<40&&s.harvest.a.status==='queued';n++)advance(s,(s.now+1)*1000)
 assert.equal(s.harvest.a.status,'connected')
 // Remove the input before a delivery: track the actual route, not fleet cargo.
 s.structures[route.cells.at(-1)].removing=true
 assert.equal(command(s,{action:'remove',cells:[source]},'b'),undefined)
 advance(s,(s.now+60)*1000)
 assert.equal(s.harvest.a.status,'lost')
 assert.deepEqual(s.harvestActive,{})
})
test('no valid route or grill yields no fake suggestion',()=>{
 const s=create(0);s.stock=0
 assert.equal(suggestFirstGrill(s),null)
 assert.equal(suggestFirstRoute(s),undefined)
})
