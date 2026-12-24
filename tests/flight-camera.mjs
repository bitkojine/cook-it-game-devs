import {test} from 'node:test'
import assert from 'node:assert/strict'
import {position,greatCircleDistance} from '../mars/planet.mjs'
import {planetCamera,maxMetresPerPixel,minMetresPerPixel,dot} from '../planet-camera.js'
import {descentCamera,DESCENT_MS} from '../flight-camera.js'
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
