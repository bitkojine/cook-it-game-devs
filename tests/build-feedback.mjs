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
