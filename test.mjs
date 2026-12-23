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
const line=str=>{let keys=str.split(' ');return {op:'edit',patch:keys.slice(1).map((v,i)=>[keys[i],null,v])}}
await Promise.all([a(line('-3,0 -2,0 -1,0 0,0')),b(line('2,-3 1,-2 0,-1 0,0'))])
assert.equal(Object.keys((await b()).links).length,6)
assert.ok((await a(line('-3,0 -3,1'))).error)
assert.equal((await b(line('0,0 1,0 1,1 1,2'))).players,2)
clock+=8400
assert.equal((await a({op:'boost'})).upgrade,true)
clock+=8000
assert.equal((await client()()).n,6)
await Promise.all([a({op:'next'}),b({op:'next'})])
assert.equal((await b()).i,1)
console.log('Passed concurrent builds, conflict handling, upgrades, reconnect and island transition')
const page=await (await worker.fetch(new Request('https://game.test/'))).text()
const bundle=await (await worker.fetch(new Request('https://game.test/scene.js'))).text()
assert.match(bundle,/createView/)
const script=page.split('<script>')[1].split('</script>')[0]
new Function(script)
const {Vector3}=await import('three')
const viewSource=readFileSync('scene.js','utf8').replace('new T.WebGLRenderer({canvas,antialias:true,alpha:true})','canvas')
const {createView}=await import('data:text/javascript;base64,'+Buffer.from(viewSource.replace("from 'three'","from '"+import.meta.resolve('three')+"'")).toString('base64'))
globalThis.devicePixelRatio=3
const tiles={'0,0':{x:0,y:0},a:{x:1.732,y:0},b:{x:-1.732,y:0},s:{x:.866,y:1.5},p:{x:-.866,y:1.5,tree:true}}
const draw=createView({setSize(){},setPixelRatio(n){assert.equal(n,2)},render(scene,camera){
 scene.updateMatrixWorld();camera.updateMatrixWorld()
 for(const mesh of scene.children.filter(m=>m.isInstancedMesh)){
  assert.ok(mesh.count<=mesh.instanceMatrix.count)
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
 }
 const p=new Vector3(.866,0,1.5/.79).project(camera)
 assert.ok(Math.abs(p.x*214-.866*34)<.01&&Math.abs(p.y*463+1.5*34)<.01)
}})
draw({tiles,A:'a',B:'b',H:'0,0',S:'s',state:{links:{a:'0,0'}},items:[{i:2,path:['a','0,0'],u:.6}],t:2,w:428,h:926,R:34,ms:2000,target:'a'})
console.log('Passed 3D geometry and projection at 428 × 926 with a mock renderer')
