import * as T from 'three'
import {sample,top} from './surface.js'
import {hash} from './world.mjs'

// Shared corner samples give both sides of each 16 m chunk the same bank,
// foam and current values. Only the time uniform changes between frames.
const corners=new Map()
function corner(i,j,y){
 const key=i+','+j+','+y
 if(corners.has(key))return corners.get(key)
 let bank=16,hit=9,lip=9
 for(let a=-3;a<=4;a++)for(let b=-3;b<=4;b++){
  const d=(a-.5)**2+(b-.5)**2
  if(d>16)continue
  const t=sample(i+a,j+b)
  if(!t.water)bank=Math.min(bank,d)
  else if(top(t)>y+.4)hit=Math.min(hit,d)
  else if(top(t)<y-.4)lip=Math.min(lip,d)
 }
 const x=i+.5,z=j+.5
 // East branch follows a meander. The western feeder joins the main
 // channel from the north, continuing down the terraced spillway.
 const across=x>34||Math.abs(.38*x+.925*z-25+2*Math.sin(x/5))<5.2
 const dx=across?1:.5,dz=across?(x>34?-.45*Math.cos(x/11):-.41-.4*Math.cos(x/5)):1
 const norm=Math.hypot(dx,dz)
 const data=[Math.sqrt(bank)-.7071,Math.sqrt(hit)-.7071,Math.sqrt(lip)-.7071,dx/norm,dz/norm]
 corners.set(key,data)
 return data
}
const sides=[[1,0],[0,1],[-1,0],[0,-1]]
export function waterData(columns){
 const points=[],indices=[],drops=[],banks=[]
 function quad(){
  const n=points.length/10
  indices.push(n,n+1,n+2,n,n+2,n+3)
 }
 for(const c of columns){
  if(!c.water)continue
  const {x,z,y}=c
  quad()
  for(const [a,b] of [[-1,-1],[-1,0],[0,0],[0,-1]]){
   points.push(x+a+.5,y,z+b+.5,...corner(x+a,z+b,y),0,0)
  }
  if(!c.stream)continue
  for(const [dx,dz] of sides){
   const dst=sample(x+dx,z+dz),base=top(dst)
   if(base>=y)continue
   if(!dst.water){
    // Retain perched pools where a dry neighbor is below the waterline.
    banks.push({x:x+dx*.32,z:z+dz*.32,dx,dz,base,y,seed:hash(x,z,93)})
    continue
   }
   const mx=x+dx*.5,mz=z+dz*.5
   quad()
   for(const [u,v] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
    const px=mx-dz*u,pz=mz+dx*u
    points.push(px,y+(base-y)*v,pz,0,0,0,dx,dz,1,v)
   }
   if(y-base>1)for(let k=0;k<3;k++){
    const seed=hash(x,z,100+k),off=seed-.5
    drops.push([mx-dz*off,base,mz+dx*off,dx,dz,seed])
   }
  }
 }
 return {points,indices,drops,banks}
}

const vertexShader=`
#include <fog_pars_vertex>
attribute vec3 distances;
attribute vec2 flow;
attribute vec2 face;
varying vec3 world,edge;
varying vec2 current,fall;
uniform float clock;
void main(){
 world=position;
 edge=distances;
 current=flow;
 fall=face;
 if(face.x>1.5){
  float age=fract(clock*(1.4+distances.x)+distances.x*17.);
  world.xz+=flow*(.12+age*(.45+distances.x*.6));
  world.y+=.04+age*(1.-age)*(1.2+distances.x*2.1);
 }
 vec4 mvPosition=modelViewMatrix*vec4(world,1.);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`
const fragmentShader=`
#include <fog_pars_fragment>
varying vec3 world,edge;
varying vec2 current,fall;
uniform float clock;
float grit(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
void main(){
 vec3 ice=vec3(.91,1.,1.);
 vec3 col;
 if(fall.x>1.5){
  col=ice;
 }else if(fall.x>.5){
  float lane=dot(world.xz,vec2(-current.y,current.x));
  float seed=grit(vec2(floor(lane*5.),2.));
  float run=fract(world.y*.56+clock*(1.85+seed*.85)+seed*13.);
  float streak=smoothstep(.55,.95,run);
  col=mix(vec3(.035,.49,.82),vec3(.43,.91,1.),seed*.73+streak*.27);
  float veil=smoothstep(.58,.98,fall.y+.17*streak)+.65*(1.-smoothstep(.0,.13,fall.y));
  col=mix(col,ice,clamp(veil+.45*streak*step(.54,seed),0.,1.));
 }else{
  vec2 p=world.xz;
  vec2 dir=normalize(current);
  float t=clock;
  // Two phase-shifted advections keep flowing through bends without
  // accumulating distortion. Quantized bands suit the voxel shore.
  vec2 q=floor(p*6.)/6.;
  float phase=fract(t*.25);
  vec2 a=q-dir*(phase*6.);
  vec2 b=q-dir*(fract(phase+.5)*6.);
  float mixB=abs(phase*2.-1.);
  vec2 axis=vec2(.925,-.38),crossAxis=vec2(.38,.925);
  vec2 uv=vec2(dot(a,axis),dot(a,crossAxis));
  vec2 uv2=vec2(dot(b,axis),dot(b,crossAxis));
  float ripple=mix(sin(uv.y*5.+sin(uv.x*2.))*sin(uv.x*1.6+uv.y),
                   sin(uv2.y*5.+sin(uv2.x*2.))*sin(uv2.x*1.6+uv2.y),mixB);
  float glint=mix(grit(floor(uv*vec2(.72,3.35))),grit(floor(uv2*vec2(.72,3.35))),mixB);
  float facets=grit(floor(q+.5));
  float shallows=1.-smoothstep(.0,3.55,edge.x+.42*facets+.2*ripple);
  col=mix(vec3(.021,.365,.655),vec3(.06,.755,.78),shallows);
  col+=vec3(.015,.055,.067)*(floor(3.*ripple)*.38+facets);
  float sparkle=smoothstep(.785,.995,glint+ripple*.17);
  col=mix(col,vec3(.71,.97,1.),sparkle*.69);
  float line=1.-smoothstep(.025,.19,edge.x+.12*ripple);
  col=mix(col,ice,line*(.46+.38*glint));
  float curl=sin(edge.y*10.-t*5.+ripple*1.8);
  float foam=1.-smoothstep(.09,1.42,edge.y+.42*ripple+.32*glint);
  float rim=1.-smoothstep(.02,.42,edge.z+.12*ripple);
  col=mix(col,ice,clamp(foam*(.86+.14*curl)+rim*.8,0.,1.));
  col+=vec3(.12,.21,.18)*smoothstep(.58,.99,curl)*(1.-smoothstep(.3,2.1,edge.y));
 }
 gl_FragColor=vec4(col,1.);
 #include <fog_fragment>
}`

export function makeWater(scene){
 const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
 const clock={value:0}
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),clock},fog:true,side:T.DoubleSide})
 const mesh=new T.Mesh(new T.BufferGeometry(),material)
 mesh.frustumCulled=false
 scene.add(mesh)
 return {
  tick(time){clock.value=motion.matches?0:time},
  update(columns,put){
   const {points,indices,drops,banks}=waterData(columns)
   for(const {x,z,dx,dz,base,y,seed} of banks){
    const w=dx?.38:1.002,d=dz?.38:1.002
    put('b',seed>.5?0xb75532:0xcb6231,x,(base+y)/2,z,w,y-base+.04,d)
    put('b',seed>.5?0xd27d42:0xe79552,x,y+.09+seed*.035,z,w+.025,.22+seed*.07,d+.025)
   }
   for(const [x,y,z,dx,dz,seed] of drops){
    const n=points.length/10,r=.055+.052*seed
    for(const sign of [-1,1])for(const side of [-1,1]){
     points.push(x+.925*r*side,y+sign*r,z-.38*r*side,seed,0,0,dx,dz,2,0)
    }
    indices.push(n,n+1,n+2,n+1,n+2,n+3)
   }
   const geometry=new T.BufferGeometry()
   const buf=new T.InterleavedBuffer(new Float32Array(points),10)
   for(const [name,size,offset] of [['position',3,0],['distances',3,3],['flow',2,6],['face',2,8]])
    geometry.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,offset))
   geometry.setIndex(indices)
   mesh.geometry.dispose()
   mesh.geometry=geometry
  }
 }
}
