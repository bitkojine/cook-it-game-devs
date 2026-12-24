import {RADIUS,frame} from './mars/planet.mjs'
import {planetCamera,maxMetresPerPixel,minMetresPerPixel,dot} from './planet-camera.js'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const unit=v=>v.map(n=>n/Math.hypot(...v))
const smooth=t=>t*t*(3-2*t)
export const DESCENT_MS=2400
export const LOCAL_APPROACH_MS=400
export function descentCamera(start,home,w,h,elapsed){
 const target=unit(home),from=start.up
 const c=clamp(dot(from,target),-1,1),theta=Math.acos(c)
 const residual=target.map((n,i)=>n-c*from[i])
 const tangent=Math.hypot(...residual)>1e-10?unit(residual):frame(from).east
 const align=smooth(clamp(elapsed/650,0,1))
 const at=align===1?target:from.map((n,i)=>Math.cos(theta*align)*n+Math.sin(theta*align)*tangent[i])
 const {east,north}=frame(from),angle=Math.atan2(-dot(start.right,north),dot(start.right,east))
 const min=minMetresPerPixel(w,h),max=maxMetresPerPixel(w,h)
 const zoom=smooth(clamp((elapsed-320)/(DESCENT_MS-320),0,1))
 const mpp=Math.exp(Math.log(clamp(start.mpp,min,max))*(1-zoom)+Math.log(min)*zoom)
 if(elapsed<=0)return start
 return planetCamera(at,angle*(1-align),mpp)
}
