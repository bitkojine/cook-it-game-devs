// Only acknowledge completed work that was observed as a pending server plan.
const samePath=(a,b)=>a?.length===b?.length&&a?.every((k,i)=>k===b[i])
const samePlan=(a,b)=>a.k===b.k&&a.type===b.type&&!!a.remove===!!b.remove&&(!a.path&&!b.path||samePath(a.path,b.path))
export function completedBuilds(before,after){
 if(!before||!after||before.rev===after.rev)return []
 return before.plans.filter(p=>!p.remove&&!after.plans.some(q=>samePlan(p,q))&&
  (p.path?after.belts.some(b=>samePath(b.path,p.path))&&!before.belts.some(b=>samePath(b.path,p.path)):
   after.structures[p.k]?.type===p.type&&before.structures[p.k]?.type!==p.type))
}
export function routeSegments(cells,terrain){
 return cells.slice(1).flatMap((k,i)=>{
  const a=terrain[cells[i]],b=terrain[k]
  if(!a||!b||!a.neighbors.includes(k))return []
  const dx=b.x-a.x,dz=b.z-a.z
  return [{a,b,yaw:Math.atan2(-dz,dx),dx,dz}]
 })
}
