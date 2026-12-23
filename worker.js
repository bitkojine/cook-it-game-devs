import {fresh,apply,decay} from "./rules.js"
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
export default {async fetch(req,env){
 const url=new URL(req.url)
 if(url.pathname==='/house.js')return new Response(sceneSource,{headers:{'Content-Type':'text/javascript','Cache-Control':'public,no-cache'}})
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
  await sql('INSERT INTO rooms VALUES (?,0,?)','house:'+id,JSON.stringify(fresh())).run()
  return json({id})
 }
 if(!valid(m.id))return json({},400)
 for(let attempt=0;attempt<6;attempt++){
  const row=await sql('SELECT rev,data FROM rooms WHERE id=?','house:'+m.id).first()
  if(!row)return json({},404)
  let s=JSON.parse(row.data),now=Date.now()
  if(s.version!==2)s=fresh()
  decay(s,now)
  for(const p in s.players)if(now-s.players[p]>9000)delete s.players[p]
  if(Object.keys(s.players).length>=8&&!s.players[m.player])return json({},403)
  const heartbeat=!s.players[m.player]||now-s.players[m.player]>4000
  s.players[m.player]=now
  const error=apply(s,m,now)
  if(!heartbeat&&!m.op)return json({...s,now,players:Object.keys(s.players).length})
  const result=await sql('UPDATE rooms SET data=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(s),'house:'+m.id,row.rev).run()
  if(result.meta.changes)return json({...s,now,players:Object.keys(s.players).length,error})
 }
 return json({},503)
}}
