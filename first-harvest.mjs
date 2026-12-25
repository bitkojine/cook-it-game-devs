import {terrain,types,capacity} from './world.mjs'
import {checkPlan,inputSlot,occupied} from './construction.mjs'

// Recommend a real, affordable short route between existing compatible
// machines. Never reserve tiles or change the shared world for a suggestion.
export function suggestFirstRoute(s){
 const pending=new Set(s.plans.flatMap(p=>p.path||[p.k]))
 const blocked=k=>pending.has(k)||occupied(s,k)
 let best
 for(const [start,src] of Object.entries(s.structures)){
  const item=types[src.type].output
  if(!item||(!src.output&&types[src.type].input&&!src.input)||src.removing||pending.has(start)||s.belts.some(l=>l.path[0]===start))continue
  const queue=[[start]],seen=new Set([start])
  for(let i=0;i<queue.length;i++){
   const path=queue[i]
   if(path.length>5||2*path.length>s.stock)continue
   for(const k of terrain[path.at(-1)].neighbors){
    if(seen.has(k)||pending.has(k))continue
    seen.add(k)
    const next=[...path,k],dst=s.structures[k],field=inputSlot(dst,item)
    const incoming=field?s.workers.filter(w=>w.job?.to===k&&w.job.item===item).length+
     s.belts.reduce((n,b)=>n+(b.path.at(-1)===k?b.items.filter(x=>x.item===item).length:0),0):0
    if(field&&src.type!==dst.type&&dst[field]+incoming<capacity(dst.type)){
     if(checkPlan(s,{action:'build',type:'belt',cells:next}).error)continue
     // Prefer shipping/processing output already waiting at the source.
     const score=next.length+(src.output?0:8)+(dst.type==='storage'?6:0)-(dst.type==='grill'||dst.type==='port'?4:0)
     if(!best||score<best.score)best={cells:next,item,score}
    }else if(!blocked(k))queue.push(next)
   }
  }
 }
 return best&&{cells:best.cells,item:best.item}
}

// In the original starter valley the missing grill blocks the entire chain.
export function suggestFirstGrill(s){
 if(Object.values(s.structures).some(b=>b.type==='grill'&&!b.removing)||s.plans.some(p=>p.type==='grill'&&!p.remove))return null
 const sources=Object.entries(s.structures).filter(([,b])=>['oven','garden','port'].includes(b.type)&&!b.removing)
 if(!sources.length)return null
 const distance=(a,b)=>{const q=a.q-b.q,r=a.r-b.r;return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))}
 let best
 for(const [k,t] of Object.entries(terrain)){
  if(checkPlan(s,{action:'build',type:'grill',cells:[k]}).error)continue
  const score=['oven','garden','port'].reduce((sum,type)=>sum+Math.min(20,...sources.filter(([,b])=>b.type===type).map(([key])=>distance(t,terrain[key]))),0)
  if(!best||score<best.score)best={k,score}
 }
 return best?.k||null
}

// Private, server-authoritative progress. Existing rooms need no migration;
// metadata is created only for an accepted, opted-in first-harvest command.
export function rememberFirstRoute(s,id,path){
 if(['queued','connected','delivered'].includes(s.harvest?.[id]?.status))return
 s.harvest??={}
 s.harvestActive??={}
 s.harvest[id]={status:'queued',path:[...path],placedAt:s.now}
 s.harvestActive[path[0]]=id
}
export function firstRouteConnected(s,path){
 const id=s.harvestActive?.[path[0]]
 const progress=s.harvest?.[id]
 if(progress?.status==='queued')progress.status='connected'
}
export function firstRouteDelivered(s,path,item){
 const id=s.harvestActive?.[path[0]]
 const progress=s.harvest?.[id]
 if(progress?.status!=='connected')return
 progress.status='delivered';progress.item=item;progress.deliveredAt=s.now
 delete s.harvestActive[path[0]]
}
export function firstRouteRemoved(s,path){
 const id=s.harvestActive?.[path[0]]
 const progress=s.harvest?.[id]
 if(!progress)return
 progress.status='lost'
 delete s.harvestActive[path[0]]
}
