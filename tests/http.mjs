// Feed the deployed Worker entry point requests from the isolated browser suite.
import worker from '../dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
for await(const line of createInterface({input:process.stdin})){
 const {url,method,body}=JSON.parse(line)
 const res=await worker.fetch(new Request(url,{method,headers:{'content-type':'application/json'},body:body||undefined}),{DB})
 console.log(JSON.stringify({status:res.status,content_type:res.headers.get('content-type'),body:await res.text()}))
}
