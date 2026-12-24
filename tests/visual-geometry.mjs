import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cliffFaces,roadStripeLength,intersectsBuilding} from '../visual-geometry.mjs'
import {visible,sample,top} from '../surface.js'
import {walkable} from '../walking.js'

test('all exposed cliff sides close exactly to their neighbour with no overlapping coplanar faces',()=>{
 const {columns}=visible(0,0,22,44,Math.cos(.39),Math.sin(.39))
 let faces=0
 for(const c of columns){
  const f=cliffFaces(c)
  for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const low=top(sample(c.x+dx,c.z+dz)),side=f.filter(s=>s.x===c.x+dx*.5&&s.z===c.z+dz*.5)
   if(c.water||low>=c.y){assert.equal(side.length,0);continue}
   faces++
   assert(Math.abs(side.reduce((sum,s)=>sum+s.height,0)-(c.y-low))<1e-8)
   assert(Math.abs(Math.max(...side.map(s=>s.y+s.height/2))-c.y)<1e-8)
   assert(Math.abs(Math.min(...side.map(s=>s.y-s.height/2))-low)<1e-8)
   assert(side.every(s=>s.height>0))
  }
 }
 assert(faces>100)
})
test('road stripe corners stay inside the hex',()=>{
 const r=3.43
 for(let x=-2;x<=2;x++)assert(roadStripeLength(x)/2+(Math.abs(x)+.06)/Math.sqrt(3)<r)
})
test('first person clears projecting grill counter and farm fence',()=>{
 assert(intersectsBuilding(0,3.25,{x:0,z:0},'grill',.32))
 assert(!walkable(0,3.25,{'0,0':{type:'grill'}}))
 assert(intersectsBuilding(2.85,0,{x:0,z:0},'farm',.32))
 assert(!intersectsBuilding(0,0,{x:0,z:0},'road',.32))
})
