import {types,capacity} from './world.mjs'

const chain=['farm','mill','oven','garden','grill','port']
const ingredient={wheat:'wheat',flour:'flour',bun:'buns',tomato:'tomatoes',burger:'burgers'}
export function contractProgress(s){
 const total=s.pledge||s.offer
 const loaded=s.signed?.filled??Math.min(total,Math.max(0,s.delivered-s.ahead))
 return {total,loaded,remaining:total-loaded,signed:!!s.pledge,earlier:Math.max(0,s.ahead-s.delivered),canSign:s.due-s.now>=45}
}
// A snapshot of actual queue and buffer states, not a probability or simulated arrival promise.
export function productionReport(s){
 const operating=Object.entries(s.structures).filter(([,b])=>!b.removing)
 const queued=t=>s.plans.filter(p=>p.type===t&&!p.remove).length
 const rows=chain.map(type=>{
  const machines=operating.filter(([,b])=>b.type===type),spec=types[type]
  const waiting=machines.filter(([,b])=>spec.output&&b.output<capacity(type)&&((spec.input&&!b.input)||(spec.second&&!b.second)))
  const blocked=machines.filter(([,b])=>spec.output&&b.output>=capacity(type))
  const active=spec.output?machines.length-waiting.length-blocked.length:0
  return {type,count:machines.length,queued:queued(type),active,waiting:waiting.length,blocked:blocked.length,output:machines.reduce((n,[,b])=>n+b.output,0),waitingKey:waiting[0]?.[0],blockedKey:blocked[0]?.[0],missing:spec.input&&waiting.some(([,b])=>!b.input)?spec.input:spec.second&&waiting.some(([,b])=>!b.second)?spec.second:null}
 })
 const crew={total:s.workers.length,hauling:s.workers.filter(w=>['pickup','haul'].includes(w.job?.kind)).length,building:s.workers.filter(w=>['build','remove','wire'].includes(w.job?.kind)).length,idle:s.workers.filter(w=>!w.job).length}
 const missing=rows.find(r=>!r.count&&!r.queued)||rows.find(r=>!r.count)
 let focus
 if(missing){
  focus=missing.queued?{title:types[missing.type].label+' under construction',detail:'A worker must finish the queued site before this stage can run.',key:s.plans.find(p=>p.type===missing.type&&!p.remove)?.k}:{title:'Missing '+types[missing.type].label.toLowerCase(),detail:'Build '+(missing.type==='farm'?'a wheat field':missing.type==='garden'?'a tomato bed':missing.type==='port'?'a spaceport':'a '+types[missing.type].label.toLowerCase())+' to complete the food chain.',build:missing.type}
 }else{
  // Packed output is a concrete transport constraint only if a downstream
  // receiver can accept cargo. Otherwise report the downstream stage instead.
  const congested=[...rows].reverse().find(r=>{
   if(!r.blocked)return false
   const item=types[r.type].output
   return operating.some(([,b])=>b.type!==r.type&&(types[b.type].input===item||types[b.type].second===item)&&(b.type==='port'||b[types[b.type].second===item?'second':'input']<capacity(b.type)))
  })
  const starved=[...rows].reverse().find(r=>r.waiting&&r.waiting===r.count)
  if(congested)focus={title:types[congested.type].label+' output backed up',detail:'Full output and downstream space available. Inspect transport; a compatible conveyor or shorter road route can help.',key:congested.blockedKey}
  else if(starved)focus={title:types[starved.type].label+' waiting for '+ingredient[starved.missing],detail:'Inspect its input and upstream supply. A delivery may already be on the way.',key:starved.waitingKey}
  else focus={title:'Food chain connected',detail:'No fully stopped stage or missing building in this snapshot. Watch the loaded cargo and deadline.'}
 }
 return {rows,crew,focus,contract:contractProgress(s)}
}
export function stageLabel(r){
 if(!r.count)return r.queued?'Under construction':'Not built'
 if(r.type==='port')return r.count+' loading '+(r.count===1?'site':'sites')
 return r.active+' running · '+r.waiting+' waiting · '+r.blocked+' full'+(r.queued?' · '+r.queued+' queued':'')
}
