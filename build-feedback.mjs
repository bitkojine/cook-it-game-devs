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

// The job belongs to the authoritative plan. Never invent work progress while
// it is queued or a robot is still walking to the site.
export function planStatus(s,plan,time){
 const job=s.workers.find(w=>w.id===plan.bot)?.job
 if(!job||!['build','remove','wire'].includes(job.kind))return {phase:'queued',progress:0,seconds:null}
 const connecting=job.kind==='wire'
 if(!connecting&&time<job.arrive)return {phase:'travelling',progress:0,seconds:Math.ceil(job.arrive-time),bot:plan.bot}
 const start=connecting?job.start:job.arrive
 const progress=Math.min(.99,Math.max(0,(time-start)/Math.max(1,job.finish-start)))
 return {phase:connecting?'connecting':plan.remove?'salvaging':'building',progress,seconds:Math.max(0,Math.ceil(job.finish-time)),bot:plan.bot}
}
export function planAt(s,k){
 return s.plans.find(p=>p.k===k||p.path?.slice(1,-1).includes(k))
}
