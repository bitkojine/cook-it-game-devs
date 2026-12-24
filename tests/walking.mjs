import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ground,walkable,spawnWalk,walk,look,EYE_HEIGHT,WALK_SPEED} from '../walking.js'
import {terrain} from '../world.mjs'
test('safe spawn stays on ground and avoids occupied center',()=>{
 const p=spawnWalk(0,0,{'0,0':{type:'oven'}});assert.ok(p);assert.ok(walkable(p.x,p.z,{'0,0':{type:'oven'}}));assert.equal(p.y,ground(p.x,p.z)+EYE_HEIGHT)
})
test('walk is local, ground-following, normalized and capped for long frames',()=>{
 const p=spawnWalk(0,0),x=p.x,z=p.z;walk(p,new Set(['KeyW','KeyD']),.1);assert.ok(Math.hypot(p.x-x,p.z-z)<=WALK_SPEED*.1+1e-8);assert.ok(Math.hypot(p.x-x,p.z-z)>0);assert.equal(p.y,ground(p.x,p.z)+EYE_HEIGHT)
 const x2=p.x,z2=p.z;walk(p,new Set(['KeyW']),10);assert.ok(Math.hypot(p.x-x2,p.z-z2)<=WALK_SPEED*.1+1e-8)
})
test('water, cliffs, building boundaries and far edge are blocked',()=>{
 const wet=Object.values(terrain).find(t=>t.water);assert.equal(walkable(wet.x,wet.z),false);assert.equal(walkable(0,0,{'0,0':{type:'oven'}}),false);assert.equal(walkable(1000,0),false);assert.equal(walkable(0,0,{},ground(0,0)+5),false)
})
test('pitch bounded and yaw changes with horizontal look',()=>{const p=spawnWalk(0,0);look(p,100,10000);assert.ok(p.yaw<0);assert.equal(p.pitch,-1.35);look(p,0,-20000);assert.equal(p.pitch,1.35)})

test('new shared structure cannot leave a stationary camera stuck inside geometry',()=>{
 const p=spawnWalk(0,0),yaw=p.yaw=.7,pitch=p.pitch=.3
 const structures={'0,0':{type:'grill'}}
 walk(p,new Set(),0,structures)
 assert(walkable(p.x,p.z,structures));assert.equal(p.y,ground(p.x,p.z)+EYE_HEIGHT)
 assert.equal(p.yaw,yaw);assert.equal(p.pitch,pitch)
})
