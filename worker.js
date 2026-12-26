import {serveTerrain} from './mars/terrain-delivery.mjs'
import {createEmptyWorld,command,advance,quota,reserved,rushOffer} from './sim.mjs'
import {experience} from './progression.mjs'
const key='mm:green-mars:district-2'
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const json=(data,status=200)=>Response.json(data,{status,headers})
// Continue from a committed checkpoint even if the initiating browser leaves.
// Stop on contention: another request advanced the revision or edited the world.
// Bound background work independently of elapsed offline time.
async function continueReplay(sql,s,rev,target,budget){
 for(let i=0;i<24&&s.now<Math.floor(target/1000);i++){
  await new Promise(resolve=>setTimeout(resolve,0))
  advance(s,target,budget)
  const result=await sql('UPDATE rooms SET data=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(s),key,rev++).run()
  if(!result.meta.changes)return
 }
}
export default {async fetch(req,env,ctx){
 const url=new URL(req.url)
 if(url.pathname.startsWith('/terrain/'))return serveTerrain(req,env.TERRAIN)
 if(url.pathname==='/app.js')return new Response(sceneSource,{headers:{...headers,'Content-Type':'text/javascript;charset=utf-8'}})
 if(url.pathname!=='/world')return new Response(page,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}})
 const token=req.headers.get('X-Player')
 if(!/^[a-f0-9-]{36}$/.test(token)||!['POST','GET'].includes(req.method))return json({},400)
 const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),n=>n.toString(16).padStart(2,'0')).join('')
 let op
 if(req.method==='POST'){
  if(req.headers.get('Content-Type')!=='application/json'||req.headers.get('Sec-Fetch-Site')==='cross-site')return json({},403)
  const raw=await req.text()
  if(raw.length>2048)return json({},413)
  try{op=JSON.parse(raw)}catch{return json({},400)}
  if(!op||typeof op.action!=='string')return json({},400)
 }
 const sql=(q,...args)=>env.DB.prepare(q).bind(...args)
 for(let i=0;i<6;i++){
  const row=await sql('SELECT rev,data FROM rooms WHERE id=?',key).first()
  const now=Date.now(),s=row?JSON.parse(row.data):createEmptyWorld(now)
  const start=s.now
  // Preserve the existing work cap for large districts. A starter line
  // can process an hour per request. Fixed points cost no extra ticks.
  const size=Object.keys(s.structures).length+s.belts.length+s.workers.length
  const budget=Math.max(600,Math.min(3600,Math.floor(57600/size)))
  advance(s,now,budget)
  const catching=s.now<Math.floor(now/1000)
  const error=!catching&&op?command(s,op,id):null
  if(!row||start!==s.now||(op&&!error)){
   const data=JSON.stringify(s)
   const result=row?await sql('UPDATE rooms SET data=?,rev=rev+1 WHERE id=? AND rev=?',data,key,row.rev).run():
    await sql('INSERT OR IGNORE INTO rooms (id,rev,data) VALUES (?,0,?)',key,data).run()
   if(!result.meta.changes)continue
  }
  if(catching){
   if(ctx?.waitUntil)ctx.waitUntil(continueReplay(sql,s,row.rev+1,now,budget))
   return json({catching:true,remaining:Math.floor(now/1000)-s.now,background:!!ctx?.waitUntil},202)
  }
  const {book,contracts,harvest,harvestActive,experience:xpLedger,buildCredits,...world}=s
  const mine=contracts.find(c=>c.id===id)
  const ahead=contracts.slice(0,mine?contracts.indexOf(mine):contracts.length).reduce((n,c)=>n+reserved(s,c),0)
  const order=mine&&book.contracts[mine.key]
  const signed=order&&{rush:!!mine.rush,deadline:order.deadline/1000,status:order.status,filled:order.delivered,extra:mine.extra,reward:order.reward,miss:order.advance+order.penalty}
  return json({...world,serverTime:now,error,progression:experience(s,id),firstHarvest:harvest?.[id]||null,signed,rush:mine?null:rushOffer(s,id),offer:quota(s,id),me:book.operators[id]||{debt:0,credit:10},pledge:mine?.goal||0,ahead})
 }
 return json({},503)
}}
