import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const html=fs.readFileSync('index.html','utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
function browser(initiallyHidden=false){
 const nodes=Object.fromEntries(['game-fatal','fatal-detail','fatal-title','play','fatal-retry'].map(id=>[id,{hidden:true,disabled:true,textContent:'',addEventListener(){}}]));
 const listeners={},docListeners={},timers=new Map();let now=0,id=0;
 const document={hidden:initiallyHidden,getElementById:i=>nodes[i],addEventListener:(n,f)=>docListeners[n]=f};
 const ctx={window:{addEventListener:(n,f)=>listeners[n]=f},document,console:{error(){},warn(){}},HTMLScriptElement:class{},ErrorEvent:class{},performance:{now:()=>now},setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id},clearTimeout:id=>timers.delete(id),location:{reload(){}}};
 vm.runInNewContext(script,ctx);
 const advance=ms=>{now+=ms;for(const [id,t] of [...timers])if(t.at<=now&&timers.delete(id))t.f()};
 const visibility=hidden=>{document.hidden=hidden;docListeners.visibilitychange()};
 return {nodes,listeners,advance,visibility,timers};
}
test('Play starts disabled and only becomes available after renderer ready',()=>{
 assert.match(html,/<button id="play" disabled>/);const {nodes,listeners,advance,timers}=browser();
 listeners['mm-ready']();assert.equal(nodes.play.disabled,false);advance(30000);assert.equal(nodes['game-fatal'].hidden,true);assert.equal(timers.size,0)
})
test('renderer error is terminal even if a late ready event follows',()=>{
 const {nodes,listeners,advance,timers}=browser();
 listeners['mm-fatal']({detail:{code:'RENDERER_INIT',message:'Graphics unavailable'}});
 assert.equal(nodes['game-fatal'].hidden,false);assert.equal(nodes.play.disabled,true);assert.match(nodes['fatal-detail'].textContent,/RENDERER_INIT/);
 nodes.play.disabled=false;listeners['mm-ready']();advance(30000);assert.equal(nodes.play.disabled,true);assert.equal(nodes['game-fatal'].hidden,false);assert.equal(timers.size,0)
})
test('background startup consumes no visible startup budget',()=>{
 const {nodes,listeners,advance,visibility,timers}=browser(true);
 assert.equal(timers.size,0);advance(120000);assert.equal(nodes['game-fatal'].hidden,true);
 visibility(false);advance(1000);listeners['mm-ready']();assert.equal(nodes.play.disabled,false);assert.equal(nodes['game-fatal'].hidden,true)
})
test('switching away and back preserves only elapsed foreground time',()=>{
 const {nodes,advance,visibility}=browser();
 advance(5000);visibility(true);advance(60000);assert.equal(nodes['game-fatal'].hidden,true);
 visibility(false);advance(24999);assert.equal(nodes['game-fatal'].hidden,true);
 advance(1);assert.match(nodes['fatal-detail'].textContent,/START_TIMEOUT/);assert.equal(nodes['game-fatal'].hidden,false)
})
test('foreground timeout remains diagnosable but successful rendering resolves it',()=>{
 const {nodes,listeners,advance}=browser();
 advance(30000);assert.equal(nodes['game-fatal'].hidden,false);assert.match(nodes['fatal-detail'].textContent,/START_TIMEOUT/);assert.equal(nodes['fatal-title'].textContent,'Still loading');assert.equal(nodes.play.disabled,true);
 listeners['mm-ready']();assert.equal(nodes['game-fatal'].hidden,true);assert.equal(nodes.play.disabled,false)
})
test('an actual fatal error replaces a slow-start report and cannot be cleared by ready',()=>{
 const {nodes,listeners,advance}=browser();advance(30000);
 listeners['mm-fatal']({detail:{code:'RENDERER_INIT',message:'Graphics unavailable'}});listeners['mm-ready']();
 assert.match(nodes['fatal-detail'].textContent,/RENDERER_INIT/);assert.equal(nodes['fatal-title'].textContent,'Game could not start');assert.equal(nodes['game-fatal'].hidden,false);assert.equal(nodes.play.disabled,true)
})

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
