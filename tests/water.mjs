import test from 'node:test'
import assert from 'node:assert/strict'
import {visible,sample,top} from '../surface.js'
import {waterData,makeWater} from '../water.js'
import {Scene} from 'three'
const columns=visible(-10,-8,38,86,Math.cos(.39),Math.sin(.39)).columns
const wet=columns.filter(c=>c.water)
test('every wet voxel has a surface, matched banks and downstream drop faces',()=>{
 const {points,indices,banks,drops}=waterData(columns)
 let falls=0,retained=0,quads=0
 for(const {x,z,y,stream} of wet){
  const cell=sample(x,z)
  assert.equal(top(cell),y)
  assert.equal(points[40*quads+1],y)
  quads++
  if(!stream)continue
  for(const [a,b] of [[1,0],[0,1],[-1,0],[0,-1]]){
   const dst=sample(x+a,z+b)
   if(top(dst)>=y)continue
   if(!dst.water){retained++;continue}
   assert.equal(points[40*quads+1],y)
   assert(Math.abs(points[40*quads+21]-top(dst))<1e-6)
   quads++;falls++
  }
 }
 assert(falls>0&&retained>0&&drops.length>0)
 assert.equal(retained,banks.length)
 assert.equal(quads*6,indices.length)
 assert.equal(points.length,quads*40)
 assert(points.every(Number.isFinite))
})
test('overlapping camera windows agree at shared water corners',()=>{
 const other=visible(8,4,26,52,Math.cos(.39),Math.sin(.39)).columns
 const values=new Map()
 let duplicates=0
 for(const window of [columns,other]){
  const {points}=waterData(window)
  for(let i=0;i<points.length;i+=10){
   if(points[i+8])continue
   const key=points.slice(i,i+3).join(',')
   const info=points.slice(i+3,i+8)
   if(values.has(key)){assert.deepEqual(info,values.get(key));duplicates++}
   values.set(key,info)
  }
 }
 assert(duplicates>100)
})
test('one water mesh, no geometry churn per tick and live reduced motion',()=>{
 const motion={matches:false}
 globalThis.window={matchMedia:()=>motion}
 try{
  const scene=new Scene(),water=makeWater(scene)
  water.update(columns,()=>{})
  assert.equal(scene.children.length,1)
  const [mesh]=scene.children,geo=mesh.geometry
  assert(mesh.material.fog)
  assert(mesh.material.uniforms.fogColor&&mesh.material.uniforms.fogNear&&mesh.material.uniforms.fogFar)
  water.tick(4.3)
  assert.equal(mesh.material.uniforms.clock.value,4.3)
  motion.matches=true
  water.tick(9)
  assert.equal(mesh.material.uniforms.clock.value,0)
  assert.equal(mesh.geometry,geo)
 }finally{delete globalThis.window}
})
