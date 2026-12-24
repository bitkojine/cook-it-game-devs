import {spawnWalk,walk,look,ground} from './walking.js'
import {emotion,faces,facePixels} from './emotions.js'
import {makeWater} from './water.js'
import {checkPlan} from './construction.mjs'
import {cliffFaces,roadStripeLength} from './visual-geometry.mjs'
import {visible,anchor} from './surface.js'
import * as T from 'three'
import {terrain,keys,types,spacing,dirs} from './world.mjs'
const steel=0x284859,shade=0x213445,metal=0x87a9ad,white=0xfff6d8,gold=0xffbe35,orange=0xe95c24,cyan=0x47e9e3,blue=0x128194
const goods={wheat:gold,flour:white,bun:0xe89339,tomato:0xf43617,burger:0xff9a18}
export function makeView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,900)
 scene.background=new T.Color(0x319cbe)
 const povCamera=new T.PerspectiveCamera(67,1,.08,84)
 let walking=null
 const sun=new T.DirectionalLight(0xffe6bc,2.4)
 sun.position.set(-36,54,23);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:.1,far:180})
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.045;sun.shadow.bias=-.00032
 scene.add(sun,new T.HemisphereLight(0xfff6eb,0xb6c1ec,1.66))
 const shapes={grass:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),wall:new T.PlaneGeometry(1,1),b:new T.BoxGeometry(),c:new T.CylinderGeometry(1,1,1,12),o:new T.IcosahedronGeometry(1,0),h:new T.CylinderGeometry(1,1,1,6),ring:new T.RingGeometry(.94,1,6,1,Math.PI/6)}
 const lit=new T.MeshLambertMaterial()
 const glow=new T.MeshBasicMaterial({side:T.DoubleSide})
 const obj=new T.Object3D(),color=new T.Color()
 function layer(shadow){
  const pools=new Map()
  function put(g,tint,x,y,z,w,h,d,yaw=0,roll=0,pitch=0,bright=false){
   const key=g+bright
   if(!pools.has(key)||pools.get(key).count===pools.get(key).instanceMatrix.count){
    const prev=pools.get(key)
    const m=new T.InstancedMesh(shapes[g],bright?glow:lit,prev?prev.count*2:128)
    m.count=0;m.frustumCulled=false;m.receiveShadow=!bright;m.castShadow=shadow&&!bright
    if(prev){
     m.instanceMatrix.array.set(prev.instanceMatrix.array)
     m.setColorAt(0,color);m.instanceColor.array.set(prev.instanceColor.array)
     m.count=prev.count;scene.remove(prev);prev.dispose()
    }
    pools.set(key,m);scene.add(m)
   }
   const m=pools.get(key)
   obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix()
   m.setMatrixAt(m.count,obj.matrix);m.setColorAt(m.count++,color.setHex(tint))
  }
  return {put,reset(){for(const m of pools.values())m.count=0},end(){
   for(const m of pools.values()){
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
   }
  }}
 }
 const floor=layer(false),fixed=layer(true),live=layer(false)
 function rnd(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
 const water=makeWater(scene)
 const paint={farm:0xe8a02a,grill:gold,mill:0xd98622,oven:orange,port:blue,garage:0x528cc4,road:0xe4c077}
 function rebuild(s){
  const p=fixed.put
  const {columns,props}=walking?visible(walking.x,walking.z,56,56,1,0):visible(cx,cz,w/scale/2,extent,cos,sin)
  fixed.reset();floor.reset()
  water.update(columns,p)
  for(const column of columns){
   const {tint,x,z,y,water:wet}=column
   if(wet)continue
   floor.put('grass',tint,x,y,z,1,1,1)
   for(const face of cliffFaces(column)){
    const col=face.cap?(y>1?0xf69950:0x719f3c):[0xcb6231,0xe57940,0xb75532,0xc65827][Math.abs(x*7+z)%4]
    floor.put('wall',col,face.x,face.y,face.z,1,face.height,1,face.yaw)
   }
  }
  for(const {k,x,z,h,forest,water:wet} of props){
   if(wet)continue
   const rr=rnd(Math.round(x*13+z*541+170000))
   const t=s.structures[k]?.type
   const part=(g,col,a,y,b,...args)=>p(g,col,x+a,h+y,z+b,...args)
   const box=(...a)=>part('b',...a),disc=(...a)=>part('c',...a)
   if(!t){
    if(['-1,2','2,-3','-2,2','2,2','3,-1','0,3','3,1','-2,-1','-2,4'].includes(k)&&!s.plans.some(a=>a.k===k)){
     for(let i=0;i<3;i++){
      const a=1.36*(i%2)-1.4,b=i>1?-.7:.7
      box(0xc87829,a,.61,b,1.31,1.22,1.28)
      for(const d of [-.49,.49])box(0xffbf57,a+d,.62,b,.14,1.3,1.34)
      box(white,a,.81,b+.65,.46,.29,.04)
     }
     box(steel,1.7,1.5,1.53,.2,3,.2);box(gold,1.7,3.05,1.53,.57,.84,.57)
     box(white,1.7,3.07,1.53,.62,.48,.62);box(steel,1.7,3.59,1.53,.71,.24,.71)
    }
    if(forest&&!s.plans.some(a=>a.k===k)){
     for(let i=0;i<4;i++){
      const [a,b]=anchor(x,z,rr()*4-2,rr()*4-2,h),size=.58+rr()*.55
      box(0x88502e,a,1.1,b,.48,2.2,.48)
      for(let j=0;j<3;j++){
       const w=size*(2.15-.48*j)
       box([0x187852,0x309353,0x65b84f][j],a,size*(1.9+j*.88),b,w,1.24*size,w)
      }
     }
    }else{
     for(let i=0;i<4;i++){
      const [a,b]=anchor(x,z,rr()*4.6-2.3,rr()*4.6-2.3,h)
      box(rr()>.45?0x619940:0xb6da61,a,.085,b,.17,.22+rr()*.16,.16,rr(),rr()-.5)
      if(rr()<.34)box(rr()<.5?white:0xff9a32,a,.31,b,.19,.15,.19)
     }
     if(rr()<.18)for(let i=0;i<3;i++)box(0x83968a,rr()*2-1,.17,rr()*2-1,.5+rr(),rr()*.72,.5+rr(),rr())
    }
    continue
   }
   if(t==='road'){
    part('h',0xe8c480,0,.045,0,3.43,.09,3.43)
    for(let i=-2;i<=2;i++)box(0xd6ac6c,i,.102,0,.12,.03,roadStripeLength(i))
    continue
   }
   if(t==='farm'||t==='garden'){
    box(0x855234,0,.15,0,5,.3,4.9)
    for(let i=-2;i<=2;i++){
     box(0xb47642,i,.34,0,.85,.23,4.6)
     for(let j=-4;j<=4;j++){
      const a=i+rr()*.4-.2,b=j*.51,top=.89+rr()*.45
      if(t==='garden'){
       box(i%2?0x358e32:0x459729,a,.71,b,.87,.79,.64)
       part('o',rr()>.3?0xfa3d14:0xff7c14,a,top,b,.35,.34,.34)
       box(0x418132,a,top+.31,b,.2,.1,.18)
       continue
      }
      box(0xb4a532,a,top/2,b,.18,top,.18)
      box(i%2?0xf9bd29:0xffde55,a,top,b,.46,.61,.4)
     }
    }
    for(const a of [-2.5,2.5]){
     for(const b of [-2,0,2])box(white,a,.61,b,.18,1.22,.18)
     box(white,a,.82,0,.14,.15,4.6)
    }
    box(blue,2.34,1.62,1.88,.5,1.2,.55);box(cyan,2.34,2,2.17,.23,.21,.08)
    continue
   }
   box(steel,0,.21,0,4.86,.42,4.44)
   box(metal,0,.49,0,4.62,.21,4.26)
   for(const a of [-1.96,1.96])for(const b of [-1.76,1.76]){
    box(orange,a,.75,b,.49,.59,.56)
    box(ink,a,.98,b,.25,.13,.26)
   }
   if(t==='port'){
    disc(steel,0,.65,0,2.36,.3,2.36);disc(white,0,.83,0,1.94,.09,1.94)
    disc(blue,0,.9,0,1.69,.09,1.69)
    for(const a of [-2,2]){
     box(steel,a,2.37,-1.45,.32,4,.32)
     box(gold,a,4.5,-1.45,.52,.45,.54)
    }
    continue
   }
   if(t==='storage'){
    disc(white,0,2.58,0,1.98,3.98,1.98)
    for(const y of [.8,4.52])disc(steel,0,y,0,2.1,.35,2.1)
    disc(metal,0,4.92,0,1.74,.47,1.74);disc(steel,0,5.23,0,.81,.24,.81)
    for(let i=0;i<3;i++)for(const a of [-1,1])box(gold,a*.35,1.83+i*.67,1.98,.41,.81,.18,0,-.8*a)
    continue
   }
   const accent=paint[t]
   box(white,0,1.91,0,4,2.72,3.57)
   box(accent,0,2.88,0,4.19,.67,3.76)
   box(steel,0,3.33,0,4.32,.27,3.86)
   box(accent,0,3.58,0,4,.34,3.53)
   box(steel,0,1.51,1.82,2.05,1.88,.2)
   box(shade,0,1.35,1.97,1.64,1.59,.18)
   box(t==='oven'?0xff8a21:cyan,0,1.4,2.1,1.18,.68,.12)
   for(const sign of [-1,1]){
    box(accent,1.64*sign,1.65,1.85,.41,2.08,.38)
    box(steel,2*sign,1.85,0,.12,1.26,2.38)
    for(let i=-1;i<=1;i++)box(0x74d9db,2.09*sign,1.91,i*.73,.07,.87,.53)
   }
   if(t==='grill'){
    for(let i=-3;i<=3;i++){
     box(i%2?gold:white,i*.66,3,2.26,.66,.23,1.59,0,0,.32)
     box(i%2?gold:white,i*.66,2.59,2.98,.66,.45,.16)
    }
    for(const a of [-2,2])box(steel,a,1.42,2.78,.13,2.6,.13)
    box(0xb6743a,0,1.15,2.5,4.5,.19,.95)
    ;[0xde7921,0x68ad33,0x803416,0xf13913,0xffac20].forEach((col,i)=>disc(col,0,3.92+.31*i,0,1.56,.33,1.56))
    disc(gold,0,5.45,0,1.23,.37,1.23)
    for(let i=0;i<9;i++)box(white,Math.sin(i*7),5.66,Math.cos(i*7),.12,.07,.29,i)
   }else if(t==='mill'){
    disc(white,0,4.45,0,1.37,1.65,1.37)
    disc(accent,0,5.33,0,1.58,.42,1.58)
    disc(gold,0,5.67,0,.9,.42,.9)
    box(steel,0,4.84,1.28,.6,.58,2.36)
   }else if(t==='oven'){
    for(const a of [-1.21,.96]){
     box(steel,a,4.4,-.78,.76,1.58,.78)
     box(white,a,4.76,-.78,.83,.31,.85)
     box(orange,a,5.28,-.78,1,.42,1)
    }
    box(gold,0,3.98,.86,2.3,.46,1.14)
    for(let i=-1;i<=1;i++)box(white,i*.6,4.23,.86,.21,.08,.82,.22)
   }else for(let i=-1;i<=1;i++)box(steel,i*1.03,3.93,0,.74,.34,2.84)
  }
  for(const l of s.belts)for(let i=1;i<l.path.length;i++){
   const a=terrain[l.path[i-1]],b=terrain[l.path[i]],yaw=Math.atan2(a.z-b.z,b.x-a.x)
   for(let j=0;j<10;j++){
    if((i===1&&j<3)||(i===l.path.length-1&&j>6))continue
    const f=(j+.5)/10,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f,y=a.h+(b.h-a.h)*f
    p('b',j%2?steel:shade,x,y+.55,z,.63,.36,1.53,yaw)
    for(const sign of [-1,1])p('b',j%3?gold:white,x+sign*.78*Math.sin(yaw),y+.77,z+sign*.78*Math.cos(yaw),.63,.18,.16,yaw)
    if(j===5)p('b',steel,x,y+.23,z,.41,.48,1.32,yaw)
   }
  }
  floor.end();fixed.end();renderer.shadowMap.needsUpdate=true
 }
 const ink=shade
 let cx=0,cz=0,zoom=1,w,h,scale,cy,extent,dirty=true,last='',angle=.39
 const sin=Math.sin(angle),cos=Math.cos(angle),tilt=.62,up=Math.sqrt(1-tilt*tilt)
 function resize(){
  dirty=true;w=canvas.clientWidth;h=canvas.clientHeight;renderer.setSize(w,h,false)
  updateCam()
 }
 function updateCam(){
  cy=h*.46;scale=Math.min(w/43,h/60)*zoom
  extent=Math.max(26,h/scale/tilt*.54+8)
  camera.position.set(cx+sin*up*420,tilt*420,cz+cos*up*420)
  camera.lookAt(cx,0,cz)
  camera.left=-w/2/scale;camera.right=-camera.left;camera.top=cy/scale;camera.bottom=(cy-h)/scale
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  povCamera.aspect=w/Math.max(1,h);povCamera.updateProjectionMatrix()
 }
 resize()
 function pan(dx,dy,factor=1){
  if(walking)return
  cx=Math.max(-65,Math.min(80,cx-(dx*cos+dy*sin/tilt)/scale))
  cz=Math.max(-62,Math.min(62,cz-(-dx*sin+dy*cos/tilt)/scale))
  zoom=Math.max(.56,Math.min(2,zoom*factor));updateCam()
 }
 function screen(k,y=0){
  const v=terrain[k],x=v.x-cx,z=v.z-cz
  return [w/2+(x*cos-z*sin)*scale,cy+((z*cos+x*sin)*tilt-(v.h+y)*up)*scale]
 }
 function pick(x,y,s,ground=false){
  let k,d=Infinity
  for(const key of keys){
   const t=terrain[key]
   if(t.water)continue
   const [a,b]=screen(key)
   let r=Math.hypot(x-a,(y-b)/tilt)
   if(!ground&&s.structures[key]&&s.structures[key].type!=='road'){
    const top=screen(key,s.structures[key].type==='farm'?1:3.6)[1]
    r=Math.min(r,Math.hypot(x-a,(y-Math.max(top,Math.min(y,b)))/tilt))
   }
   if(r<d&&r<scale*3.48){d=r;k=key}
  }
  return k
 }
 function position(w,time){
  const j=w.job
  if(!j)return terrain[w.k]
  let i=j.times.findIndex(t=>t>time)
  if(i<1)return terrain[j.path[i===0?0:j.path.length-1]]
  const f=(time-j.times[i-1])/(j.times[i]-j.times[i-1]),a=terrain[j.path[i-1]],b=terrain[j.path[i]]
  return {x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f,h:a.h+(b.h-a.h)*f}
 }
 let oldX=0,oldZ=0,oldExtent=0,oldHalf=0
 function enter(s){
  walking=spawnWalk(cx,cz,s.structures);if(!walking)return false
  walking.yaw=angle;dirty=true;scene.fog=new T.Fog(0x319cbe,35,67);return true
 }
 function leave(){walking=null;dirty=true;scene.fog=null;updateCam()}
 function advance(keys,dt,s){if(walking)walk(walking,keys,dt,s.structures)}
 function aim(dx,dy){if(walking)look(walking,dx,dy)}
 function render(s,time,marks,building,waterTime=time){
  water.tick(waterTime)
  if(w!==canvas.clientWidth||h!==canvas.clientHeight)resize()
  const key=s.rev+'|'+s.plans.map(p=>p.k).join('/')
  const focusX=walking?.x??cx,focusZ=walking?.z??cz
  if(dirty||w/scale/2>oldHalf+4||last!==key||Math.hypot(focusX-oldX,focusZ-oldZ)>7||extent>oldExtent+4||extent<oldExtent-25){
   dirty=false;oldHalf=w/scale/2;last=key;oldX=focusX;oldZ=focusZ;oldExtent=extent;rebuild(s)
  }
  live.reset()
  const p=live.put,t=time%10000
  function mark(k,col,y=.16){
   const v=terrain[k]
   // Project each short edge segment onto the actual metre-height terrain.
   for(let i=0;i<6;i++){
    const a=Math.PI/6+i*Math.PI/3,b=a+Math.PI/3
    const ax=v.x+3.19*Math.cos(a),az=v.z+3.19*Math.sin(a),bx=v.x+3.19*Math.cos(b),bz=v.z+3.19*Math.sin(b)
    for(let n=0;n<8;n++){
     const f=(n+.5)/8,x=ax+(bx-ax)*f,z=az+(bz-az)*f
     p('b',col,x,ground(x,z)+y,z,3.19/8,.035,.16,Math.atan2(az-bz,bx-ax),0,0,true)
    }
   }
  }
  if(building)for(const k of keys){
   const v=terrain[k]
   if(!v.water&&Math.abs(v.x-cx)<extent&&Math.abs(v.z-cz)<extent&&!s.structures[k])p('ring',0xb1d872,v.x,v.h+.075,v.z,3.05,3.05,1,0,0,-Math.PI/2,true)
  }
  for(const [k,b] of Object.entries(s.structures)){
   const {x,h,z}=terrain[k]
   if(b.type==='oven'){
    p('b',0xffc549,x,h+1.4,z+2.19,1.14,.55+.13*Math.sin(6*t),.11,0,0,0,true)
   }
   if(b.type==='farm'){
    for(let i=0;i<4;i++)p('b',white,x+1.5-i*.93,h+1.65+.08*Math.sin(t*2+i),z-1.2,.25,.18,.23,t)
   }
   if(b.type==='mill'){
    for(let i=0;i<4;i++){
     const a=t*1.04+i*Math.PI/2
     p('b',white,x+Math.cos(a)*1.32,h+4.83+Math.sin(a)*1.32,z+2.42,2.32,.53,.21,0,a)
     p('b',orange,x+Math.cos(a)*2.22,h+4.83+Math.sin(a)*2.22,z+2.43,.45,.56,.27,0,a)
    }
    p('o',gold,x,h+4.83,z+2.65,.53,.53,.48)
   }
   if(b.type==='oven')for(let i=0;i<6;i++){
    const u=(t*.46+i/6)%1,r=.14+u*.36
    p('b',white,x+(i%2?.96:-1.21)+u*1.35,h+5.62+u*3,z-.78,r,r,r,t*.42)
   }
   if(b.type==='port'){
    const f=Math.max(0,Math.min(5,5-(s.due-time))),y=h+1.34+f*f*1.6
    p('c',orange,x,y,z,1,.61,1)
    p('c',white,x,y+1.52,z,1.18,2.72,1.18)
    p('c',orange,x,y+3.09,z,.92,.6,.92);p('c',orange,x,y+3.65,z,.59,.61,.59)
    p('b',shade,x,y+1.99,z+1.1,1.21,.83,.22)
    p('b',cyan,x,y+2,z+1.24,.96,.46,.11)
    for(const a of [-1,1])p('b',orange,x+a*1.21,y+.55,z,.5,1.54,.56,0,a*.26)
   }
   for(let i=0;i<Math.min(4,b.output);i++)p('b',goods[types[b.type].output],x-1.2+.8*i,h+.46,z+2.32,.67,.67,.67)
  }
  for(const l of s.belts)for(const it of l.items){
   const f=Math.min(l.path.length-1.001,Math.max(0,(time-it.start)/2)),i=Math.floor(f)
   const a=terrain[l.path[i]],b=terrain[l.path[i+1]],u=f-i
   p('o',goods[it.item],a.x+(b.x-a.x)*u,1.16+a.h+(b.h-a.h)*u,a.z+(b.z-a.z)*u,.59,.51,.59)
  }
  for(const plan of s.plans){
   const v=terrain[plan.k]
   mark(plan.k,plan.remove?0xff483a:0xfff189)
   if(!plan.remove)for(const a of [-2,2])for(const b of [-2,2])p('b',gold,v.x+a,v.h+.88,v.z+b,.18,1.76,.18)
  }
  const blocked=building&&marks.length&&!!checkPlan(s,{action:building==='remove'?'remove':'build',type:building,cells:marks}).error
  for(const k of marks){
   mark(k,blocked||building==='remove'?0xff6134:0xafffa1,.24)
   if(blocked||!building||['remove','belt','road'].includes(building))continue
   const v=terrain[k],height=['farm','garden'].includes(building)?1.5:3.8
   const edge=(x,y,z,a,b,c)=>p('b',0xbaffb5,v.x+x,v.h+y,v.z+z,a,b,c,0,0,0,true)
   for(const a of [-2,2]){
    for(const b of [-2,2])edge(a,height/2,b,.11,height,.11)
    for(const y of [.24,height]){edge(a,y,0,.12,.12,3.88);edge(0,y,a,3.88,.12,.12)}
   }
   edge(0,1,2.04,1.8,1.4,.11)
  }
  for(const w of s.workers){
   const j=w.job,pos=position(w,time),moving=j&&time<j.arrive
   const work=!moving&&(j?.kind==='build'||j?.kind==='remove')
   const phase=t*12+w.id,accent=[gold,orange,0x46d5d9][w.id%3]
   const dx=Math.cos(w.id*2.4),dz=Math.sin(w.id*2.4)
   const offset=2.33
   const x=pos.x+dx*offset,z=pos.z+offset*.86+dz*.4,base=ground(x,z),y=base+Math.abs(Math.sin(phase))*(moving?.07:.012)
   const box=(col,a,b,c,...size)=>p('b',col,x+a,y+b,z+c,...size)
   p('c',0x4c7538,x,base+.065,z,.85,.08,.66)
   box(white,0,.98,0,1.13,1.1,.94)
   box(white,0,1.67,0,1.48,.98,1.18)
   box(shade,0,1.66,.58,1.31,.72,.21)
   const expression=emotion(w,s,time),face=faces[expression]
   for(const pixel of facePixels(expression,(t+w.id)%4<.14)){
    p('b',face.color,x+pixel.x,y+1.66+pixel.y,z+.706,.11,.11,.035,0,0,0,true)
   }
   for(const a of [-1,1]){
    box(steel,a*.34,.27,moving?a*.24*Math.cos(phase):.06,.47,.47,.68)
    box(accent,a*.74,1+(work?.35*Math.sin(phase):0),.28,.35,.72,.39,0,a*.2)
   }
   box(shade,.32,2.31,-.2,.09,.43,.09)
   box(gold,.32,2.55,-.2,.23,.22,.23)
   if(j?.kind==='haul'||j?.kind==='build'){
    box(j.item?goods[j.item]:metal,0,1.1,1,.98,.79,.78)
    box(white,0,1.11,1,.17,.85,.84)
   }
   if(work)for(let i=0;i<4;i++)box(gold,Math.sin(i*15+t)*1.25,1+(t*3+i*.3)%1.3,.77,.13,.15,.12)
  }
  live.end();
  if(walking){
   povCamera.position.set(walking.x,walking.y,walking.z)
   povCamera.rotation.set(walking.pitch,walking.yaw,0,'YXZ')
   povCamera.updateMatrixWorld()
  }
  renderer.render(scene,walking?povCamera:camera)
 }
 return {pan,pick,render,screen,enter,leave,advance,aim,home(k="0,0"){cx=terrain[k].x;cz=terrain[k].z;zoom=1;updateCam()}}
}
