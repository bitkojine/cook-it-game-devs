import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkPlan} from '../construction.mjs'
import {create,command} from '../sim.mjs'
test('preview agrees with server, including occupied, reserved, insufficient stock and incompatible conveyor',()=>{
 const cases=[
  [{action:'build',type:'grill',cells:['0,1']},null],
  [{action:'build',type:'grill',cells:['-2,0']},'Site occupied'],
  [{action:'build',type:'grill',cells:['no']},'Choose reachable land'],
  [{action:'build',type:'belt',cells:['-2,0','-1,0']},'Connect a producer to a matching input'],
  [{action:'build',type:'road',cells:['0,1','2,1']},'Follow adjacent tiles'],
  [{action:'remove',cells:['0,1']},'Nothing to remove'],
 ]
 for(const [op,want] of cases){
  const s=create(0),before=structuredClone(s)
  assert.equal(checkPlan(s,op).error||null,want)
  assert.deepEqual(s,before)
  assert.equal(command(s,op,'operator')||null,want)
 }
})
test('queued construction path and low stock are rejected preflight and server-side',()=>{
 const s=create(0)
 s.plans.push({k:'0,1',type:'grill'})
 const op={action:'build',type:'farm',cells:['0,1']}
 assert.equal(checkPlan(s,op).error,'Work already scheduled')
 assert.equal(command(s,op,'operator'),'Work already scheduled')
 s.stock=0
 assert.equal(checkPlan(s,op).error,'Not enough alloy · salvage a building')
 assert.equal(command(s,op,'operator'),'Not enough alloy · salvage a building')
})

test('matching conveyor endpoint under construction has a specific truthful reason',()=>{
 const s=create(0)
 s.structures['0,0']={type:'oven',output:2}
 s.plans.push({k:'0,1',type:'grill'})
 const op={action:'build',type:'belt',cells:['0,0','0,1']}
 assert.equal(checkPlan(s,op).error,'Wait for Grill to finish building')
 assert.equal(command(s,op,'operator'),'Wait for Grill to finish building')
})
