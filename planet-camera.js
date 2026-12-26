import {RADIUS,frame,pan} from './mars/planet.mjs'
import {mapScale,mapGround} from './map-camera.js'
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0)
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=a=>{const n=Math.hypot(...a);return a.map(v=>v/n)}
const add=(a,b)=>a.map((v,i)=>v+b[i])
const mul=(a,s)=>a.map(v=>v*s)
export const LOCAL_MIN=.56
export const minMetresPerPixel=(w,h)=>1/mapScale(w,h,LOCAL_MIN)
export const maxMetresPerPixel=(w,h)=>2.23*RADIUS/Math.min(w,h)
export function planetCamera(at,angle,mpp){
 const {up,east,north}=frame(at),c=Math.cos(angle),s=Math.sin(angle)
 return {up,right:add(mul(east,c),mul(north,-s)),down:add(mul(east,-s),mul(north,-c)),mpp}
}
export function planetPoint(cam,w,h,x,y,clip=false){
 let u=(x-w/2)*cam.mpp/RADIUS,v=(y-h*.46)*cam.mpp/RADIUS
 const d=Math.hypot(u,v)
 if(d>1){if(!clip)return null;u*=.999999/d;v*=.999999/d}
 return add(add(mul(cam.right,u),mul(cam.down,v)),mul(cam.up,Math.sqrt(Math.max(0,1-u*u-v*v))))
}
export function planetScreen(cam,w,h,at){
 const p=unit(at);if(dot(p,cam.up)<0)return null
 return [w/2+dot(p,cam.right)*RADIUS/cam.mpp,h*.46+dot(p,cam.down)*RADIUS/cam.mpp]
}
function align(a,b,v){
 // Shortest rotation between the two trackball points; rotate the full
 // camera basis, not latitude/longitude, so the poles and dateline are seamless.
 const axis=cross(a,b),s=Math.hypot(...axis),c=clamp(dot(a,b),-1,1)
 if(s<1e-14){if(c>0)return v;const n=unit(cross(a,Math.abs(a[0])<.9?[1,0,0]:[0,1,0]));return add(mul(v,-1),mul(n,2*dot(n,v)))}
 const n=mul(axis,1/s)
 return add(add(mul(v,c),mul(cross(n,v),s)),mul(n,dot(n,v)*(1-c)))
}
export function planetGesture(cam,w,h,{dx,dy,factor,turn,x,y}){
 const anchor=planetPoint(cam,w,h,x-dx,y-dy,true)
 const c=Math.cos(turn),s=Math.sin(turn)
 const next={up:cam.up,right:add(mul(cam.right,c),mul(cam.down,-s)),down:add(mul(cam.right,s),mul(cam.down,c)),mpp:clamp(cam.mpp/factor,minMetresPerPixel(w,h),maxMetresPerPixel(w,h))}
 const target=planetPoint(next,w,h,x,y,true)
 const up=unit(align(target,anchor,next.up)),right=unit(align(target,anchor,next.right)),down=unit(cross(right,up))
 return {...next,up,right,down}
}
export function localOffset(origin,at){
 const {up,east,north}=frame(origin),p=unit(at)
 const v=cross(up,p),s=Math.hypot(...v),angle=Math.atan2(s,clamp(dot(up,p),-1,1))
 if(s<1e-12)return angle<1e-12?[0,0]:null
 return [dot(p,east)*RADIUS*angle/s,dot(p,north)*RADIUS*angle/s]
}
export function localPlanetCamera(origin,cx,cz,angle,w,h){
 return planetCamera(pan(origin,cx,cz),angle,minMetresPerPixel(w,h))
}
export function localReturn(cam,origin,w,h){
 if(cam.mpp>minMetresPerPixel(w,h)*(1+1e-9))return null
 const xy=localOffset(origin,cam.up);if(!xy)return null
 const [cx,cz]=xy
 if(cx< -65||cx>80||cz< -62||cz>62)return null
 const {east,north}=frame(cam.up)
 return {cx,cz,angle:Math.atan2(-dot(cam.right,north),dot(cam.right,east)),zoom:LOCAL_MIN}
}
export function scaleLabel(mpp){
 const distance=mpp*100,power=10**Math.floor(Math.log10(distance)),n=distance/power
 const metres=power*(n>=5?5:n>=2?2:1)
 return {pixels:metres/mpp,label:metres>=1000?metres/1000+' km':metres+' m'}
}

// District z runs down the game map, whereas north runs up on the globe.
// Use the factory projection throughout its close-up chart, including the
// last pinch before switching to the interactive meshes.
export function districtChart(cam,origin){
 if(cam.mpp>=18)return null
 const xy=localOffset(origin,cam.up)
 if(!xy||Math.hypot(...xy)>=460)return null
 const {east,north}=frame(cam.up)
 return {cx:xy[0],cz:xy[1],angle:Math.atan2(-dot(cam.right,north),dot(cam.right,east))}
}

export function chartGesture(cam,origin,w,h,{dx,dy,factor,turn,x,y}){
 const chart=districtChart(cam,origin)
 if(!chart||cam.mpp>=4||Math.hypot(chart.cx,chart.cz)>230)return null
 const {cx,cz,angle}=chart
 const mpp=clamp(cam.mpp/factor,minMetresPerPixel(w,h),maxMetresPerPixel(w,h))
 const [ax,az]=mapGround(cx,cz,angle,1/cam.mpp,w,h,x-dx,y-dy)
 const [ox,oz]=mapGround(0,0,angle+turn,1/mpp,w,h,x,y)
 return planetCamera(pan(origin,ax-ox,az-oz),angle+turn,mpp)
}
