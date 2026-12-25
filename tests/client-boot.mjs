import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const html=fs.readFileSync('index.html','utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
function browser(){const nodes=Object.fromEntries(['game-fatal','fatal-detail','play','fatal-retry'].map(id=>[id,{hidden:true,disabled:true,textContent:'',addEventListener(){}}]));const listeners={},timers=[];const ctx={window:{addEventListener:(n,f)=>listeners[n]=f},document:{getElementById:i=>nodes[i]},console:{error(){}},HTMLScriptElement:class{},ErrorEvent:class{},setTimeout:f=>timers.push(f),location:{reload(){}}};vm.runInNewContext(script,ctx);return {nodes,listeners,timers}}
test('Play starts disabled and only becomes available after renderer ready',()=>{assert.match(html,/<button id="play" disabled>/);const {nodes,listeners,timers}=browser();listeners['mm-ready']();assert.equal(nodes.play.disabled,false);timers[0]();assert.equal(nodes['game-fatal'].hidden,true)})
test('renderer error is visible and disables Play',()=>{const {nodes,listeners}=browser();listeners['mm-fatal']({detail:{code:'RENDERER_INIT',message:'Graphics unavailable'}});assert.equal(nodes['game-fatal'].hidden,false);assert.equal(nodes.play.disabled,true);assert.match(nodes['fatal-detail'].textContent,/RENDERER_INIT/);listeners['mm-ready']();assert.equal(nodes.play.disabled,true);assert.equal(nodes['game-fatal'].hidden,false)})
test('loading timeout has a visible diagnosis',()=>{const {nodes,timers}=browser();timers[0]();assert.equal(nodes['game-fatal'].hidden,false);assert.match(nodes['fatal-detail'].textContent,/START_TIMEOUT/)})

import {connect} from '../entry.mjs'
const ready={serverTime:201000,now:201,due:360,fleet:2,me:{},structures:{},plans:[],workers:[],belts:[],log:[]}
const catching=remaining=>Response.json({catching:true,remaining},{status:202})
test('entry drains sequential checkpoints and waits for a current snapshot',async()=>{
 const queue=[catching(3610),catching(10),Response.json(ready)],progress=[]
 const world=await connect('fixture',n=>progress.push(n),{request:async(path,options)=>{
  assert.equal(path,'/world');assert.equal(options.headers['X-Player'],'fixture')
  assert(!options.method&&!options.body)
  return queue.shift()
 }})
 assert.deepEqual(progress,[3610,10]);assert.deepEqual(world,ready)
})
test('entry stops on stalled replay, failed service or stale response',async()=>{
 for(const [request,why] of [
  [()=>catching(12),/stopped advancing/],
  [()=>Response.json({},{status:503}),/HTTP 503/],
  [()=>Response.json({...ready,now:200}),/Invalid world/],
  [()=>Response.json({}),/Invalid world/],
  [()=>Promise.reject(TypeError('offline')),/offline/]
 ])await assert.rejects(connect('fixture',()=>{},{request}),why)
})
test('one deadline bounds stalled headers, stalled body, and delayed checkpoints',async()=>{
 for(const kind of ['headers','body','progress']){
  const never=new Promise(()=>{})
  let signal,n=0
  const request=async(_,options)=>{
   signal=options.signal
   if(kind==='headers')return never
   if(kind==='body')return {status:200,json:()=>never}
   if(!n++)return catching(200)
   return never
  }
  await assert.rejects(connect('fixture',()=>{},{request,timeout:30}),/timed out|still catching up/)
  assert(signal.aborted)
 }
})
