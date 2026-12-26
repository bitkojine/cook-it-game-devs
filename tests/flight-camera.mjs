import {test} from 'node:test'
import assert from 'node:assert/strict'
import {position,greatCircleDistance} from '../mars/planet.mjs'
import {planetCamera,maxMetresPerPixel,minMetresPerPixel,dot} from '../planet-camera.js'
import {flightCamera,descentCamera,DESCENT_MS} from '../flight-camera.js'
const w=390,h=844,home=position(8,40)
test('cinematic approach starts at the whole planet and ends on the real factory location',()=>{
 const start=planetCamera(position(18.65,226.2),.7,maxMetresPerPixel(w,h))
 assert.equal(descentCamera(start,home,w,h,0),start)
 let prev=Infinity
 for(let t=0;t<=DESCENT_MS;t+=40){
  const c=descentCamera(start,home,w,h,t)
  assert.ok(c.mpp<=prev+1e-8);prev=c.mpp
  assert.ok(Math.abs(dot(c.up,c.right))<1e-9)
  assert.ok(Math.abs(dot(c.up,c.down))<1e-9)
 }
 const end=descentCamera(start,home,w,h,DESCENT_MS)
 assert.ok(greatCircleDistance(end.up,home)<.001)
 assert.ok(Math.abs(end.mpp-minMetresPerPixel(w,h))<1e-9)
})
test('descent from exact antipode stays on the sphere and reaches the home',()=>{
 const start=planetCamera(home.map(n=>-n),0,maxMetresPerPixel(w,h))
 const mid=descentCamera(start,home,w,h,325)
 assert.ok(Math.abs(Math.hypot(...mid.up)-1)<1e-9)
 assert.ok(greatCircleDistance(descentCamera(start,home,w,h,650).up,home)<.001)
})

test('landing from the centered globe zooms immediately to the playable district scale',async()=>{
 const {mapScale}=await import('../map-camera.js')
 for(const [width,height] of [[390,844],[1100,850]]){
  const start=planetCamera(home,0,maxMetresPerPixel(width,height))
  const target=1/mapScale(width,height,1)
  const at=t=>descentCamera(start,home,width,height,t,target)
  assert(at(120).mpp<start.mpp)
  assert(Math.abs(at(DESCENT_MS).mpp-target)<1e-9)
  assert(Math.abs(at(14000).mpp-target)<1e-9)
 }
})

test('close-up flights pull back and carry heading smoothly across the pole',()=>{
 const start=planetCamera(position(60,0),.7,.1),end=planetCamera(position(60,180),-.2,.2)
 let prev=start
 for(let i=1;i<=200;i++){
  const cam=flightCamera(start,end,w,h,i/200)
  assert.ok(dot(prev.right,cam.right)>.995)
  assert.ok(Math.abs(dot(cam.right,cam.up))<1e-10)
  assert.ok(Math.abs(Math.hypot(...cam.down)-1)<1e-10)
  if(i===100)assert.ok(cam.mpp>8000)
  prev=cam
 }
 assert.equal(prev,end)
})
