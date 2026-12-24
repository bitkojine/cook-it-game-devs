import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scenery,reservedScenery,sceneryCollision} from '../scenery.mjs'
import {terrain} from '../world.mjs'
import {ground,walkable} from '../walking.js'

test('scenery and collision use the exact same deterministic prop geometry',()=>{
 let trunks=0,rocks=0
 for(const t of Object.values(terrain)){
  const parts=scenery(t);assert.deepEqual(parts,scenery(t))
  if(t.water){assert.equal(parts.length,0);continue}
  for(const p of parts.filter(p=>p.solid&&p.tint===0x88502e)){
   assert(sceneryCollision(p.x,p.z,ground(p.x,p.z)));assert(!walkable(p.x,p.z));trunks++
  }
  for(const p of parts.filter(p=>p.tint===0x83968a)){
   assert(Math.abs(p.y-p.h/2-t.h)<1e-8);rocks++
  }
 }
 assert(trunks>10&&rocks>10)
})
test('all existing and planned conveyor cells are kept clear of decorative solids',()=>{
 const t=terrain['-1,2'];assert(scenery(t).length)
 assert(reservedScenery(t.k,{},[],[{path:['-2,2',t.k,'0,2']}]))
 assert(reservedScenery(t.k,{},[{k:'-2,2',path:['-2,2',t.k,'0,2']}],[]))
 assert(reservedScenery(t.k,{[t.k]:{type:'road'}}))
 assert(!reservedScenery(t.k,{},[],[]))
})
