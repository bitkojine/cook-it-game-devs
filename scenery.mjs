import {anchor,sample} from './surface.js'
import {terrain,dirs} from './world.mjs'
export function seeded(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
const crateSites=new Set(['-1,2','2,-3','-2,2','2,2','3,-1','0,3','3,1','-2,-1','-2,4'])
const cache=new Map()
// One source for rendered prop meshes and physical navigation clearance.
export function scenery(t){
 if(t.water)return []
 if(cache.has(t.k))return cache.get(t.k)
 const {x,z,h,forest,k}=t,rr=seeded(Math.round(x*13+z*541+170000)),parts=[]
 const box=(tint,a,y,b,w,height,d,yaw=0,roll=0,solid=false)=>parts.push({tint,x:x+a,y:h+y,z:z+b,w,h:height,d,yaw,roll,solid})
 if(crateSites.has(k)){
  for(let i=0;i<3;i++){
   const [a,b]=anchor(x,z,1.36*(i%2)-1.4,i>1?-.7:.7,h)
   box(0xc87829,a,.61,b,1.31,1.22,1.28,0,0,true)
   for(const d of [-.49,.49])box(0xffbf57,a+d,.62,b,.14,1.3,1.34)
   box(0xfff6d8,a,.81,b+.65,.46,.29,.04)
  }
  const [a,b]=anchor(x,z,1.7,1.53,h)
  box(0x284859,a,1.5,b,.2,3,.2,0,0,true);box(0xffbe35,a,3.05,b,.57,.84,.57)
  box(0xfff6d8,a,3.07,b,.62,.48,.62);box(0x284859,a,3.59,b,.71,.24,.71)
 }else if(forest){
  const trunks=[]
  for(let i=0;i<4;i++){
   const [a,b]=anchor(x,z,rr()*4-2,rr()*4-2,h),size=.58+rr()*.55
   if(trunks.some(([u,v])=>Math.hypot(u-a,v-b)<.85))continue
   trunks.push([a,b]);box(0x88502e,a,1.1,b,.48,2.2,.48,0,0,true)
   for(let j=0;j<3;j++){
    const w=size*(2.15-.48*j)
    box([0x187852,0x309353,0x65b84f][j],a,size*(1.9+j*.88),b,w,1.24*size,w,0,0,true)
   }
  }
 }else{
  for(let i=0;i<4;i++){
   const [a,b]=anchor(x,z,rr()*4.6-2.3,rr()*4.6-2.3,h)
   box(rr()>.45?0x619940:0xb6da61,a,.085,b,.17,.22+rr()*.16,.16,rr(),rr()-.5)
   if(rr()<.34)box(rr()<.5?0xfff6d8:0xff9a32,a,.31,b,.19,.15,.19)
  }
  if(rr()<.18)for(let i=0;i<3;i++){
   const [a,b]=anchor(x,z,rr()*2-1,rr()*2-1,h),w=.5+rr(),height=rr()*.72,d=.5+rr(),yaw=rr()
   box(0x83968a,a,height/2,b,w,height,d,yaw,0,true)
  }
 }
 cache.set(k,parts);return parts
}
export function reservedScenery(k,structures={},plans=[],belts=[]){
 return !!structures[k]||plans.some(p=>p.k===k||p.path?.includes(k))||belts.some(b=>b.path.includes(k))
}
export function sceneryCollision(x,z,base,structures={},plans=[],belts=[],radius=.32){
 const tile=sample(Math.round(x),Math.round(z))
 for(const [q,r] of [[0,0],...dirs]){
  const t=terrain[(tile.q+q)+','+(tile.r+r)]
  if(!t||reservedScenery(t.k,structures,plans,belts))continue
  for(const p of scenery(t)){
   if(!p.solid||p.y-p.h/2>base+1.85||p.y+p.h/2<base+.08)continue
   const dx=x-p.x,dz=z-p.z,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
   if(Math.abs(dx*c-dz*s)<p.w/2+radius&&Math.abs(dx*s+dz*c)<p.d/2+radius)return true
  }
 }
 return false
}
