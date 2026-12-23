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
export const labels={dust:'Vacuum',soap:'Mop',plate:'Dish rack',wash:'Washer',power:'Dynamo',hub:'Depot'}
export const cost={dust:3,soap:3,plate:3,wash:5,power:4}
export const tech=[['Twin rotors',4,'Double extraction speed'],['Flow control',8,'Draw a second output to split a line'],['Steam wash',12,'Double washer speed']]
export const valid=k=>typeof k==='string'&&Object.hasOwn(tiles,k)&&!tiles[k].tree
export function adjacent(a,b){
 if(!valid(a)||!valid(b))return false
 const p=tiles[a],q=tiles[b]
 return dirs.some(([x,y])=>q.q-p.q===x&&q.r-p.r===y)
}
export function fresh(time=Date.now()){
 return {version:3,players:{},time,step:0,parts:0,shipped:0,science:0,tech:[],machines:{[hub]:'hub'},links:{},cargo:{},turn:{},bins:{}}
}
export function power(s){
 const m=Object.values(s.machines)
 return [m.reduce((n,t)=>n+(t==='wash'?2:t==='power'||t==='hub'?0:1),0),3+6*m.filter(t=>t==='power').length]
}
export const period=420
function receive(s,k,item){
 const m=s.machines[k]
 if(k===hub){
  if(item==='dust'){s.parts++;return true}
  if(item==='clean'){s.shipped++;s.science++;return true}
  return false
 }
 if(m==='wash'&&['soap','plate'].includes(item)){
  const bin=s.bins[k]??={soap:0,plate:0}
  if(bin[item]>=5)return false
  bin[item]++;return true
 }
 if(m||s.cargo[k])return false
 s.cargo[k]=item;return true
}
function tick(s){
 s.step++
 const [load,capacity]=power(s)
 if(load>capacity)return
 // Snapshot occupied cells so each item moves at most one hex per tick.
 for(const [k,item] of Object.entries(s.cargo)){
  const out=s.links[k]
  if(!out)continue
  for(let n=0;n<out.length;n++){
   const j=((s.turn[k]||0)+n)%out.length
   if(receive(s,out[j],item)){
    delete s.cargo[k];s.turn[k]=(j+1)%out.length;break
   }
  }
 }
 for(const [k,type] of Object.entries(s.machines)){
  if(s.cargo[k]||type==='hub'||type==='power')continue
  if(type==='wash'){
   const bin=s.bins[k]
   if(bin?.soap&&bin.plate&&s.step%(s.tech.includes(2)?2:4)===0){
    bin.soap--;bin.plate--;s.cargo[k]='clean'
   }
  }else if(s.step%(s.tech.includes(0)?3:6)===0)s.cargo[k]=type
 }
}
export function advance(s,now){
 const ticks=Math.max(0,Math.floor((now-s.time)/period))
 for(let i=0;i<Math.min(240,ticks);i++)tick(s)
 s.time+=ticks*period
}
export function apply(s,m,now){
 advance(s,now)
 const {op,k}=m
 if(!op)return
 if(op==='tech'){
  const i=m.i
  if(!Number.isInteger(i)||!tech[i]||s.tech.includes(i))return 'Already researched'
  if(s.science<tech[i][1])return 'Ship more clean plates first'
  s.science-=tech[i][1];s.tech.push(i);return
 }
 if(op==='belt'){
  const p=m.path
  if(!Array.isArray(p)||p.length<2||p.length>100||!p.every(valid))return 'Drag through open cells'
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i]
   if(!adjacent(a,b)||a===hub||s.machines[a]==='power'||(s.machines[b]&&!['wash','hub'].includes(s.machines[b])))return 'Route around obstacles and collectors'
   if(i<p.length-1&&s.machines[b])return 'End the line at the machine'
  }
  for(let i=1;i<p.length;i++){
   const a=p[i-1],b=p[i],old=s.links[a]||[]
   s.links[a]=s.tech.includes(1)&&old.length&&!old.includes(b)?[old[0],b]:[b]
   if(s.links[b]?.includes(a)){
    s.links[b]=s.links[b].filter(x=>x!==a)
    if(!s.links[b].length)delete s.links[b]
   }
  }
  return
 }
 if(!valid(k)||k===hub)return 'Choose an open floor tile'
 if(op==='gather'){
  if(tiles[k].kind!=='dust'||s.machines[k])return 'Tap a loose pile of copper scrap'
  s.parts++;return
 }
 if(op==='remove'){
  s.parts+=cost[s.machines[k]]||0
  for(const field of ['machines','bins','links','turn','cargo'])delete s[field][k]
  for(const a in s.links)if(s.links[a].includes(k)){
   s.links[a]=s.links[a].filter(x=>x!==k);if(!s.links[a].length)delete s.links[a]
  }
  return
 }
 if(op==='build'){
  const t=m.type
  if(!Object.hasOwn(cost,t)||typeof t!=='string')return 'Unknown machine'
  if(s.machines[k]||s.links[k]||s.cargo[k])return 'Clear the tile first'
  if(['dust','plate','soap'].includes(t)?tiles[k].kind!==t:tiles[k].kind)return 'Choose a matching tile'
  if(s.parts<cost[t])return 'Gather more copper scrap'
  s.parts-=cost[t];s.machines[k]=t
 }
}
