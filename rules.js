export const tiles={},hub='0,1',dirs=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]]
for(let r=-7;r<=7;r++)for(let q=-7;q<=7;q++){
 const radius=Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))
 if(radius>7)continue
 const seed=Math.abs(q*71+r*43+q*r*13)
 const key=q+','+r
 tiles[key]={q,r,x:Math.sqrt(3)*(q+r*.5),z:r*1.5,seed,tree:radius>=5&&seed%5===1}
}
const deposits=[['dust','-3,1','-4,1','-3,0','5,-5','4,-5','-1,5','0,5'],
 ['soap','3,-2','4,-2','3,-3','-5,4','-5,5','3,3'],
 ['plate','-1,-2','-1,-3','0,-3','-6,3','4,1','5,1']]
for(const [kind,...keys] of deposits)for(const k of keys)Object.assign(tiles[k],{kind,tree:false})
for(const [kind,...keys] of [['water','3,0','2,2','-4,-1','5,-4'],['veg','-2,3','3,2','-5,2','2,-5']])
 for(const k of keys)Object.assign(tiles[k],{kind,tree:false})

export const items={dust:'Scrap',part:'Components',plate:'Dirty plates',water:'Water',soap:'Soap',gel:'Detergent',clean:'Clean plates',veg:'Produce',meal:'Meals',order:'Orders'}
export const labels={hub:'Depot',dust:'Vacuum',press:'Press',power:'Dynamo',water:'Pump',soap:'Mop',plate:'Dish rack',mix:'Mixer',wash:'Washer',veg:'Picker',cook:'Stove',serve:'Plater'}
export const period=420,capacity=4
// Costs are paid from depot stock. Scrap remains available by hand at every stage.
export const plans={
 dust:{price:3,stage:0,draw:1,ticks:5,out:'dust',needs:[]},
 press:{price:3,stage:1,draw:1,ticks:4,out:'part',needs:['dust']},
 power:{price:4,stage:0,draw:0},
 water:{price:1,stage:2,draw:1,ticks:3,out:'water',needs:[]},
 soap:{price:1,stage:2,draw:1,ticks:5,out:'soap',needs:[]},
 plate:{price:1,stage:2,draw:1,ticks:5,out:'plate',needs:[]},
 mix:{price:2,stage:2,draw:1,ticks:4,out:'gel',needs:['water','soap']},
 wash:{price:2,stage:2,draw:2,ticks:5,out:'clean',needs:['gel','plate']},
 veg:{price:1,stage:3,draw:1,ticks:5,out:'veg',needs:[]},
 cook:{price:2,stage:3,draw:2,ticks:5,out:'meal',needs:['water','veg']},
 serve:{price:2,stage:3,draw:1,ticks:4,out:'order',needs:['meal','clean']}
}
export const milestones=[
 ['recovered',1,'Deliver scrap','Press'],
 ['made',4,'Deliver components','Pumps, mops, racks, mixers and washers'],
 ['shipped',5,'Ship clean plates','Pickers, stoves and platers'],
 ['orders',10,'Deliver orders','Automatic belt splitting'],
 ['rate',30,'Orders per minute','Express dispatch']
]
export const stage=s=>s.orders>=10?4:s.shipped>=5?3:s.made>=4?2:s.recovered?1:0
export const valid=k=>typeof k==='string'&&Object.hasOwn(tiles,k)&&!tiles[k].tree
export function adjacent(a,b){
 if(!valid(a)||!valid(b))return false
 const p=tiles[a],q=tiles[b]
 return dirs.some(([x,y])=>q.q-p.q===x&&q.r-p.r===y)
}
export function fresh(time=Date.now()){
 return {version:4,players:{},time,step:0,parts:0,components:0,recovered:0,made:0,shipped:0,orders:0,rate:0,dispatch:[],tech:[],machines:{[hub]:'hub'},links:{},cargo:{},turn:{},bins:{},progress:{},paid:{},legacy:{},recent:{}}
}
export function migrate(old,now=Date.now()){
 if(old.version===4)return old
 if(old.version!==3)throw Error('Unsupported factory save. Original retained.')
 const s={...fresh(now),...structuredClone(old),version:4,time:now,recovered:1,made:4}
 for(const [k,type] of Object.entries(s.machines)){
  if(type==='wash')s.legacy[k]=true
  if(type!=='hub')s.paid[k]=['parts',type==='wash'?5:type==='power'?4:3]
 }
 return s
}
export function power(s){
 let load=0,cap=3
 for(const type of Object.values(s.machines)){
  load+=plans[type]?.draw||0
  if(type==='power')cap+=8
 }
 return [load,cap]
}
export function recipe(s,k){
 const t=s.machines[k],p=plans[t]
 if(!p?.out)return
 const fast=s.express||(!p.needs.length&&s.tech.includes(0))||(t==='wash'&&s.tech.includes(2))
 return {...p,needs:s.legacy[k]?['soap','plate']:p.needs,ticks:Math.ceil(p.ticks/(fast?2:1))}
}
const accepts={dust:'parts',part:'components',clean:'shipped',order:'orders'}
export function blockage(s,k,item){
 if(k===hub)return accepts[item]?'':'Depot rejects '+items[item]
 if(!s.machines[k])return s.cargo[k]?'Belt backed up':''
 if(!recipe(s,k)?.needs.includes(item))return labels[s.machines[k]]+' rejects '+items[item]
 return s.bins[k]?.[item]>=capacity?items[item]+' input full':''
}
export function destination(s,k){
 const out=s.links[k]||[]
 for(let i=0;i<out.length;i++){
  const j=out[((s.turn[k]||0)+i)%out.length]
  if(!blockage(s,j,s.cargo[k]))return j
 }
}
export function status(s,k){
 const [load,cap]=power(s)
 if(s.machines[k]==='power')return 'Supplying 8 power'
 if(load>cap)return 'Overloaded · build a dynamo'
 if(k===hub)return 'Receiving scrap, components, clean plates and orders'
 const p=recipe(s,k)
 if(s.cargo[k]){
  if(!s.links[k])return 'Output full · connect a belt'
  if(!destination(s,k))return 'Blocked · '+blockage(s,s.links[k][0],s.cargo[k])
  return 'Sending '+items[s.cargo[k]]
 }
 if(!p)return s.links[k]?'Waiting for cargo':'Open floor'
 const missing=p.needs.filter(i=>!s.bins[k]?.[i])
 if(missing.length)return 'Needs '+missing.map(i=>items[i]).join(' + ')
 return 'Running'
}
function tick(s){
 s.step++
 while(s.dispatch.length&&(s.step-s.dispatch[0])*period>=60000)s.dispatch.shift()
 s.rate=s.dispatch.length
 if(s.rate>=30)s.express=true
 const [load,cap]=power(s)
 if(load>cap)return
 for(const [k,item] of Object.entries(s.cargo)){
  const next=destination(s,k)
  if(!next)continue
  if(next===hub){
   s[accepts[item]]++
   if(item==='dust')s.recovered++
   if(item==='part')s.made++
   if(item==='order')s.dispatch.push(s.step)
  }else if(s.machines[next]){
   const bin=s.bins[next]??={}
   bin[item]=(bin[item]||0)+1
  }else s.cargo[next]=item
  delete s.cargo[k]
  s.turn[k]=(s.links[k].indexOf(next)+1)%s.links[k].length
 }
 for(const k of Object.keys(s.machines)){
  const r=recipe(s,k)
  if(!r||s.cargo[k]||r.needs.some(i=>!s.bins[k]?.[i]))continue
  s.progress[k]=(s.progress[k]||0)+1
  if(s.progress[k]<r.ticks)continue
  for(const i of r.needs)s.bins[k][i]--
  s.progress[k]=0
  s.cargo[k]=r.out
 }
}
export function advance(s,now){
 const ticks=Math.max(0,Math.floor((now-s.time)/period))
 for(let i=0;i<Math.min(240,ticks);i++)tick(s)
 s.time+=ticks*period
}
export const currency=t=>plans[t].stage<2?'parts':'components'
export function priceLabel(t){
 const n=plans[t].price
 return n+(currency(t)==='parts'?' scrap':n===1?' part':' parts')
}
export function beltError(s,p){
 if(!Array.isArray(p)||p.length<2)return 'Missing endpoint · drag to a second tile'
 if(p.length>100||new Set(p).size!==p.length)return 'Use a continuous route without loops'
 if(!valid(p[0]))return 'Choose an accessible starting tile'
 if(p[0]===hub||s.machines[p[0]]==='power')return 'No belt output at '+p[0]
 for(let i=1;i<p.length;i++){
  const k=p[i]
  if(!adjacent(p[i-1],k))return 'Route around obstacles · gap after '+p[i-1]
  if(!s.machines[k])continue
  const name=labels[s.machines[k]]+' ('+k+')'
  if(i<p.length-1)return 'Route blocked by '+name+' · drag around it'
  if(k!==hub&&!recipe(s,k)?.needs.length)return name+' cannot receive a belt'
 }
}

// Preserve hand-drawn paths. Only suggest a short bypass for an occupied
// intermediate tile, never crossing another belt or changing the destination.
export function previewBelt(s,path,end){
 if(!valid(end))return {error:'Missing endpoint · release on a clear tile or input'}
 if(path.at(-1)!==end)return {error:'Route interrupted before ('+end+') · drag around obstacles'}
 const error=beltError(s,path)
 if(!error)return {path}
 const start=path[0]
 if(!path.slice(1,-1).some(k=>s.machines[k]))return {error}
 const seen=new Set([start,...Object.keys(s.links),...Object.values(s.links).flat(),...Object.keys(s.cargo)])
 const queue=[[start]]
 for(const route of queue){
  if(route.length>=Math.min(path.length+2,100))continue
  const {q,r}=tiles[route.at(-1)]
  for(const [x,y] of dirs){
   const k=(q+x)+','+(r+y)
   if(k===end){
    const candidate=[...route,k]
    return beltError(s,candidate)?{error}:{path:candidate,detour:true}
   }
   if(!valid(k)||seen.has(k)||s.machines[k])continue
   seen.add(k)
   queue.push([...route,k])
  }
 }
 return {error}
}
export function apply(s,m,now){
 advance(s,now)
 const {op,k}=m
 if(!op)return
 if(op==='belt'){
  const p=m.path
  const error=beltError(s,p)
  if(error)return error
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],old=s.links[a]||[]
   s.links[a]=(stage(s)>=4||s.tech.includes(1))&&!m.replace?[...new Set([...old,b])].slice(-2):[b]
   if(s.links[b]?.includes(a)){
    s.links[b]=s.links[b].filter(x=>x!==a)
    if(!s.links[b].length)delete s.links[b]
   }
  }
  return
 }
 if(!valid(k)||k===hub)return 'Choose a clear tile'
 if(op==='gather'){
  if(tiles[k].kind!=='dust')return 'Tap orange scrap'
  s.parts++;return
 }
 if(op==='remove'){
  if(m.expected!==s.machines[k])return 'Tile changed · inspect again'
  if(s.paid[k]){const [key,count]=s.paid[k];s[key]+=count}
  for(const field of ['machines','bins','links','turn','cargo','progress','paid','legacy'])delete s[field][k]
  for(const a in s.links)if(s.links[a].includes(k)){
   s.links[a]=s.links[a].filter(x=>x!==k);if(!s.links[a].length)delete s.links[a]
  }
  return
 }
 if(op==='build'){
  const t=m.type
  if(typeof t!=='string'||!Object.hasOwn(plans,t))return 'Unknown machine'
  const plan=plans[t],wallet=currency(t)
  if(stage(s)<plan.stage)return 'Complete the previous delivery first'
  if(s.machines[k])return 'Tile occupied'
  if(plan.needs?.length===0?tiles[k].kind!==t:tiles[k].kind)return 'Choose a matching tile'
  if(s[wallet]<plan.price)return 'Need '+priceLabel(t)
  if((s.links[k]||s.cargo[k]||Object.values(s.links).some(p=>p.includes(k)))&&!plan.needs?.length)return 'Clear the belt first'
  if(s.cargo[k]&&!plan.needs.includes(s.cargo[k]))return 'Incompatible cargo on this tile'
  if(s.cargo[k]){s.bins[k]={[s.cargo[k]]:1};delete s.cargo[k]}
  s[wallet]-=plan.price;s.paid[k]=[wallet,plan.price];s.machines[k]=t
 }
}
