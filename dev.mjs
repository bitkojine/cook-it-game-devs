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
const tiles=new Map(),TERRAIN={async get(k){const b=tiles.get(k);return b?{size:b.length,body:b}:null},async put(k,b){if(tiles.size>=128)tiles.delete(tiles.keys().next().value);tiles.set(k,b.slice())}}
createServer(async(req,res)=>{
 try{
  const request=new Request('http://localhost:8787'+req.url,{headers:req.headers,method:req.method,
   ...(req.method==='POST'?{body:req,duplex:'half'}:{})})
  const response=await worker.fetch(request,{DB,TERRAIN},{waitUntil:task=>task.catch(console.error)})
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
 }catch(err){console.error(err);res.writeHead(500).end()}
}).listen(Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT)||8787,process.env.HOST||'127.0.0.1',function(){console.log('http://localhost:'+this.address().port)})
