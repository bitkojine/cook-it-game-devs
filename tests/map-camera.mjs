import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mapGround,mapScreen,mapGesture,mapScale,wrapAngle} from '../map-camera.js'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} vs ${b}`)
test('map projection and inverse agree all around the compass',()=>{
 for(let angle=-Math.PI;angle<=Math.PI;angle+=Math.PI/12){
  const settings=[12,-18,angle,9,390,844]
  const [x,y]=mapScreen(...settings,16,-25,8)
  const [gx,gz]=mapGround(...settings,x,y,8)
  near(gx,16);near(gz,-25)
 }
})
test('combined twist, pan and zoom preserve the elevated ground point under the fingers',()=>{
 const state={cx:0,cz:0,angle:.39,zoom:1,w:390,h:844}
 const gesture={dx:13,dy:-19,factor:1.3,turn:Math.PI*.65,x:247,y:433,height:5}
 const anchor=mapGround(state.cx,state.cz,state.angle,mapScale(state.w,state.h,state.zoom),state.w,state.h,gesture.x-gesture.dx,gesture.y-gesture.dy,gesture.height)
 const next=mapGesture(state,gesture)
 const screen=mapScreen(next.cx,next.cz,next.angle,mapScale(state.w,state.h,next.zoom),state.w,state.h,...anchor,gesture.height)
 near(screen[0],gesture.x);near(screen[1],gesture.y);near(next.angle,wrapAngle(.39+gesture.turn))
})
test('camera respects pan and zoom bounds while crossing the angle seam',()=>{
 const s={cx:79,cz:61,angle:Math.PI-.01,zoom:1.9,w:390,h:844}
 const n=mapGesture(s,{dx:0,dy:0,factor:5,turn:.05,x:195,y:388.24})
 assert.equal(n.zoom,2);assert.ok(n.angle<0);assert.ok(n.cx<=80&&n.cz<=62)
})
