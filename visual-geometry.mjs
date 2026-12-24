// Terrain geometry and camera clearances in metres, shared by renderer and tests.
export const SIDES=[[1,0,Math.PI/2],[0,1,0],[-1,0,-Math.PI/2],[0,-1,Math.PI]]
export function cliffFaces(column){
 const {x,z,y,water,east,south,west,north}=column
 if(water)return []
 return SIDES.flatMap(([dx,dz,yaw],i)=>{
  const low=[east,south,west,north][i]
  if(low>=y)return []
  const cap=Math.min(.35,y-low)
  const pos={x:x+dx*.5,z:z+dz*.5,yaw}
  return [{...pos,y:y-cap/2,height:cap,cap:true},...(y-low>cap?[{...pos,y:(y-cap+low)/2,height:y-cap-low,cap:false}]:[])]
 })
}
// Hex road radius is 3.43 m; stripes stop short of the sloping edges.
export function roadStripeLength(x,r=3.43){return Math.max(0,2*(r-Math.abs(x)/Math.sqrt(3))-.13)}
export function buildingBounds(type){
 if(type==='road')return null
 if(type==='farm'||type==='garden')return {x:2.6,minZ:-2.45,maxZ:2.45}
 if(type==='grill')return {x:2.43,minZ:-2.22,maxZ:3.1}
 return {x:2.43,minZ:-2.22,maxZ:2.66}
}
export function intersectsBuilding(x,z,v,type,radius=0){
 const b=buildingBounds(type)
 return !!b&&Math.abs(x-v.x)<b.x+radius&&z>v.z+b.minZ-radius&&z<v.z+b.maxZ+radius
}
