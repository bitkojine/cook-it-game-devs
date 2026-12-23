function apply(state,msg,now){
 const [,goal,A,B,S,H]=maps[state.i],tiles={}
 // GRID
 // ROUTE
 const links=state.links
 const elapsed=Math.max(0,now-state.time)/1000
 state.time=now
 state.clock+=elapsed*state.rate*(state.upgrade?1.65:1)
 const left=route(A,H),right=route(B,H),out=route(H,S)
 if(left&&right&&out){
   const delay=(Math.max(left.length,right.length)+out.length-2)/1.65
   while(state.n<goal && state.clock>=delay+2*state.sent){state.n++;state.sent++}
 }
 if(!msg.op)return
 if(msg.round!==state.round)return 'Island changed'
 if(msg.op==='next'&&state.n===goal){
   Object.assign(state,fresh(now),{round:state.round+1,i:(state.i+1)%maps.length,players:state.players})
   return
 }
 if(state.n>=goal)return
 if(msg.op==='boost'&&state.n>=3)state.upgrade=true
 if(msg.op==='speed')state.rate=msg.rate===2?2:1
 if(msg.op==='edit'){
  if(!Array.isArray(msg.patch)||msg.patch.length>37)return 'Invalid edit'
  let proposed={...links}
  for(const entry of msg.patch){
   if(!Array.isArray(entry))return 'Invalid edit'
   const [k,old,j]=entry
   if(typeof k!=='string'||!Object.hasOwn(tiles,k)||tiles[k].tree||k===S)return 'Invalid tile'
   if((links[k]??null)!==old)return 'Another player changed this belt. Try again.'
   if(j===null){delete proposed[k];continue}
   if(typeof j!=='string'||!Object.hasOwn(tiles,j)||tiles[j].tree||j===A||j===B||k===j||
    Math.hypot(tiles[k].x-tiles[j].x,tiles[k].y-tiles[j].y)>2)return 'Invalid route'
   proposed[k]=j
  }
  state.links=proposed;state.clock=state.sent=0
 }
}
function fresh(time){return {time,round:0,i:0,n:0,links:{},upgrade:false,rate:1,clock:0,sent:0,players:{}}}
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/scene.js')return new Response(sceneSource,{headers:{'Content-Type':'text/javascript','Cache-Control':'public,max-age=300'}})
 if(url.pathname!='/room')return new Response(page,{headers:{'Content-Type':'text/html;charset=utf-8','Referrer-Policy':'no-referrer'}})
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json')return json({},405)
 const raw=await req.text()
 if(raw.length>4096)return json({},413)
 let m
 try{m=JSON.parse(raw)}catch{return json({},400)}
 const valid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
 if(!valid(m?.player))return json({},400)
 const sql=(q,...args)=>env.DB.prepare(q).bind(...args)
 if(m.op==='create'){
  const id=crypto.randomUUID()
  await sql('INSERT INTO rooms VALUES (?,0,?)',id,JSON.stringify(fresh(Date.now()))).run()
  return json({id})
 }
 if(!valid(m.id))return json({},400)
 for(let attempt=0;attempt<6;attempt++){
  const row=await sql('SELECT rev,data FROM rooms WHERE id=?',m.id).first()
  if(!row)return json({},404)
  const s=JSON.parse(row.data),now=Date.now()
  for(const p in s.players)if(now-s.players[p]>9000)delete s.players[p]
  if(Object.keys(s.players).length>=8&&!s.players[m.player])return json({},403)
  const heartbeat=!s.players[m.player]||now-s.players[m.player]>4000
  s.players[m.player]=now
  const error=apply(s,m,now)
  if(!heartbeat&&!m.op)return json({...s,players:Object.keys(s.players).length})
  const result=await sql('UPDATE rooms SET data=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(s),m.id,row.rev).run()
  if(result.meta.changes)return json({...s,players:Object.keys(s.players).length,error})
 }
 return json({},503)
}}
