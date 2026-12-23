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
import {fresh,tiles,apply,advance,power,period,hub} from './rules.js'
const gather={op:'gather',k:'-3,1'}
const build=(k,type)=>({op:'build',k,type})
const belt=(...path)=>({op:'belt',path})
assert.equal(Object.keys(tiles).length,169)
await Promise.all([a(gather),b(gather)])
assert.equal((await a(gather)).parts,3)
await b(build('-3,1','dust'))
assert.ok((await a(belt('-3,1',hub))).error)
await a(belt('-3,1','-2,1','-1,1',hub))
clock+=period*110
let state=await b()
assert.ok(state.parts>=15)
for(const m of [build('-1,-2','plate'),build('3,-2','soap'),build('1,-1','wash')])assert.ok(!(await a(m)).error)
const stopped=await a()
assert.deepEqual(power(stopped),[5,3])
clock+=period*15
assert.equal((await b()).parts,stopped.parts)
await b(build('2,0','power'))
for(const m of [belt('-1,-2','0,-2','1,-2','1,-1'),belt('3,-2','2,-2','1,-1'),belt('1,-1','0,0',hub)])assert.ok(!(await b(m)).error)
clock+=period*140
state=await a()
assert.ok(state.shipped>=19)
assert.deepEqual((await b({op:'tech',i:0})).tech,[0])
assert.deepEqual((await a({op:'tech',i:1})).tech,[0,1])
state=await b(belt('-2,1','-2,2'))
assert.equal(state.links['-2,1'].length,2)
assert.ok((await a({op:'remove',k:'2,0'})).parts>=state.parts+4)
console.log('Passed co-op, power, conveyors, research, recycling and shipments')
const src=readFileSync('scene.js','utf8').replace('new T.WebGLRenderer({canvas,antialias:true})','canvas')
 .replaceAll("from 'three'","from '"+import.meta.resolve('three')+"'")
 .replace("'./rules.js'","'"+import.meta.resolve('./rules.js')+"'")
const {createView}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'))
Object.assign(globalThis,{devicePixelRatio:3,innerWidth:428,innerHeight:926})
const {Vector3}=await import('three')
const view=createView({setSize(){},setPixelRatio(n){assert.equal(n,2)},render(scene,camera){
 scene.updateMatrixWorld();camera.updateMatrixWorld()
 for(const [k,v] of Object.entries(tiles)){
  const p=new Vector3(v.x,0,v.z).project(camera)
  assert.equal(view.pick((p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2),k)
 }
 for(const mesh of scene.children.filter(m=>m.isInstancedMesh)){
  assert.ok(mesh.count<=mesh.instanceMatrix.count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
 }
}})
for(const [w,h] of [[428,926],[390,715],[926,428],[1440,900]]){
 globalThis.innerWidth=w;globalThis.innerHeight=h;view.draw(state,clock,[],hub,'-3,1');view.pan(10,30,.8);view.draw(state,clock,[],hub);view.home()
}
console.log('Projected touch mapping verified with mock renderer')
