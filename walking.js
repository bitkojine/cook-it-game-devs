import {sample,top} from './surface.js'
import {terrain} from './world.mjs'
import {intersectsBuilding} from './visual-geometry.mjs'

export const EYE_HEIGHT=1.65, WALK_SPEED=4.2, MAX_STEP=1.01
const radius=.32, bounds={minX:-65,maxX:80,minZ:-62,maxZ:62}
export function ground(x,z){return top(sample(Math.round(x),Math.round(z)))}
export function walkable(x,z,structures={},fromHeight=null){
 if(x<bounds.minX||x>bounds.maxX||z<bounds.minZ||z>bounds.maxZ)return false
 const h=ground(x,z)
 for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]){
  const t=sample(Math.round(x+dx),Math.round(z+dz))
  if(t.water||Math.abs(top(t)-h)>MAX_STEP)return false
 }
 if(fromHeight!==null&&Math.abs(h-fromHeight)>MAX_STEP)return false
 for(const [key,b] of Object.entries(structures)){
  if(b.type==='road')continue
  const v=terrain[key];if(v&&intersectsBuilding(x,z,v,b.type,radius))return false
 }
 return true
}
export function spawnWalk(x,z,structures={}){
 for(let r=0;r<=24;r+=.5){
  for(let i=0;i<Math.max(1,Math.ceil(r*12));i++){
   const a=i/Math.max(1,Math.ceil(r*12))*Math.PI*2,nx=x+r*Math.cos(a),nz=z+r*Math.sin(a)
   if(walkable(nx,nz,structures))return {x:nx,z:nz,y:ground(nx,nz)+EYE_HEIGHT,yaw:0,pitch:0}
  }
 }
 return null
}
export function look(p,dx,dy){p.yaw-=dx*.0023;p.pitch=Math.max(-1.35,Math.min(1.35,p.pitch-dy*.0023))}
export function walk(p,keys,dt,structures={}){
 let f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
 const norm=Math.hypot(f,s);if(!norm)return
 dt=Math.max(0,Math.min(.1,dt));f/=norm;s/=norm
 const dx=(s*Math.cos(p.yaw)-f*Math.sin(p.yaw))*WALK_SPEED*dt,dz=(-f*Math.cos(p.yaw)-s*Math.sin(p.yaw))*WALK_SPEED*dt
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.15))
 for(let i=0;i<steps;i++){
  let h=ground(p.x,p.z)
  if(walkable(p.x+dx/steps,p.z,structures,h))p.x+=dx/steps
  h=ground(p.x,p.z)
  if(walkable(p.x,p.z+dz/steps,structures,h))p.z+=dz/steps
 }
 p.y=ground(p.x,p.z)+EYE_HEIGHT
}
