import {terrain,types,valid} from './world.mjs'

const reachable=new Set(['0,0']),queue=['0,0']
for(let i=0;i<queue.length;i++)for(const k of terrain[queue[i]].neighbors)if(!reachable.has(k)){reachable.add(k);queue.push(k)}
export function inputSlot(b,item){
 if(!b||b.removing)return
 const spec=types[b.type]
 if(item===spec.input)return 'input'
 if(item===spec.second)return 'second'
}
export function occupied(s,k){
 return s.structures[k]?.type||(s.belts.some(l=>l.path.slice(1,-1).includes(k))?'belt':null)
}
// Same rules in map preview and authoritative server; no state mutation.
export function checkPlan(s,op){
 const reject=error=>({error})
 const cells=op.cells
 if(!Array.isArray(cells)||!cells.length||cells.length>40||new Set(cells).size!==cells.length)return reject('Choose 1–40 distinct sites')
 const remove=op.action==='remove'
 if(!remove&&(op.action!=='build'||typeof op.type!=='string'||!Object.hasOwn(types,op.type)))return reject('Unknown plan')
 const wire=!remove&&op.type==='belt'
 if((remove||(!wire&&op.type!=='road'))&&cells.length!==1)return reject('Choose one site')
 if(wire&&cells.length<2)return reject('Connect a producer to a matching input')
 const bill=remove?0:types[op.type].cost*(cells.length-Number(wire))
 if(bill>s.stock)return reject('Not enough alloy · salvage a building')
 const start=cells[0],end=cells.at(-1)
 if(wire){
  const a=s.structures[start],b=s.structures[end],item=types[a?.type]?.output
  const buildingAt=k=>s.plans.find(p=>p.k===k&&!p.remove&&!p.path)
  const pendingStart=buildingAt(start),pendingEnd=buildingAt(end)
  if(!a&&pendingStart&&types[pendingStart.type]?.output)return reject('Wait for '+types[pendingStart.type].label+' to finish building')
  if(!b&&pendingEnd&&item&&inputSlot({type:pendingEnd.type},item))return reject('Wait for '+types[pendingEnd.type].label+' to finish building')
  if(!item||a.removing||!inputSlot(b,item)||a.type===b.type)return reject('Connect a producer to a matching input')
  if(s.belts.some(l=>l.path[0]===start))return reject('Output already connected')
 }
 let target
 for(const [i,k] of cells.entries()){
  if(!valid(k)||!reachable.has(k))return reject('Choose reachable land')
  if(i&&!terrain[cells[i-1]].neighbors.includes(k))return reject('Follow adjacent tiles')
  if(s.plans.some(p=>p.k===k||p.path?.includes(k)))return reject('Work already scheduled')
  if(wire&&(k===start||k===end))continue
  target=occupied(s,k)
  if(remove?!target:target)return reject(remove?'Nothing to remove':'Site occupied')
 }
 return {bill,wire,remove,target,start}
}
