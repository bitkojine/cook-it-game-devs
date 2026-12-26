import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RADIUS,position,greatCircleDistance,pan} from '../mars/planet.mjs'
import {districtChart,chartGesture,planetCamera,planetPoint,planetScreen,planetGesture,localOffset,localPlanetCamera,localReturn,maxMetresPerPixel,minMetresPerPixel,scaleLabel,dot} from '../planet-camera.js'
const home=position(8,40),w=390,h=844,near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
test('full Mars fits in portrait with real radius and scale',()=>{
 const max=maxMetresPerPixel(w,h),cam=planetCamera(home,.39,max)
 const diameter=2*RADIUS/max
 assert.ok(diameter<w&&diameter>0.85*w)
 const [x,y]=planetScreen(cam,w,h,home);near(x,w/2);near(y,h*.46)
 assert.equal(planetPoint(cam,w,h,0,0),null)
 const label=scaleLabel(max);assert.ok(label.label.endsWith('km')&&label.pixels<=100)
})
test('continuous pinch spans the entire scale and is bounded at both limits',()=>{
 let cam=localPlanetCamera(home,0,0,.39,w,h)
 const center={dx:0,dy:0,turn:0,x:w/2,y:h*.46}
 for(let i=0;i<80;i++)cam=planetGesture(cam,w,h,{...center,factor:.7})
 near(cam.mpp,maxMetresPerPixel(w,h));assert.ok(greatCircleDistance(home,cam.up)<.01)
 for(let i=0;i<80;i++)cam=planetGesture(cam,w,h,{...center,factor:1.4})
 near(cam.mpp,minMetresPerPixel(w,h));assert.ok(localReturn(cam,home,w,h))
})
test('orbital pan pinch and twist preserve the point under both fingertips',()=>{
 const cam=planetCamera(home,.39,5000),g={dx:17,dy:-19,factor:1.4,turn:.6,x:227,y:420}
 const before=planetPoint(cam,w,h,g.x-g.dx,g.y-g.dy)
 const next=planetGesture(cam,w,h,g),after=planetPoint(next,w,h,g.x,g.y)
 assert.ok(greatCircleDistance(before,after)<.001)
 const screen=planetScreen(next,w,h,before);near(screen[0],g.x);near(screen[1],g.y)
})
test('orbit across poles and date line preserves an orthonormal frame',()=>{
 let cam=planetCamera(position(89,179),.2,maxMetresPerPixel(w,h))
 for(let i=0;i<160;i++){
  cam=planetGesture(cam,w,h,{dx:20,dy:50,factor:1,turn:.12,x:w/2+20,y:h*.46+50})
  for(const v of [cam.up,cam.right,cam.down])near(Math.hypot(...v),1)
  near(dot(cam.up,cam.right),0);near(dot(cam.up,cam.down),0);near(dot(cam.right,cam.down),0)
 }
 assert.ok(greatCircleDistance(home,cam.up)>1000)
})
test('local coordinates are metre-accurate, zoom returns only to the playable area',()=>{
 const at=pan(home,35,-24),offset=localOffset(home,at)
 near(offset[0],35,.00001);near(offset[1],-24,.00001)
 const cam=localPlanetCamera(home,35,-24,.72,w,h),local=localReturn(cam,home,w,h)
 near(local.cx,35,.00001);near(local.cz,-24,.00001);near(local.angle,.72)
 assert.equal(localReturn(planetCamera(position(-35,-80),0,minMetresPerPixel(w,h)),home,w,h),null)
})
test('planet raster is bounded, deterministic and includes green land, ocean and space',async()=>{
 const {paintPlanetRows}=await import('../planet-overview.js')
 const rw=80,rh=120,cam=planetCamera(home,.39,maxMetresPerPixel(w,h))
 const a=new Uint8ClampedArray(rw*rh*4),b=new Uint8ClampedArray(a.length)
 paintPlanetRows(a,rw,rh,cam,w,h,0,rh)
 paintPlanetRows(b,rw,rh,cam,w,h,0,40);paintPlanetRows(b,rw,rh,cam,w,h,40,rh)
 assert.deepEqual(a,b)
 let green=0,sea=0,space=0
 for(let i=0;i<a.length;i+=4){assert.equal(a[i+3],255);if(a[i]===11&&a[i+1]===24)space++;else if(a[i+1]>a[i]&&a[i+1]>a[i+2])green++;else if(a[i+2]>a[i+1]&&a[i+2]>75)sea++}
 assert.ok(green>0&&sea>0&&space>0)
})
test('orbital terrain uses resolution-filtered canonical world samples',async()=>{
 const {surface}=await import('../mars/planet.mjs')
 assert.deepEqual(surface(home,7841,0),surface(home))
 const data=surface(home,7841,100000)
 assert.ok(Number.isFinite(data.height))
 assert.equal(data.biome,surface(home,7841,100000).biome)
})
test('geographic globe is north-up and east-right at zero rotation',()=>{
 const cam=planetCamera(position(0,0),0,maxMetresPerPixel(w,h))
 const north=planetScreen(cam,w,h,position(20,0)),east=planetScreen(cam,w,h,position(0,20))
 assert.ok(north[1]<h*.46);assert.ok(east[0]>w/2)
})
test('GPU elevation texture preserves signed metres and full MOLA precision',async()=>{
 const {encodeElevation}=await import('../planet-overview.js')
 const grid=Int16Array.from([-32768,-2500,-1,0,1,21200,32767])
 const bytes=encodeElevation(grid)
 assert.deepEqual(Array.from(grid),Array.from(grid,(_,i)=>bytes[i*4]*256+bytes[i*4+1]-32768))
 // Linear interpolation of both channels reconstructs the same linear elevation
 // across byte boundaries; no banding due to packed low-byte rollover.
 const a=encodeElevation(Int16Array.from([255,256]))
 assert.equal((a[0]+a[4])*128+(a[1]+a[5])/2-32768,255.5)
})

test('the tilted district chart keeps the same point through a pinch, twist and local handoff',async()=>{
 const {mapGround,mapScreen}=await import('../map-camera.js')
 const start=planetCamera(pan(home,12,-16),.2,.35)
 const g={dx:11,dy:-4,x:235,y:397,factor:2,turn:.3}
 const point=mapGround(12,-16,.2,1/start.mpp,w,h,g.x-g.dx,g.y-g.dy)
 const end=chartGesture(start,home,w,h,g)
 const {cx,cz,angle}=localReturn(end,home,w,h)
 const [x,y]=mapScreen(cx,cz,angle,1/end.mpp,w,h,...point)
 near(x,g.x);near(y,g.y);near(angle,.5)
 assert.equal(districtChart(planetCamera(position(0,0),0,.1),home),null)
})
