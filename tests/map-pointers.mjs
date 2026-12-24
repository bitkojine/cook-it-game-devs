import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MapPointers} from '../map-pointers.js'
test('pinch continues from new pair after third finger and original finger release',()=>{
 const input=new MapPointers()
 input.start(1,100,10);input.start(2,200,10);input.start(3,350,10)
 assert.equal(input.move(3,350,10),null)
 input.end(1)
 assert.deepEqual(input.move(2,201,10),[.5,0,149/150,0,275.5,10])
})
test('untracked and unused fingers do not pan; ordinary two finger movement remains precise',()=>{
 const input=new MapPointers()
 input.start(1,100,10);input.start(2,200,10)
 assert.deepEqual(input.move(2,210,10),[5,0,1.1,0,155,10])
 input.start(3,350,10)
 assert.equal(input.move(3,450,10),null)
 input.end(3)
 assert.deepEqual(input.move(2,220,10),[5,0,120/110,0,160,10])
 assert.equal(input.move(999,500,10),null)
})
test('cancellation and new pinch rebase, leaving one finger never creates a pan',()=>{
 const input=new MapPointers()
 input.start(1,100,10);input.start(2,200,10);input.start(3,350,10)
 input.end(2)
 assert.deepEqual(input.move(3,352,10),[1,0,252/250,0,226,10])
 input.end(1)
 assert.equal(input.move(3,450,10),null)
 input.start(4,550,10)
 assert.deepEqual(input.move(4,560,10),[5,0,1.1,0,505,10])
 input.clear();assert.equal(input.size,0);assert.equal(input.move(4,600,10),null)
})
test('coincident fingers never invert or collapse camera zoom',()=>{
 const input=new MapPointers()
 input.start(1,10,10);input.start(2,10,10)
 assert.equal(input.move(2,10,10),null)
 assert.deepEqual(input.move(2,11,10),[.5,0,1,0,10.5,10])
})

test('clockwise twist produces clockwise camera rotation and wrap-safe delta',()=>{
 const input=new MapPointers()
 input.start(1,100,100);input.start(2,200,100)
 assert.deepEqual(input.move(2,100,200),[-50,50,1,Math.PI/2,100,150])
 input.clear();input.start(1,0,0);input.start(2,-100,1)
 const delta=input.move(2,-100,-1)
 assert.ok(delta[3]>0&&delta[3]<.021)
})
test('new pointer membership never produces a rotation jump',()=>{
 const input=new MapPointers()
 input.start(1,100,100);input.start(2,200,100);input.start(3,200,200)
 input.end(1)
 const delta=input.move(2,200,101)
 assert.equal(delta[3],0)
 assert.equal(delta[2],.99)
})
