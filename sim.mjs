import {terrain,types,valid,duration,capacity} from './world.mjs'
import * as fleet from './mars/simulation.mjs'
function belt(path){return {path,items:[]}}
function slot(b,item){
 if(!b||b.removing)return
 const spec=types[b.type]
 if(item===spec.input)return 'input'
 if(item===spec.second)return 'second'
}
function receive(s,k,item){
 const b=s.structures[k],field=slot(b,item)
 if(!field)return
 if(b.type==='port'){s.delivered++;allocate(s)}
 else if(b[field]<capacity(b.type))b[field]++
}
function allocate(s){
 let left=s.delivered
 for(const c of s.contracts){
  const n=Math.min(left,c.goal),delta=n-s.book.contracts[c.key].delivered
  if(delta>0)fleet.deliver(s.book,c.id,c.key,c.key+'-'+n,delta)
  left-=n
 }
}
function incoming(s,k,item){
 return s.workers.filter(w=>w.job?.to===k&&w.job.item===item).length+
 s.belts.reduce((n,b)=>n+(b.path.at(-1)===k?b.items.filter(i=>i.item===item).length:0),0)
}
export function quota(s,id){return Math.max(3,Math.round((s.due-s.now)/15))+Math.min(3,s.book.operators[id]?.debt||0)}

function structure(type){return {type,second:0,input:0,output:0,progress:0}}
function worker(id,k){return {id,k,job:null}}
export function create(now=Date.now()){
 return {now:Math.floor(now/1000),epoch:Math.floor(now/1000),fleet:1,due:Math.floor(now/1000)+180,
  structures:{'-2,0':structure('farm'),'-2,1':structure('garden'),'0,-2':structure('mill'),'2,-2':structure('oven'),'1,2':structure('port'),'2,0':structure('storage'),'-2,3':structure('garage'),'-1,3':structure('farm'),'3,-4':structure('garden')},
  belts:[belt(['-2,0','-1,-1','0,-2']),belt(['0,-2','1,-2','2,-2'])],
  workers:[worker(1,'-1,1'),worker(2,'1,1'),worker(3,'0,0'),worker(4,'-2,3')],next:5,plans:[],stock:52,delivered:0,
  book:fleet.freshRegion(Math.floor(now/1000)*1000),
  sent:0,contracts:[],log:[],rev:0}
}
export function cost(s,a,b){
 return s.structures[b]?.type==='road'?1:2
}
// Shortest travel time over the six walkable edges. A bot reserves its cargo
// on departure, then picks it up and delivers it at the end of each leg.
export function route(s,start,end){
 if(start===end)return [start]
 const dist={[start]:0},prev={},buckets=[[start]]
 for(let d=0;d<buckets.length;d++){
  for(const a of buckets[d]||[]){
   if(dist[a]!==d)continue
   if(a===end){
    const path=[end]
    while(path[0]!==start)path.unshift(prev[path[0]])
    return path
   }
   for(const b of terrain[a].neighbors){
    const n=d+cost(s,a,b)
    if((dist[b]??Infinity)<=n)continue
    dist[b]=n;prev[b]=a;(buckets[n]??=[]).push(b)
   }
  }
 }
}
function distance(a,b){
 const q=terrain[a].q-terrain[b].q,r=terrain[a].r-terrain[b].r
 return Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
}
function move(s,w,job,path){
 job.start=s.now;job.path=path;job.times=[s.now]
 for(let i=1;i<path.length;i++)job.times.push(job.times.at(-1)+cost(s,path[i-1],path[i]))
 job.arrive=job.times.at(-1);job.finish=job.arrive+(job.work||1);w.job=job
}
function assign(s,w){
 const plan=s.plans.find(p=>!p.bot)
 if(plan){
  const path=route(s,w.k,plan.k)
  if(path){
   plan.bot=w.id
   move(s,w,{kind:plan.remove?'remove':'build',to:plan.k,work:plan.type==='road'?1:Math.ceil((plan.remove?fleet.DISMANTLE_MS:fleet.BUILD_MS)/1000)},path)
   return
  }
 }
 const list=Object.entries(s.structures)
 let best
 for(const [a,src] of list){
  if(!src.output||src.removing||s.belts.some(l=>l.path[0]===a))continue
  const item=types[src.type].output
  const assigned=s.workers.filter(v=>v.job?.kind==='pickup'&&v.job.from===a).length
  if(assigned>=src.output)continue
  for(const [b,dst] of list){
   const f=slot(dst,item)
   if(!f||src.type===dst.type)continue
   const count=dst[f]+incoming(s,b,item)
   if(count>=capacity(dst.type))continue
   const priority=distance(w.k,a)+distance(a,b)+count*2+(item==='burger'?-2:dst.type==='storage'?8:0)
   if(!best||priority<best.priority)best={priority,from:a,to:b,item}
  }
 }
 if(best){
  const path=route(s,w.k,best.from)
  if(path)move(s,w,{...best,kind:'pickup'},path)
 }
}
function complete(s,w){
 const j=w.job;w.k=j.path.at(-1);w.job=null
 const dst=s.structures[j.to]
 if(j.kind==='pickup'){
  const src=s.structures[j.from]
  if(!src?.output||types[src.type].output!==j.item||!slot(dst,j.item))return
  const path=route(s,w.k,j.to)
  if(!path)return
  src.output--;move(s,w,{kind:'haul',item:j.item,to:j.to},path)
 }else if(j.kind==='haul'){
  receive(s,j.to,j.item)
  w.happy=s.now+2
 }else if(j.kind==='wire'){
  const p=s.plans.find(p=>p.bot===w.id)
  s.plans.splice(s.plans.indexOf(p),1)
  s.belts.push(belt(p.path))
  s.rev++
 }else{
  const p=s.plans.find(p=>p.k===w.k&&p.bot===w.id)
  if(!p)return
  s.plans.splice(s.plans.indexOf(p),1)
  if(p.remove){
   s.belts=s.belts.filter(l=>{
    if(!l.path.includes(p.k))return true
    s.stock+=2*(l.path.length-1)
    return false
   })
   delete s.structures[p.k];if(p.type!=='belt')s.stock+=types[p.type].cost
  }else if(p.path){
   s.plans.push(p);move(s,w,{kind:'wire',to:p.path.at(-1)},p.path);return
  }else s.structures[p.k]=structure(p.type)
  w.happy=s.now+3
  s.rev++
 }
}
function launch(s){
 const shipped=s.delivered
 for(const c of s.contracts){
  const l=s.book.operators[c.id],filled=s.book.contracts[c.key].delivered
  if(filled===c.goal)l.debt=Math.max(0,l.debt-c.extra)
  l.last={fleet:s.fleet,goal:c.goal,filled}
 }
 s.book.contracts={};s.book.accepted={}
 s.log.unshift({fleet:s.fleet,shipped});s.log.length=Math.min(5,s.log.length)
 s.sent+=shipped;s.stock=Math.min(500,s.stock+shipped);s.delivered=0;s.contracts=[];s.fleet++;s.due+=180
}
function step(s){
 s.now++
 while(!fleet.advance(s.book,s.now*1000).caughtUp){}
 if(s.now>=s.due)launch(s)
 for(const l of s.belts){
  const a=l.path[0],k=l.path.at(-1),src=s.structures[a],dst=s.structures[k]
  while(l.items[0]?.end<=s.now)receive(s,k,l.items.shift().item)
  const item=types[src.type].output,f=slot(dst,item)
  if(f&&!src.removing&&src.output>s.workers.filter(w=>w.job?.from===a).length&&dst[f]+incoming(s,k,item)<capacity(dst.type)){
   src.output--;l.items.push({item,start:s.now,end:s.now+2*(l.path.length-1)})
  }
 }
 for(const [k,b] of Object.entries(s.structures)){
  const spec=types[b.type]
  if(!spec.output||b.removing||b.output>=capacity(b.type)||(spec.second&&!b.second)||(spec.input&&!b.input))continue
  if(++b.progress>=duration(k,b.type)){
   if(spec.input)b.input--;if(spec.second)b.second--
   b.output++;b.progress=0
  }
 }
 for(const w of s.workers)if(w.job&&w.job.finish<=s.now)complete(s,w)
 const total=3+Object.values(s.structures).filter(b=>b.type==='garage').length
 while(s.workers.length<total)s.workers.push(worker(s.next++,Object.keys(s.structures).find(k=>s.structures[k].type==='garage')))
 if(s.workers.length>total){
  const i=s.workers.findIndex(w=>!w.job&&w.id>3)
  if(i>=0)s.workers.splice(i,1)
  else if(!s.workers.at(-1).job)s.workers.pop()
 }
 for(let i=0;i<Math.min(total,s.workers.length);i++)if(!s.workers[i].job)assign(s,s.workers[i])

}
export function advance(s,now){
 const end=Math.floor(now/1000)
 while(s.now<end)step(s)
}
export function command(s,op,id){
 if(op.action==='pledge'){
  if(s.contracts.some(c=>c.id===id))return 'Already signed for this fleet'
  if(s.due-s.now<45)return 'Next flight opens shortly'
  if(!s.book.operators[id])fleet.addOperator(s.book,id)
  const goal=quota(s,id),key=s.fleet+'-'+s.contracts.length
  fleet.issue(s.book,{id:key,amount:goal,deadline:s.due*1000,advance:2,penalty:3,reward:8})
  fleet.accept(s.book,id,key)
  s.contracts.push({id,key,goal,extra:Math.min(3,s.book.operators[id].debt)});allocate(s);return
 }
 const cells=op.cells
 if(!Array.isArray(cells)||!cells.length||cells.length>40||new Set(cells).size!==cells.length)return 'Choose a site'
 const remove=op.action==='remove'
 if(!remove&&(op.action!=='build'||typeof op.type!=='string'||!Object.hasOwn(types,op.type)))return 'Unknown plan'
 const wire=!remove&&op.type==='belt'
 if((remove||(!wire&&op.type!=='road'))&&cells.length!==1)return 'Choose one site'
 const bill=remove?0:types[op.type].cost*(cells.length-Number(wire))
 if(bill>s.stock)return 'Not enough alloy · salvage a building'
 const start=cells[0],end=cells.at(-1)
 if(wire){
  const a=s.structures[start],b=s.structures[end],item=types[a?.type]?.output
  if(!item||a.removing||!slot(b,item)||a.type===b.type)return 'Connect a producer to a matching input'
  if(s.belts.some(l=>l.path[0]===start))return 'Output already connected'
 }
 let target
 for(const [i,k] of cells.entries()){
  if(!valid(k)||!route(s,'0,0',k))return 'Choose reachable land'
  if(i&&!terrain[cells[i-1]].neighbors.includes(k))return 'Follow adjacent tiles'
  if(s.plans.some(p=>p.k===k||p.path?.includes(k)))return 'Work already scheduled'
  if(wire&&(k===start||k===end))continue
  const link=s.belts.find(l=>l.path.slice(1,-1).includes(k))
  target=s.structures[k]?.type||(link?'belt':null)
  if(remove?!target:target)return remove?'Nothing to remove':'Site occupied'
 }
 s.stock-=bill
 if(wire)s.plans.push({k:start,type:'belt',path:cells})
 else for(const k of cells){
  if(remove&&s.structures[k])s.structures[k].removing=true
  s.plans.push({k,type:remove?target:op.type,remove})
 }
 s.rev++
}
