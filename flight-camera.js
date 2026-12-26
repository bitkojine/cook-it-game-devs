import {RADIUS,frame} from './mars/planet.mjs'
import {planetCamera,maxMetresPerPixel,minMetresPerPixel,dot} from './planet-camera.js'
import {MAP_HOME_ANGLE} from './map-camera.js'
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const mix=(a,b,t)=>a.map((v,i)=>v*Math.cos(t)+b[i]*Math.sin(t))
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const logMix=(a,b,t)=>a*(b/a)**smooth(t)
export const DESCENT_MS=800

// Parallel transport the screen basis along the arc. Recomputing north
// every frame would flip the view on pole crossings.
export function flightCamera(start,end,w,h,t){
 if(t<=0)return start
 if(t>=1)return end
 const from=start.up,to=end.up,c=dot(from,to)
 const residual=to.map((v,i)=>v-c*from[i]),s=Math.hypot(...residual)
 const tangent=s>1e-10?residual.map(v=>v/s):frame(from).east
 const theta=Math.atan2(s,c)
 // Pull back before travelling between distant close-ups. The middle
 // segment moves at overview scale so the ground never races past at 1 m.
 const peak=Math.min(maxMetresPerPixel(w,h),theta*RADIUS/Math.min(w,h))
 const lift=peak>start.mpp*1.01,land=peak>end.mpp*1.01
 const begin=lift?(land?.38:.62):0,finish=land?(lift?.62:.38):1
 const a=theta*smooth((t-begin)/(finish-begin))
 const up=mix(from,tangent,a),axis=cross(from,tangent)
 function heading(angle){
  const along=mix(tangent,from,-angle)
  return along.map((v,i)=>v*dot(start.right,tangent)+axis[i]*dot(start.right,axis))
 }
 const last=heading(theta)
 const roll=Math.atan2(dot(end.right,cross(last,to)),dot(end.right,last))
 const right0=heading(a),right=mix(right0,cross(right0,up),roll*smooth(t))
 let mpp=logMix(start.mpp,end.mpp,t)
 if(lift||land){
  const high=Math.max(peak,start.mpp,end.mpp)
  mpp=t<begin?logMix(start.mpp,high,t/begin):t>finish?logMix(high,end.mpp,(t-finish)/(1-finish)):high
 }
 return {up,right,down:cross(right,up),mpp}
}
export function descentCamera(start,home,w,h,elapsed,min=minMetresPerPixel(w,h)){
 return flightCamera(start,planetCamera(home,MAP_HOME_ANGLE,min),w,h,elapsed/DESCENT_MS)
}
