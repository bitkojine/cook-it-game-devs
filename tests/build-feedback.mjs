import {test} from 'node:test'
import assert from 'node:assert/strict'
import {completedBuilds,routeSegments} from '../build-feedback.mjs'
import {terrain} from '../world.mjs'
const state=(rev,plans=[],structures={},belts=[])=>({rev,plans,structures,belts})
test('construction feedback only celebrates an authoritative completed plan, not initial or canceled work',()=>{
 const p={k:'0,1',type:'grill'}
 const before=state(1,[p])
 const after=state(2,[],{'0,1':{type:'grill'}})
 assert.deepEqual(completedBuilds(null,after),[])
 assert.deepEqual(completedBuilds(before,state(2)),[])
 assert.deepEqual(completedBuilds(before,after),[p])
 assert.deepEqual(completedBuilds(after,after),[])
 assert.deepEqual(completedBuilds(state(1,[{...p,remove:true}]),after),[])
})
test('conveyor completion requires exact ordered path and route preview preserves direction',()=>{
 const a='0,0',b=terrain[a].neighbors[0],p={k:a,type:'belt',path:[a,b]}
 const before=state(1,[p])
 assert.deepEqual(completedBuilds(before,state(2,[],{},[{path:[b,a]}])),[])
 assert.deepEqual(completedBuilds(before,state(2,[],{},[{path:[a,b]}])),[p])
 const [forward]=routeSegments([a,b],terrain),[back]=routeSegments([b,a],terrain)
 assert.equal(forward.dx+back.dx,0);assert.equal(forward.dz+back.dz,0)
 assert.deepEqual(routeSegments([a,'unknown'],terrain),[])
})

test('construction progress reflects queued, travelling, working, and connecting jobs',async()=>{
 const {planStatus,planAt}=await import('../build-feedback.mjs')
 const plan={k:'0,1',type:'grill',bot:3},s={plans:[plan],workers:[]}
 assert.equal(planStatus(s,plan,12).phase,'queued')
 s.workers=[{id:3,job:{kind:'build',start:10,arrive:14,finish:19}}]
 assert.deepEqual(planStatus(s,plan,12),{phase:'travelling',progress:0,seconds:2,bot:3})
 assert.equal(planStatus(s,plan,16).progress,.4)
 assert.equal(planStatus(s,plan,22).progress,.99)
 s.workers[0].job={kind:'wire',start:20,arrive:24,finish:25}
 assert.deepEqual(planStatus(s,plan,22),{phase:'connecting',progress:.4,seconds:3,bot:3})
 const belt={k:'0,0',path:['0,0','1,0','2,0'],type:'belt'};s.plans.push(belt)
 assert.equal(planAt(s,'1,0'),belt);assert.equal(planAt(s,'2,0'),undefined)
})
