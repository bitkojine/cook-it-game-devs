export const MAP_TILT=.62
export const MAP_HOME_ANGLE=.39
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
export function mapScale(w,h,zoom){return Math.min(w/43,h/60)*zoom}
export function mapGround(cx,cz,angle,scale,w,h,x,y,height=0){
 const u=(x-w/2)/scale,v=((y-h*.46)/scale+height*Math.sqrt(1-MAP_TILT**2))/MAP_TILT
 const cos=Math.cos(angle),sin=Math.sin(angle)
 return [cx+u*cos+v*sin,cz-u*sin+v*cos]
}
export function mapScreen(cx,cz,angle,scale,w,h,x,z,height=0){
 const cos=Math.cos(angle),sin=Math.sin(angle)
 return [w/2+((x-cx)*cos-(z-cz)*sin)*scale,h*.46+(((z-cz)*cos+(x-cx)*sin)*MAP_TILT-height*Math.sqrt(1-MAP_TILT**2))*scale]
}
// Preserve the map point under the pinch centroid, including combined
// translation, zoom and twist. Boundaries take precedence over the anchor.
export function mapGesture({cx,cz,angle,zoom,w,h},{dx,dy,factor,turn,x,y,height=0}){
 const oldScale=mapScale(w,h,zoom)
 const [ax,az]=mapGround(cx,cz,angle,oldScale,w,h,x-dx,y-dy,height)
 const nextAngle=wrapAngle(angle+turn),nextZoom=clamp(zoom*factor,.56,2)
 const [ox,oz]=mapGround(0,0,nextAngle,mapScale(w,h,nextZoom),w,h,x,y,height)
 return {cx:clamp(ax-ox,-65,80),cz:clamp(az-oz,-62,62),angle:nextAngle,zoom:nextZoom}
}
