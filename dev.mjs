import './build.mjs'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const {default:worker}=await import('./dist/server/index.js')
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
const DB={prepare(sql){
 const stmt=db.prepare(sql)
 return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}
}}
createServer(async(req,res)=>{
 try{
  const request=new Request('http://localhost:8787'+req.url,{headers:req.headers,method:req.method,
   ...(req.method==='POST'?{body:req,duplex:'half'}:{})})
  const response=await worker.fetch(request,{DB})
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
 }catch(err){console.error(err);res.writeHead(500).end()}
}).listen(8787,'127.0.0.1',()=>console.log('http://localhost:8787'))
