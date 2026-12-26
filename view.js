import {staticGeometry} from './static-geometry.mjs'
import {flightCamera,descentCamera,DESCENT_MS} from './flight-camera.js'
import {spawnWalk,walk,look,ground} from './walking.js'
import {emotion,faces,facePixels} from './emotions.js'
import {makeWater} from './water.js'
import {checkPlan} from './construction.mjs'
import {cliffFaces} from './visual-geometry.mjs'
import {completedBuilds,routeSegments,planStatus} from './build-feedback.mjs'
import {buildingModel} from './building-model.mjs'
import {visible,sample,top} from './surface.js'
import {makePlanetOverview} from './planet-overview.js'
import {chartGesture,LOCAL_MIN,minMetresPerPixel,localPlanetCamera,planetCamera,planetScreen,planetGesture,localReturn,maxMetresPerPixel,scaleLabel} from './planet-camera.js'
import {position as marsPosition} from './mars/planet.mjs'
import {coordinates,elevation,MOLA_GRID_METRES} from './mars/mola.mjs'
import {landmarks} from './mars/landmarks.mjs'
import {MAP_TILT,MAP_HOME_ANGLE,wrapAngle,mapScale,mapScreen,mapGround,mapGesture} from './map-camera.js'
import {scenery,reservedScenery,seeded} from './scenery.mjs'
import * as T from 'three'
import {terrain,keys,types,spacing,dirs,origin} from './world.mjs'
const steel=0x284859,shade=0x213445,metal=0x87a9ad,white=0xfff6d8,gold=0xffbe35,orange=0xe95c24,cyan=0x47e9e3,blue=0x128194
const goods={wheat:gold,flour:white,bun:0xe89339,tomato:0xf43617,burger:0xff9a18}
export function makeView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 renderer.setPixelRatio(devicePixelRatio)
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFShadowMap
 renderer.shadowMap.autoUpdate=false
 // Keep at most one full-resolution frame in flight. Checking a WebGL 2
 // fence with zero timeout leaves the event loop available for input.
 const gl=renderer.getContext()
 let pending=null
 function canDraw(){
  if(!pending)return true
  if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return false
  gl.deleteSync(pending);pending=null
  return true
 }
 function submitted(){pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)}
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,900)
 scene.background=new T.Color(0x319cbe)
 const povCamera=new T.PerspectiveCamera(67,1,.08,84)
 let walking=null,planet=null,menuMode=false,descent=null
 const overview=makePlanetOverview(renderer)
 const sun=new T.DirectionalLight(0xffe6bc,2.4)
 sun.position.set(-36,54,23);sun.castShadow=true
 Object.assign(sun.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:.1,far:180})
 sun.shadow.mapSize.set(1536,1536);sun.shadow.normalBias=.045;sun.shadow.bias=-.00032
 scene.add(sun,new T.HemisphereLight(0xfff6eb,0xb6c1ec,1.66))
 const shapes={grass:new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),wall:new T.PlaneGeometry(1,1),b:new T.BoxGeometry(),c:new T.CylinderGeometry(1,1,1,12),o:new T.IcosahedronGeometry(1,0),h:new T.CylinderGeometry(1,1,1,6),ring:new T.RingGeometry(.94,1,6,1,Math.PI/6)}
 const lit=new T.MeshLambertMaterial()
 const glow=new T.MeshBasicMaterial({side:T.DoubleSide})
 const obj=new T.Object3D(),color=new T.Color()
 const staticLit=new T.MeshLambertMaterial({vertexColors:true})
 function layer(shadow,batch=false){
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
    if(batch&&!bright&&['grass','wall','b'].includes(g)){
     m.batch=prev?.batch||new T.Mesh(new T.BufferGeometry(),staticLit)
     m.batch.castShadow=m.castShadow;m.batch.receiveShadow=true
     if(!prev)scene.add(m.batch)
    }else scene.add(m)
    pools.set(key,m)
   }
   const m=pools.get(key)
   obj.position.set(x,y,z);obj.rotation.set(pitch,yaw,roll,'YXZ');obj.scale.set(w,h,d);obj.updateMatrix()
   m.setMatrixAt(m.count,obj.matrix);m.setColorAt(m.count++,color.setHex(tint))
  }
  return {put,reset(){for(const m of pools.values())m.count=0},end(){
   for(const m of pools.values()){
    if(m.batch){
     m.batch.geometry.dispose()
     m.batch.geometry=staticGeometry(m)
     m.batch.visible=m.count>0
     continue
    }
    m.instanceMatrix.needsUpdate=true
    if(m.instanceColor)m.instanceColor.needsUpdate=true
   }
  }}
 }
 const floor=layer(false,true),fixed=layer(true,true),live=layer(false)
 const previewColor=new T.Color(),previewTint=new T.Color(0x71e8c1)
 const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)")
 let previousWorld,finished=[]
 const water=makeWater(scene)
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
   const rr=seeded(Math.round(x*13+z*541+170000))
   const t=s.structures[k]?.type
   const part=(g,col,a,y,b,...args)=>p(g,col,x+a,h+y,z+b,...args)
   if(!t){
    if(!reservedScenery(k,s.structures,s.plans,s.belts))for(const part of scenery({k,x,z,h,forest,water:wet})){
     p('b',part.tint,part.x,part.y,part.z,part.w,part.h,part.d,part.yaw,part.roll)
    }
    continue
   }
   buildingModel(t,part,rr)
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
 let cx=0,cz=0,zoom=1,w,h,scale,cy,extent,dirty=true,last='',angle=MAP_HOME_ANGLE
 let drawnPlanet=null,drawnMpp=0,drawnRevision=-1
 let sin=Math.sin(angle),cos=Math.cos(angle)
 const tilt=MAP_TILT,up=Math.sqrt(1-tilt*tilt)
 function resize(){
  dirty=true;drawnPlanet=null;w=canvas.clientWidth;h=canvas.clientHeight;renderer.setPixelRatio(devicePixelRatio);renderer.setSize(w,h,false)
  updateCam()
 }
 function updateCam(){
  cy=h*.46;scale=mapScale(w,h,zoom);sin=Math.sin(angle);cos=Math.cos(angle)
  extent=Math.max(26,h/scale/tilt*.54+8)
  camera.position.set(cx+sin*up*420,tilt*420,cz+cos*up*420)
  camera.lookAt(cx,0,cz)
  camera.left=-w/2/scale;camera.right=-camera.left;camera.top=cy/scale;camera.bottom=(cy-h)/scale
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  povCamera.aspect=w/Math.max(1,h);povCamera.updateProjectionMatrix()
 }
 resize()
 let flight=null,wheelMotion=null
 function stopMotion(){flight=null;wheelMotion=null}
 function fly(end,landing=false){
  stopMotion()
  if(reducedMotion.matches){planet=landing?null:end;return}
  if(!planet)planet={...localPlanetCamera(origin,cx,cz,angle,w,h),mpp:1/scale}
  flight={start:planet,end,landing,ascending:!landing&&end.mpp===maxMetresPerPixel(w,h),ms:performance.now()}
 }
 function showPlanet(){
  if(walking)return
  const end=localPlanetCamera(origin,cx,cz,0,w,h)
  end.mpp=maxMetresPerPixel(w,h)
  if(menuMode)planet=end
  else fly(end)
 }
 function menuPlanet(){stopMotion();menuMode=true;descent=null;showPlanet()}
 function home(k='0,0'){
  stopMotion();menuMode=false;descent=null
  cx=terrain[k].x;cz=terrain[k].z;angle=MAP_HOME_ANGLE;zoom=1;dirty=true;updateCam()
  if(planet)fly({...localPlanetCamera(origin,cx,cz,angle,w,h),mpp:1/scale},true)
 }
 function advanceCamera(ms){
  if(flight){
   const {start,end,landing}=flight,t=(ms-flight.ms)/DESCENT_MS
   planet=flightCamera(start,end,w,h,t)
   if(t>=1){flight=null;if(landing)planet=null}
  }
  if(wheelMotion){
   const {x,y,remaining,last}=wheelMotion
   const rest=remaining*Math.exp(-Math.max(0,ms-last)/48)
   const next=Math.abs(rest)<.002||ms-wheelMotion.start>=180?0:rest
   applyGesture(0,0,Math.exp(remaining-next),0,x,y)
   wheelMotion=next?{...wheelMotion,remaining:next,last:ms}:null
  }
 }
 function wheel(delta,x,y,rotate){
  if(menuMode||walking||descent)return
  flight=null
  if(rotate||reducedMotion.matches){
   gesture(0,0,rotate?1:Math.exp(-delta*.001),rotate?delta*.003:0,x,y)
   return
  }
  const now=performance.now()
  const pending=wheelMotion?.remaining||0
  wheelMotion={x,y,start:now,last:wheelMotion?.last??now,remaining:Math.max(-12,Math.min(12,pending-delta*.001))}
 }
 function beginDescent(ms,reduced,s){
  if(!planet)showPlanet()
  menuMode=false
  // Reuse the district meshes on Resume. render() checks camera coverage,
  // revision, plans and resize before reusing them.
  cx=0;cz=0;angle=MAP_HOME_ANGLE;zoom=1;updateCam()
  prepareDistrict(s)
  if(reduced){planet=null;return}
  descent={ms,start:planet}
 }
 function advanceDescent(ms){
  if(!descent)return false
  const t=ms-descent.ms
  // Finish the whole camera move on the globe. Rendering a second,
  // wider district for the last fraction of a second also rebuilt its
  // shadow map and forced a GPU drain before the playable view.
  if(t<DESCENT_MS){
   planet=descentCamera(descent.start,origin,w,h,t,1/mapScale(w,h,1))
   return true
  }
  planet=null;descent=null
  return false
 }
 function focusLandmark(i){
  if(walking||menuMode||descent||!landmarks[i])return
  const l=landmarks[i]
  const end=planetCamera(marsPosition(l.lat,l.lon),0,l.km*1000/Math.min(w,h))
  overview.update(end,w,h)
  fly(end)
 }
 function planetDetails(){
  if(!planet)return null
  const {lat,lon}=coordinates(planet.up)
  return {lat,lon,height:Math.round(overview.elevation(lat,lon)),resolution:Math.round(MOLA_GRID_METRES*4/overview.ppd()),terrainStatus:overview.status(),
   labels:landmarks.map((l,i)=>({i,name:l.name,xy:planetScreen(planet,w,h,marsPosition(l.lat,l.lon)),km:l.km})).filter(l=>l.xy&&l.xy[0]>=45&&l.xy[0]<=w-45&&l.xy[1]>=h*.15&&l.xy[1]<=h*.78&&l.km*1000/planet.mpp>8)}
 }
 function planetMove(dx,dy,factor,turn,x,y){
  const extra=factor*minMetresPerPixel(w,h)/planet.mpp
  const input={dx,dy,factor,turn,x,y}
  planet=(!menuMode&&chartGesture(planet,origin,w,h,input))||planetGesture(planet,w,h,input)
  if(factor<=1||menuMode||descent)return
  const local=localReturn(planet,origin,w,h)
  if(!local)return
  ;({cx,cz,angle,zoom}=local);planet=null;dirty=true;updateCam()
  if(extra>1)applyGesture(0,0,extra,0,x,y)
 }
 function pan(dx,dy){gesture(dx,dy,1,0,w/2,h*.46)}
 function gesture(...args){stopMotion();applyGesture(...args)}
 function applyGesture(dx,dy,factor,turn,x,y){
  if(descent)return
  if(menuMode)factor=1
  if(walking)return
  if(planet){planetMove(dx,dy,factor,turn,x,y);return}
  const rest=zoom*factor/LOCAL_MIN
  if(zoom===LOCAL_MIN&&rest<1){
   planet=localPlanetCamera(origin,cx,cz,angle,w,h)
   planetMove(dx,dy,rest,turn,x,y);return
  }
  // Anchor the local terrain surface under the midpoint. The fixed number
  // of samples avoids a costly scene raycast while rotating.
  let height=0
  for(let i=0;i<4;i++){const [gx,gz]=mapGround(cx,cz,angle,scale,w,h,x-dx,y-dy,height);height=top(sample(gx,gz))}
  const next=mapGesture({cx,cz,angle,zoom,w,h},{dx,dy,factor,turn,x,y,height})
  ;({cx,cz,angle,zoom}=next);updateCam()
  // The local projection already consumed translation and twist.
  if(rest<1){
   planet=localPlanetCamera(origin,cx,cz,angle,w,h)
   planetMove(0,0,rest,0,x,y)
  }
 }
 function screen(k,y=0){
  const v=terrain[k]
  return mapScreen(cx,cz,angle,scale,w,h,v.x,v.z,v.h+y)
 }
 function pick(x,y,s,ground=false){
  if(planet)return null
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
 let oldX=0,oldZ=0,oldExtent=0,oldHalf=0,oldAngle=MAP_HOME_ANGLE
 function enter(s){
  if(planet)return false
  stopMotion()
  walking=spawnWalk(cx,cz,s.structures,s.plans,s.belts);if(!walking)return false
  walking.yaw=angle;dirty=true;scene.fog=new T.Fog(0x319cbe,35,67);return true
 }
 function leave(){walking=null;dirty=true;scene.fog=null;updateCam()}
 function advance(keys,dt,s){if(walking)walk(walking,keys,dt,s.structures,s.plans,s.belts)}
 function aim(dx,dy){if(walking)look(walking,dx,dy)}
 function prepareDistrict(s){
  const key=s.rev+'|'+s.plans.map(p=>p.k).join('/')
  const focusX=walking?.x??cx,focusZ=walking?.z??cz
  if(dirty||Math.abs(wrapAngle(angle-oldAngle))>.065||w/scale/2>oldHalf+4||last!==key||Math.hypot(focusX-oldX,focusZ-oldZ)>7||extent>oldExtent+4||extent<oldExtent-25){
   dirty=false;oldAngle=angle;oldHalf=w/scale/2;last=key;oldX=focusX;oldZ=focusZ;oldExtent=extent;rebuild(s)
  }
 }
 function render(s,time,marks,building,waterTime=time){
  if(previousWorld!==s){
   if(!planet&&!reducedMotion.matches)for(const plan of completedBuilds(previousWorld,s))finished.push({plan,at:waterTime})
   previousWorld=s
  }
  finished=planet||reducedMotion.matches?[]:finished.filter(f=>waterTime-f.at<.85).slice(-24)

  if(w!==canvas.clientWidth||h!==canvas.clientHeight||renderer.getPixelRatio()!==devicePixelRatio){resize();if(planet)planet.mpp=Math.min(planet.mpp,maxMetresPerPixel(w,h))}
  if(planet){
   // Globe is static between gestures. Never downsample while moving; just
   // avoid redundant GPU work when the camera is unchanged.
   if(!descent&&!flight&&(planet!==drawnPlanet||planet.mpp!==drawnMpp))overview.update(planet,w,h)
   if(planet!==drawnPlanet||planet.mpp!==drawnMpp||drawnRevision!==overview.revision()){overview.render(planet,w,h);submitted();drawnPlanet=planet;drawnMpp=planet.mpp;drawnRevision=overview.revision()}
   return
  }
  if(drawnPlanet)overview.suspend();drawnPlanet=null;water.tick(waterTime)
  prepareDistrict(s)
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
  function routePreview(cells,col,belt){
   for(const {a,b,yaw,dx,dz} of routeSegments(cells,terrain)){
    for(let i=1;i<=5;i++){
     const f=i/6,x=a.x+dx*f,z=a.z+dz*f,y=ground(x,z)+.19
     p('b',col,x,y,z,.72,.07,belt?.64:.29,yaw,0,0,true)
     if(belt&&i===3)for(const sign of [-1,1]){
      const angle=yaw+sign*.62
      p('b',col,x-dx*.041+sign*dz*.07,y+.045,z-dz*.041-sign*dx*.07,1.05,.08,.19,angle,0,0,true)
     }
    }
   }
  }
  function modelPreview(k,type){
   const v=terrain[k],rr=seeded(Math.round(v.x*13+v.z*541+170000))
   buildingModel(type,(g,col,a,y,b,...args)=>p(g,previewColor.setHex(col).lerp(previewTint,.58).getHex(),v.x+a,v.h+y+.045,v.z+b,...args),rr)
  }
  for(const plan of s.plans){
   const v=terrain[plan.k]
   const goldMark=plan.bot==null?0xe7bd65:0xffe6a1
   mark(plan.k,plan.remove?0xff483a:goldMark)
   if(plan.path)routePreview(plan.path,goldMark,true)
   else if(!plan.remove){
    const job=planStatus(s,plan,time)
    if(plan.type!=='road'){
     // A dedicated material staging pad and visible scaffold make queued
     // construction distinguishable from ordinary land, even before a bot arrives.
     p('b',steel,v.x,v.h+.15,v.z,3.8,.22,3.8)
     p('b',metal,v.x,v.h+.32,v.z,3.5,.12,3.5)
     for(const a of [-1,1])for(const b of [-1,1]){
      p('b',gold,v.x+a*1.78,v.h+1,v.z+b*1.78,.19,1.76,.19)
      p('b',steel,v.x+a*1.15,v.h+.55,v.z+b*1.15,.82,.42,.82)
     }
     for(let i=0;i<5;i++)p('b',i<Math.floor(job.progress*5)?0x72d48c:0x354e53,v.x-1.6+i*.8,v.h+2.35,v.z+1.85,.68,.22,.21,0,0,0,true)
    }else p('b',goldMark,v.x,v.h+.16,v.z,1.8,.15,1.8)
   }
  }
  const blocked=building&&marks.length&&!!checkPlan(s,{action:building==='remove'?'remove':'build',type:building,cells:marks}).error
  const markColor=blocked||building==='remove'?0xff6134:0xafffa1
  for(const k of marks){
   mark(k,markColor,.24)
   if(blocked||!building||['remove','belt','road'].includes(building))continue
   modelPreview(k,building)
  }
  if(building==='belt'||building==='road')routePreview(marks,markColor,building==='belt')
  for(const {plan,at} of finished){
   const age=(waterTime-at)/.85
   if(age<0)continue
   const cells=plan.path?[plan.path.at(-1)]:[plan.k]
   for(const k of cells){
    const v=terrain[k]
    for(let i=0;i<6;i++){
     const theta=i*Math.PI/3,r=2.6+age*.9,x=v.x+Math.cos(theta)*r,z=v.z+Math.sin(theta)*r
     const size=.25*(1-age)
     p('b',0xffe398,x,ground(x,z)+.45+Math.sin(age*Math.PI)*1.25,z,size,size,size,theta,0,0,true)
    }
   }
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
  renderer.render(scene,walking?povCamera:camera);submitted()
 }
 return {pan,gesture,pick,canDraw,render,screen,enter,leave,advance,aim,menuPlanet,beginDescent,advanceDescent,showPlanet,focusLandmark,planetDetails,isPlanet:()=>!!planet,planetScale:()=>planet?scaleLabel(planet.mpp):null,home,wheel,advanceCamera,ascending:()=>flight?.ascending}
}
