import {terrain,types,duration,capacity} from './world.mjs'
import * as fleet from './mars/simulation.mjs'
import {inputSlot as slot,checkPlan} from './construction.mjs'
import {rememberFirstRoute,firstRouteConnected,firstRouteDelivered,firstRouteRemoved} from './first-harvest.mjs'
import {earn,rememberBuild,finishBuild} from './progression.mjs'
function belt(path){return {path,items:[]}}
function receive(s,k,item){
 const b=s.structures[k],field=slot(b,item)
 if(!field)return
 if(b.type==='port'){s.delivered++;allocate(s);return true}
 else if(b[field]<capacity(b.type)){b[field]++;return true}
}
// Missed rush cargo stays on board. Release only its unfilled reservation.
export function reserved(s,c){
 const order=s.book.contracts[c.key]
 return order.status==='missed'?order.delivered:c.goal
}
function allocate(s){
 let left=s.delivered
 for(const c of s.contracts){
  const n=Math.min(left,reserved(s,c)),delta=n-s.book.contracts[c.key].delivered
  if(delta>0)fleet.deliver(s.book,c.id,c.key,c.key+'-'+n,delta)
  left-=n
 }
}
function incoming(s,k,item){
 return s.workers.filter(w=>w.job?.to===k&&w.job.item===item).length+
 s.belts.reduce((n,b)=>n+(b.path.at(-1)===k?b.items.filter(i=>i.item===item).length:0),0)
}
export function quota(s,id){return Math.max(3,Math.round((s.due-s.now)/15))+Math.min(3,s.book.operators[id]?.debt||0)}

// Early loading windows repeat on the shared three-minute schedule.
export function rushOffer(s,id){
 const [lead,base]=s.fleet===1?[45,10]:[[60,14],[45,16],[30,18]][(s.fleet-2)%3]
 const closes=s.due-135
 if(s.now>=closes)return null
 const extra=Math.min(3,s.book.operators[id]?.debt||0)
 return {goal:base+extra,deadline:s.due-lead,closes,extra,advance:2,reward:20,penalty:8}
}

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
// The new shared planet starts with land and a small construction crew.
export function createEmptyWorld(now=Date.now()){
 const s=create(now)
 return {...s,structures:{},belts:[],workers:[worker(1,'-1,1'),worker(2,'1,1'),worker(3,'0,0')],next:4,stock:100}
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
// Assignment runs only after all completions and production for this tick.
// Index the stable topology and existing cargo reservations once, then update
// those reservations in worker order as each idle bot takes a new job.
function assignmentIndex(s){
 const list=Object.entries(s.structures),outgoing=new Set(s.belts.map(l=>l.path[0]))
 const picked=new Map(),reserved=new Map(),byItem=new Map()
 function reserve(k,item){
  let items=reserved.get(k)
  if(!items)reserved.set(k,items=new Map())
  items.set(item,(items.get(item)||0)+1)
 }
 for(const w of s.workers)if(w.job){
  const j=w.job;reserve(j.to,j.item)
  if(j.kind==='pickup')picked.set(j.from,(picked.get(j.from)||0)+1)
 }
 for(const l of s.belts)for(const i of l.items)reserve(l.path.at(-1),i.item)
 function consumers(item){
  if(!byItem.has(item)){
   const targets=new Map()
   for(const [k,dst] of list){
    const f=slot(dst,item)
    if(f)targets.set(k,{k,type:dst.type,count:dst[f]+(reserved.get(k)?.get(item)||0),capacity:capacity(dst.type),adjust:item==='burger'?-2:dst.type==='storage'?8:0})
   }
   byItem.set(item,targets)
  }
  return byItem.get(item)
 }
 const sources=[]
 for(const [k,src] of list){
  const remaining=src.output-(picked.get(k)||0)
  if(!src.output||src.removing||outgoing.has(k)||remaining<=0)continue
  const item=types[src.type].output,targets=[]
  for(const dst of consumers(item).values())if(dst.type!==src.type&&dst.count<dst.capacity)targets.push({dst,distance:distance(k,dst.k)})
  if(targets.length)sources.push({k,item,remaining,targets})
 }
 return {sources,reserveJob(j){
  const dst=byItem.get(j.item)?.get(j.to)
  if(dst)dst.count++
 }}
}
function assign(s,w,index){
 const plan=s.plans.find(p=>!p.bot)
 if(plan){
  const path=route(s,w.k,plan.k)
  if(path){
   plan.bot=w.id
   move(s,w,{kind:plan.remove?'remove':'build',to:plan.k,work:plan.type==='road'?1:Math.ceil((plan.remove?fleet.DISMANTLE_MS:fleet.BUILD_MS)/1000)},path)
   index?.reserveJob(w.job)
   return
  }
 }
 let best,source
 for(const src of index.sources){
  if(src.remaining<=0)continue
  const firstLeg=distance(w.k,src.k)
  for(const {dst,distance:secondLeg} of src.targets){
   if(dst.count>=dst.capacity)continue
   const priority=firstLeg+secondLeg+dst.count*2+dst.adjust
   if(!best||priority<best.priority){best={priority,from:src.k,to:dst.k,item:src.item};source=src}
  }
 }
 if(best){
  const path=route(s,w.k,best.from)
  if(path){
   move(s,w,{...best,kind:'pickup'},path)
   source.remaining--;index.reserveJob(w.job)
  }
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
  firstRouteConnected(s,p.path)
  finishBuild(s,p.k)
  s.rev++
 }else{
  const p=s.plans.find(p=>p.k===w.k&&p.bot===w.id)
  if(!p)return
  s.plans.splice(s.plans.indexOf(p),1)
  if(p.remove){
   s.belts=s.belts.filter(l=>{
    if(!l.path.includes(p.k))return true
    firstRouteRemoved(s,l.path)
    s.stock+=2*(l.path.length-1)
    return false
   })
   delete s.structures[p.k];if(p.type!=='belt')s.stock+=types[p.type].cost
  }else if(p.path){
   s.plans.push(p);move(s,w,{kind:'wire',to:p.path.at(-1)},p.path);return
  }else {s.structures[p.k]=structure(p.type);finishBuild(s,p.k)}
  w.happy=s.now+3
  s.rev++
 }
}
function launch(s){
 const shipped=s.delivered
 for(const c of s.contracts){
  const l=s.book.operators[c.id],filled=s.book.contracts[c.key].delivered
  if(filled===c.goal){earn(s,c.id,20);l.debt=Math.max(0,l.debt-c.extra)}
  l.last={fleet:s.fleet,goal:c.goal,filled}
  if(c.rush)l.last.rush=true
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
  while(l.items[0]?.end<=s.now){
   const {item}=l.items.shift()
   if(receive(s,k,item))firstRouteDelivered(s,l.path,item)
  }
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
 let assignments
 for(let i=0;i<Math.min(total,s.workers.length);i++)if(!s.workers[i].job)assign(s,s.workers[i],assignments??=assignmentIndex(s))

}
// A whole unchanged tick without pending work proves a fixed point. Only
// clocks and flight accounting can then change until the next command.
function stationary(s){
 if(s.plans.length||s.contracts.length||s.book.events.length||
    s.workers.some(w=>w.job)||s.belts.some(b=>b.items.length))return null
 return JSON.stringify([s.structures,s.workers,s.delivered])
}
export function advance(s,now,budget=Infinity){
 const end=Math.floor(now/1000)
 for(let i=0;s.now<end&&i<budget;i++){
  const before=end-s.now>60&&i%60===0?stationary(s):null
  step(s)
  if(before===null||before!==stationary(s))continue
  if(s.due<=end)launch(s) // settle any cargo already on board
  // Only the five latest empty flights are retained.
  const skip=Math.max(0,Math.floor((end-s.due)/180)+1-5)
  s.fleet+=skip;s.due+=180*skip
  while(s.due<=end)launch(s)
  s.now=end
  fleet.advance(s.book,end*1000)
 }

}
export function command(s,op,id){
 if(op.action==='pledge'){
  if(s.contracts.some(c=>c.id===id))return 'Already signed for this fleet'
  if(s.due-s.now<45)return 'Next flight opens shortly'
  const rush=op.kind==='rush'
  if(op.kind!==undefined&&!rush&&op.kind!=='standard')return 'Unknown contract'
  const terms=rush?rushOffer(s,id):{goal:quota(s,id),deadline:s.due,extra:Math.min(3,s.book.operators[id]?.debt||0),advance:2,penalty:3,reward:8}
  if(!terms||((rush||op.fleet!==undefined)&&op.fleet!==s.fleet)||
    ((rush||op.goal!==undefined)&&op.goal!==terms.goal)||
    ((rush||op.ahead!==undefined)&&op.ahead!==s.contracts.reduce((sum,c)=>sum+reserved(s,c),0)))return 'Manifest changed · review before signing'
  if(!s.book.operators[id])fleet.addOperator(s.book,id)
  const {goal,extra,deadline,advance,penalty,reward}=terms,key=s.fleet+'-'+s.contracts.length
  fleet.issue(s.book,{id:key,amount:goal,deadline:deadline*1000,advance,penalty,reward})
  fleet.accept(s.book,id,key)
  earn(s,id,10);s.contracts.push({id,key,goal,extra,...(rush?{rush:true}:{})});allocate(s);return
 }
 const cells=op.cells
 const {error,bill,wire,remove,target,start}=checkPlan(s,op)
 if(error)return error
 s.stock-=bill
 if(wire){
  s.plans.push({k:start,type:'belt',path:cells});rememberBuild(s,id,start,10)
  if(op.firstHarvest===true)rememberFirstRoute(s,id,cells)
 }
 else for(const k of cells){
  if(remove&&s.structures[k])s.structures[k].removing=true
  s.plans.push({k,type:remove?target:op.type,remove})
  if(!remove)rememberBuild(s,id,k,op.type==='road'?2:10)
 }
 s.rev++
}
