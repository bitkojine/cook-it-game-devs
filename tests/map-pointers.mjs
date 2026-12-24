import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MapPointers} from '../map-pointers.js'
test('pinch continues from new pair after third finger and original finger release',()=>{
 const input=new MapPointers()
 input.start(1,100,10);input.start(2,200,10);input.start(3,350,10)
 assert.equal(input.move(3,350,10),null)
 input.end(1)
 assert.deepEqual(input.move(2,201,10),[.5,0,149/150])
})
test('untracked and unused fingers do not pan; ordinary two finger movement remains precise',()=>{
 const input=new MapPointers()
 input.start(1,100,10);input.start(2,200,10)
 assert.deepEqual(input.move(2,210,10),[5,0,1.1])
 input.start(3,350,10)
 assert.equal(input.move(3,450,10),null)
 input.end(3)
 assert.deepEqual(input.move(2,220,10),[5,0,120/110])
 assert.equal(input.move(999,500,10),null)
})
test('cancellation and new pinch rebase, leaving one finger never creates a pan',()=>{
 const input=new MapPointers()
 input.start(1,100,10);input.start(2,200,10);input.start(3,350,10)
 input.end(2)
 assert.deepEqual(input.move(3,352,10),[1,0,252/250])
 input.end(1)
 assert.equal(input.move(3,450,10),null)
 input.start(4,550,10)
 assert.deepEqual(input.move(4,560,10),[5,0,1.1])
 input.clear();assert.equal(input.size,0);assert.equal(input.move(4,600,10),null)
})
test('coincident fingers never invert or collapse camera zoom',()=>{
 const input=new MapPointers()
 input.start(1,10,10);input.start(2,10,10)
 assert.equal(input.move(2,10,10),null)
 assert.deepEqual(input.move(2,11,10),[.5,0,1])
})
