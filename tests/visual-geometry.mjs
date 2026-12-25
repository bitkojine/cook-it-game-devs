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

import * as T from 'three'
import {staticGeometry} from '../static-geometry.mjs'
test('static box and terrain batches preserve transformed faces, tint and normal direction',()=>{
 for(const source of [new T.BoxGeometry(),new T.PlaneGeometry().rotateX(-Math.PI/2),new T.PlaneGeometry()]){
  const mesh=new T.InstancedMesh(source,new T.MeshLambertMaterial(),3)
  mesh.count=2
  for(let i=0;i<mesh.count;i++){
   const transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(.3*i,.4,-.6*i,'YXZ'))
   transform.scale(new T.Vector3(1,2,.35)).setPosition(i*15,8,-2)
   mesh.setMatrixAt(i,transform);mesh.setColorAt(i,new T.Color(i?0xb75532:0x70ac48))
  }
  const geometry=staticGeometry(mesh),a=geometry.attributes
  assert.equal(geometry.index.count,source.index.count*mesh.count)
  for(let i=0;i<mesh.count;i++){
   const matrix=new T.Matrix4(),tint=new T.Color()
   mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,tint)
   for(let j=0;j<source.index.count;j++){
    const src=source.index.getX(j),dst=geometry.index.getX(i*source.index.count+j)
    const v=new T.Vector3().fromBufferAttribute(source.attributes.position,src).applyMatrix4(matrix)
    const n=new T.Vector3().fromBufferAttribute(source.attributes.normal,src).applyNormalMatrix(new T.Matrix3().getNormalMatrix(matrix))
    assert(v.distanceTo(new T.Vector3().fromBufferAttribute(a.position,dst))<1e-5)
    assert(n.distanceTo(new T.Vector3().fromBufferAttribute(a.normal,dst))<1e-6)
    assert(tint.equals(new T.Color().fromBufferAttribute(a.color,dst)))
   }
  }
 }
})
test('terrain batch indices remain valid beyond 65535 vertices',()=>{
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshLambertMaterial(),17000)
 mesh.setColorAt(0,new T.Color())
 const g=staticGeometry(mesh)
 assert.equal(Math.max(...g.index.array.slice(-6)),67999)
})
