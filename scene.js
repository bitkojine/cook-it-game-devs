import * as T from 'three'

// Orthographic projection keeps picking aligned with the axial grid.
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,100)
 const tilt=.79, depth=1/tilt
 camera.position.set(0,30*tilt,30*Math.sqrt(1-tilt*tilt))
 camera.lookAt(0,0,0)
 const sun=new T.DirectionalLight(0xffefd7,2.1)
 sun.position.set(-5,9,4)
 scene.add(sun,new T.HemisphereLight(0xe4f6ff,0x6795df,1.85))
 const shapes={
  box:new T.BoxGeometry(),hex:new T.CylinderGeometry(1,1,1,6),
  cone:new T.ConeGeometry(1,1,7),gem:new T.OctahedronGeometry(),
  disk:new T.CylinderGeometry(1,1,1,16),flake:new T.IcosahedronGeometry(1)
 }
 const matte=new T.MeshStandardMaterial({roughness:.82,flatShading:true})
 const bright=new T.MeshBasicMaterial()
 const transform=new T.Object3D(),color=new T.Color()
 function batch(){
  const pools=new Map()
  function place(shape,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0,glow=false){
   const key=shape+glow
   if(!pools.has(key)){
    const mesh=new T.InstancedMesh(shapes[shape],glow?bright:matte,768)
    mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);pools.set(key,mesh)
   }
   const mesh=pools.get(key)
   transform.position.set(x,y,z);transform.scale.set(w,h,d)
   transform.rotation.set(rx,ry,rz,'YXZ');transform.updateMatrix()
   mesh.setMatrixAt(mesh.count,transform.matrix)
   mesh.setColorAt(mesh.count++,color.set(tint))
  }
  return {place,reset(){for(const mesh of pools.values())mesh.count=0},
   finish(){for(const mesh of pools.values()){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}}}
 }
 const land=batch(),motion=batch()
 const snow=0xf2fbff,gold=0xffb526,red=0xe52e42,bark=0x8e452a
 function island(tiles,A,B,H,S){
  land.reset()
  for(const [key,v] of Object.entries(tiles)){
   const x=v.x,z=v.y*depth
   const part=(type,col,a,b,c,...size)=>land.place(type,col,x+a,b,z+c,...size)
   const box=(...args)=>part('box',...args)
   part('hex',0x398ac0,0,-.46,0,.998,.66,depth*.998)
   part('hex',0x90d4f1,0,-.22,0,.997,.32,depth*.997)
   part('hex',[0xd3eafd,0xc0e2fa,0xdff4ff][Math.abs(v.q+2*v.r)%3],0,-.075,0,.975,.15,depth*.975)
   if(!v.tree&&![A,B,H,S].includes(key))continue
   part('disk',0x86b6d6,.08,.008,.1,.76,.014,.61)
   if(v.tree){
    for(const [a,c,k] of [[-.23,-.1,1],[.36,.32,.61]]){
     box(bark,a,.25,c,.18,.5,.18)
     for(let i=0;i<3;i++){
      const r=(.57-.105*i)*k,y=(.68+i*.46)*k
      part('cone',0x09655f,a,y,c,r,.95*k,r)
      part('cone',snow,a,y+.14*k,c,r*.82,.82*k,r*.82)
     }
    }
   }else if(key===H){
    box(0x9b4432,0,.46,0,1.24,.92,1.05)
    box(0x522837,0,.37,.54,.32,.74,.05)
    for(const side of [-1,1]){
     box(0xffdb65,side*.415,.54,.55,.265,.32,.04,0,0,0,true)
     box(bark,side*.415,.54,.58,.035,.32,.02)
     box(red,side*.39,1.14,0,.99,.22,1.45,0,0,-side*.61)
     box(snow,side*.39,1.26,-.12,1,.1,1.14,0,0,-side*.61)
    }
    box(bark,.44,1.43,-.23,.25,.71,.26)
    box(snow,.44,1.82,-.23,.31,.09,.32)
   }else if(key===A){
    for(let i=0;i<3;i++)for(let j=0;j<3-i;j++){
     let a=(j-1+i*.5)*.49,b=.25+i*.42
     part('disk',bark,a,b,0,.25,1.12,.25,Math.PI/2)
     part('disk',0xffb656,a,b,.57,.204,.04,.204,Math.PI/2)
     part('disk',0xb56831,a,b,.6,.095,.03,.095,Math.PI/2)
    }
   }else if(key===B){
    for(let i=-1;i<=1;i++)part('gem',i?0x00b8ed:0x427aff,i*.42,.63,i*.14,.38,i?.76:1.16,.43,0,.3,-i*.38)
   }else{
    for(const side of [-1,1]){
     box(gold,0,.13,side*.37,1.65,.1,.1)
     box(gold,.79,.24,side*.37,.36,.1,.1,0,0,.77)
     box(red,-.06,.47,side*.39,1.36,.44,.12)
     box(gold,-.06,.72,side*.39,1.4,.08,.14)
    }
    box(red,-.68,.7,0,.16,.88,.92)
    box(red,0,.29,0,1.32,.19,.85)
    for(const i of [-1,1]){
     box(i<0?0x19956c:0xed4e39,.27*i,.75,0,.48,.54,.58)
     box(gold,.27*i,.76,0,.11,.58,.6)
    }
   }
  }
  land.finish()
 }
 let board,width,height
 const flakes=Array.from({length:135},()=>[Math.random()*40-20,Math.random()*40-20,Math.random()*.025+.015])
 return function draw({tiles,A,B,H,S,state,items,t,w,h,R,ms,target,drag}){
  if(width!==w||height!==h){
   width=w;height=h;renderer.setPixelRatio(Math.min(2,devicePixelRatio))
   renderer.setSize(w,h,false)
   camera.left=-w/(2*R);camera.right=-camera.left;camera.top=h/(2*R);camera.bottom=-camera.top
   camera.updateProjectionMatrix()
  }
  if(board!==tiles){island(tiles,A,B,H,S);board=tiles}
  motion.reset()
  const put=motion.place
  for(const [k,j] of Object.entries(state.links)){
   const a=tiles[k],b=tiles[j],dx=b.x-a.x,dz=(b.y-a.y)*depth
   const len=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx)
   const belt=(u,off,y,col,l,d,rot=0)=>put('box',col,a.x+dx*u-dz*off/len,y,a.y*depth+dz*u+dx*off/len,l,.065,d,0,angle+rot)
   belt(.5,0,.062,0x21334e,len+.06,.54)
   for(let i=0;i<3;i++)for(const side of [-1,1])belt(((i+t*1.6)%3)/3,side*.079,.124,gold,.225,.074,side*.62)
  }
  for(const {path,i,u} of items){
   const n=Math.floor(u),a=tiles[path[n]],b=tiles[path[n+1]]
   if(!b)continue
   const x=a.x+(b.x-a.x)*(u-n),z=(a.y+(b.y-a.y)*(u-n))*depth
   put(i===1?'gem':'box',[0xce722e,0x00dcff,red][i],x,.39,z,.43,.42,.43,0,i===1?t:0)
   if(i===2){put('box',gold,x,.39,z,.1,.45,.45);put('box',gold,x,.39,z,.45,.45,.1)}
  }
  if(target){
   const a=tiles[target]
   put('cone',gold,a.x,2.69+.12*Math.sin(ms*.006),a.y*depth,.31,.47,.31,Math.PI,0,0,true)
  }
  if(drag?.k){const v=tiles[drag.k];put('hex',gold,v.x,.029,v.y*depth,.96,.04,.96*depth)}
  for(let i=0;i<5;i++){
   const u=(ms/2200+i/5)%1,r=.07+.14*u
   put('flake',0xe8f5ff,tiles[H].x+.44+u*.48,1.95+u*1.25,tiles[H].y*depth-.23,r,r,r)
  }
  for(const [x,z,r] of flakes)put('flake',snow,x+Math.sin(ms*.0006+x),4,(z+20+ms*.001)%40-20,r,r,r,0,0,0,true)
  motion.finish();renderer.render(scene,camera)
 }
}
