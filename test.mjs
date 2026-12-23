import worker from './dist/server/index.js'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_rooms.sql','utf8'))
const DB={prepare(sql){const stmt=db.prepare(sql);return {bind(...args){return {first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)})}}}}}
let id,clock=Date.now();Date.now=()=>clock
const client=()=>{const player=crypto.randomUUID();return async data=>{
const r=await worker.fetch(new Request('https://game.test/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,player,round:0,...data})}),{DB})
assert.equal(r.status,200);return r.json()}}
const a=client(),b=client()
id=(await a({op:'create'})).id
import {shape,fresh,nodes,apply,remaining,decay} from './rules.js'
let state=fresh()
const scrub=k=>({op:'scrub',k,head:shape(state,k),round:state.round})
const link=(k,to)=>({op:'link',k,to,round:state.round})
await Promise.all([a(scrub(1)),b(scrub(3))])
assert.equal(Object.keys((await a()).clean).length,2)
assert.equal((await a(link(1,3))).links[1],undefined)
await Promise.all([a(link(1,4)),b(link(3,4))])
await a(scrub(5))
assert.equal((await a(link(5,4))).links[5],undefined)
clock+=25000
assert.equal((await b()).clean[5],undefined)
assert.ok((await a()).clean[3])
for(let round=0;round<3;round++){
 for(const [k,to] of [[1,4],[3,4],[0,1],[2,1],[5,2],[8,5],[6,3],[7,6]]){
  await a(scrub(k));state=await b(link(k,to))
 }
 assert.ok(state.won);assert.equal(Object.keys(state.links).length,8)
 state=await a({op:'next',round})
 assert.equal(state.round,round+1)
}
const s=fresh()
apply(s,{op:'scrub',k:1,head:0,round:0},clock)
assert.equal(remaining(s,clock),146)
apply(s,{op:'scrub',k:1,head:2,round:0},clock)
decay(s,clock+25000);assert.equal(s.clean[1],undefined)
console.log('Passed co-op, decay, penalties, routing and all three shifts')
const src=readFileSync('scene.js','utf8').replace('new T.WebGLRenderer({canvas,antialias:true})','canvas')
 .replaceAll("from 'three'","from '"+import.meta.resolve('three')+"'")
 .replace("'three/addons/utils/BufferGeometryUtils.js'","'"+import.meta.resolve('three/addons/utils/BufferGeometryUtils.js')+"'")
 .replace("'./rules.js'","'"+import.meta.resolve('./rules.js')+"'")
const {createView}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
Object.assign(globalThis,{devicePixelRatio:3,innerWidth:428,innerHeight:926})
const view=createView({setSize(){},setPixelRatio(n){assert.equal(n,2)},shadowMap:{},render(scene,camera){
 scene.updateMatrixWorld();camera.updateMatrixWorld()
 for(const k of nodes){
  const spot=scene.children.find(m=>m.isGroup&&Math.abs(m.position.y-.04)<.001&&m.position.x===(k%3-1)*3.1&&m.position.z===(Math.floor(k/3)-1)*3.1+.68)
  const p=spot.position.clone();p.y+=.43;p.project(camera)
  assert.equal(view.pick((p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2).k,k)
 }
}})
for(const [w,h] of [[428,926],[390,715],[926,428],[1440,900]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;view.draw(state,2,null,0)
}
console.log('Passed projected touch targets in four viewport sizes using a mock renderer')
