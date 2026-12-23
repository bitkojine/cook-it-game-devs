import * as T from 'three'
import {tiles,hub,period,power,destination,recipe} from './rules.js'
const ink=0x20394b,white=0xfff8de,gold=0xffb526,red=0xe85a39,blue=0x297aae,sea=0x008f9d
const colors={dust:0xe67834,soap:0x23daf1,plate:0xffe6a3,clean:0x90f764,wash:0x3e91ce,power:gold,hub:red,press:0x735ec2,part:0xb786fa,water:0x3886ff,mix:0x42b596,gel:0x27da86,veg:0x8db942,cook:0xe75d30,meal:0xff9a32,serve:0xd94371,order:0xf85ea3}
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
 const tilt=.79
 camera.position.set(0,40*tilt,40*Math.sqrt(1-tilt*tilt));camera.lookAt(0,0,0)
 scene.background=new T.Color(0x246687)
 const sun=new T.DirectionalLight(0xffedc4,2.1)
 sun.position.set(-5,10,5);scene.add(sun,new T.HemisphereLight(0xfffdf1,0x88afdd,1.66))
 const shapes={box:new T.BoxGeometry(),hex:new T.CylinderGeometry(1,1,1,6),disc:new T.CylinderGeometry(1,1,1,16),cone:new T.ConeGeometry(1,1,8),orb:new T.IcosahedronGeometry(1,1)}
 const mat=new T.MeshStandardMaterial({roughness:.65,flatShading:true}),temp=new T.Object3D(),color=new T.Color()
 function layer(){
  const pools={}
  function put(shape,col,x,y,z,w,h,d,angle=0,roll=0,pitch=0){
   if(!pools[shape]){
    const mesh=new T.InstancedMesh(shapes[shape],mat,4096)
    mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);pools[shape]=mesh
   }
   const mesh=pools[shape]
   temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(pitch,angle,roll,'YXZ');temp.updateMatrix()
   mesh.setMatrixAt(mesh.count,temp.matrix);mesh.setColorAt(mesh.count++,color.setHex(col))
  }
  return {put,reset(){for(const m of Object.values(pools))m.count=0},finish(){for(const m of Object.values(pools)){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true}}}
 }
 const land=layer(),factory=layer(),live=layer()
 const base=land.put
 for(let j=0;j<520;j++)base('box',0x3986a4,Math.sin(j*73)*27,-1.23,Math.sin(j*j*13)*27,.3+j%5*.23,.04,.055)
 for(const [k,{x,z,seed,kind,tree}] of Object.entries(tiles)){
  const shade=[0xd4e1d5,0xc0dbd9,0xc7dede,0xd4e7de][seed%4]
  base('hex',0x648999,x,-.69,z,1,1.21,1)
  base('hex',kind?{dust:0xf2bc82,soap:0x79dadc,plate:0xf4dd9e,veg:0xacd766,water:0x6ab8ee}[kind]:shade,x,-.105,z,.974,.21,.974)
  if(tree){
   base('disc',0x8eafa5,x+.12,.02,z-.12,.75,.03,.62)
   for(const a of [-.31,.27]){
    const h=1+((seed+a*3)%3)*.2
    base('disc',0x885742,x+a,.32,z+a,.12,.65,.12)
    base('cone',0x1e7568,x+a,h*.63,z+a,.52,h,.52)
    base('cone',0x53ac7d,x+a,h,z+a,.43,h,.43)
   }
  }else if(!kind&&seed%3===0)base('hex',0xadcfc9,x+.43,.008,z+.19,.08,.015,.08)
 }
 land.finish()
 function rebuild(s){
  factory.reset()
  for(const [k,{kind,x,z}] of Object.entries(tiles)){
   const type=s.machines[k]
   const part=(geom,col,a,y,b,...args)=>factory.put(geom,col,x+a,y,z+b,...args)
   const box=(...args)=>part('box',...args),disc=(...args)=>part('disc',...args)
   if(type){
    part('hex',0x839e9d,.11,.015,-.09,.86,.025,.86)
    disc(ink,0,.135,0,.77,.24,.77)
    box(colors[type],0,.55,0,1.17,.77,1.09)
    box(ink,0,.47,.56,.81,.41,.035)
    box(gold,0,.52,.59,.56,.09,.04)
    if(type==='hub'){
     box(white,0,1,0,1.45,.16,1.32)
     for(const a of [-1,1])box(red,a*.39,1.32,0,.96,.16,1.52,0,-a*.59)
     box(ink,.43,1.42,-.34,.22,.85,.25)
     box(white,.43,1.89,-.34,.32,.11,.33)
    }else if(type==='power'){
     for(const a of [-.32,.32]){
      disc(ink,a,1.18,0,.23,.79,.23)
      for(let j=0;j<3;j++)disc(gold,a,1+j*.2,0,.28,.1,.28)
     }
    }else if(type==='press'){
     for(const a of [-.43,.43])box(ink,a,1.22,0,.13,.67,.31)
     box(gold,0,1.61,0,1.26,.19,.52)
    }else if(type==='mix'||type==='cook'){
     disc(ink,0,1.06,0,.58,.36,.58)
     disc(type==='mix'?0x43f2be:0xff8922,0,1.26,0,.48,.06,.48)
     for(const a of [-.61,.61])box(white,a,1.15,0,.26,.11,.14)
    }else if(type==='serve'){
     disc(white,0,1,0,.64,.14,.64)
     part('orb',gold,0,1.06,0,.48,.33,.48)
    }else if(type==='water'){
     disc(white,0,1.14,0,.26,.59,.26)
     box(blue,0,1.5,0,.89,.14,.21)
    }else if(type==='wash'){
     disc(white,0,1,0,.52,.21,.52);disc(blue,0,1.12,0,.43,.045,.43)
    }else{
     disc(ink,0,.98,0,.53,.14,.53)
     disc(white,0,1.09,0,.37,.11,.37)
    }
   }else if(kind&&!s.links[k]){
    if(kind==='water'){disc(white,0,.09,0,.73,.16,.73);disc(blue,0,.18,0,.6,.04,.6)}
    if(kind==='veg')for(let j=-1;j<2;j++){
     part('orb',0x66ad31,j*.36,.3,j*.21,.34,.32,.34)
     part('cone',0x21833f,j*.36,.65,j*.21,.2,.4,.21)
    }
    if(kind==='dust')for(let j=0;j<7;j++){
     const a=Math.sin(j*5)*.51,b=Math.cos(j*3)*.36
     box(j%2?0xa44e25:0xe47b33,a,.15+j*.027,b,.38,.28,.36,j*.7)
     box(0xffbe66,a,.31+j*.027,b,.24,.04,.23,j*.7)
    }
    if(kind==='soap')for(let j=0;j<7;j++)part('orb',j%2?0x11afce:0x75edff,Math.sin(j*4)*.38,.19+j*.055,Math.cos(j*4)*.38,.32,.32,.32)
    if(kind==='plate')for(let j=0;j<4;j++){
     disc(j%2?white:0xd9aa59,0,.09+j*.16,0,.61,.16,.61)
     disc(0xd58a35,0,.18+j*.16,0,.37,.03,.37)
    }
   }
  }
  for(const [k,ends] of Object.entries(s.links))for(const end of ends){
   const {x,z}=tiles[k],dx=tiles[end].x-x,dz=tiles[end].z-z,a=-Math.atan2(dz,dx)
   factory.put('box',ink,x+dx/2,.12,z+dz/2,1.79,.16,.64,a)
   for(const sign of [-1,1])factory.put('box',0x79969f,x+dx/2-dz*sign*.165,.2,z+dz/2+dx*sign*.165,1.74,.07,.07,a)
  }
  factory.finish()
 }
 let w,h,scale,cx=0,cz=0,zoom=1,cy,last='',px=0,pz=0
 function resize(){
  w=innerWidth;h=innerHeight;if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false)
  scale=Math.min(w/12.3,h/10.8,62)*zoom;cy=h*.47
  camera.left=cx-w/(2*scale);camera.right=cx+w/(2*scale)
  camera.top=cy/scale-cz*tilt;camera.bottom=camera.top-h/scale;camera.updateProjectionMatrix()
 }
 resize()
 function pan(dx,dy,factor=1){
  zoom=Math.max(.42,Math.min(2.4,zoom*factor))
  cx=Math.max(-12,Math.min(12,cx-dx/scale));cz=Math.max(-11,Math.min(11,cz-dy/scale/tilt));resize()
 }
 function pick(x,y){
  let best=1.05,id
  for(const [k,v] of Object.entries(tiles)){
   const d=Math.hypot((x-w/2)/scale+cx-v.x,(y-cy)/scale/tilt+cz-v.z+.12)
   if(d<best){best=d;id=k}
  }
  return id
 }
 function draw(s,now,path,target,focus){
  if(w!==innerWidth||h!==innerHeight)resize()
  const key=JSON.stringify([s.links,s.machines])
  if(key!==last){last=key;rebuild(s)}
  live.reset()
  const p=live.put,t=now/1000,phase=Math.min(1,Math.max(0,(now-s.time)/period))
  const [load,cap]=power(s),running=load<=cap
  for(const [k,list] of Object.entries(s.links))for(const j of list){
   const {x,z}=tiles[k],dx=tiles[j].x-x,dz=tiles[j].z-z,a=-Math.atan2(dz,dx)
   for(let i=0;i<2;i++){
    const u=(i+(running?(phase*2)%1:.5))*.5
    for(const sign of [-1,1])p('box',gold,x+dx*u-dz*sign*.045,.24,z+dz*u+dx*sign*.045,.22,.05,.077,a+sign*.61)
   }
  }
  for(const [k,type] of Object.entries(s.machines)){
   const {x,z}=tiles[k]
   if(type==='hub'){
    for(let i=0;i<3;i++){const f=(t*.67+i/3)%1;p('orb',white,x+.42+f*.42,2+f*1.1,z-.34,.17*f+.07,.16,.16)}
   }else{
    const r=recipe(s,k),working=running&&(!r||(!s.cargo[k]&&r.needs.every(i=>s.bins[k]?.[i])))
    p('box',!running?red:working?0x99ff71:gold,x,type==='press'?1.25+.17*Math.sin(working?t*6:0):1.36,z,.69,.1,.15,working&&type!=='press'?t*3:0)
   }
  }
  for(const [k,item] of Object.entries(s.cargo)){
   const {x,z}=tiles[k],end=tiles[destination(s,k)]
   const f=end&&running?phase:0
   p(['dust','part','order'].includes(item)?'box':['soap','veg','water'].includes(item)?'orb':'disc',colors[item],x+((end?.x??x)-x)*f,s.machines[k]?1.7-f*1.25:.44,z+((end?.z??z)-z)*f,.31,item==='soap'?.3:.23,.31)
  }
  for(const k of path){const {x,z}=tiles[k];p('hex',gold,x,.055,z,.82,.08,.82)}
  if(focus&&tiles[focus]){
   const {x,z}=tiles[focus]
   p('cone',gold,x,(s.machines[focus]?2.52:1.55)+Math.sin(t*5)*.14,z,.27,.54,.27,0,Math.PI)
  }
  const goal=tiles[target]||tiles[hub]
  px+=(goal.x+.57-px)*.14;pz+=(goal.z+.57-pz)*.14
  p('disc',ink,px,.19,pz,.29,.35,.29)
  p('orb',gold,px,.56,pz,.35,.34,.35)
  p('box',ink,px,.58,pz+.27,.48,.17,.13)
  p('box',white,px,.89,pz,.11,.28,.11)
  live.finish();renderer.render(scene,camera)
 }
 return {draw,pan,pick,home(){cx=cz=0;zoom=1;resize()}}
}
