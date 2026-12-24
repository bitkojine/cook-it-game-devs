import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
const html=fs.readFileSync('index.html','utf8'),script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
function browser(){const nodes=Object.fromEntries(['game-fatal','fatal-detail','play','fatal-retry'].map(id=>[id,{hidden:true,disabled:true,textContent:'',addEventListener(){}}]));const listeners={},timers=[];const ctx={window:{addEventListener:(n,f)=>listeners[n]=f},document:{getElementById:i=>nodes[i]},console:{error(){}},HTMLScriptElement:class{},ErrorEvent:class{},setTimeout:f=>timers.push(f),location:{reload(){}}};vm.runInNewContext(script,ctx);return {nodes,listeners,timers}}
test('Play starts disabled and only becomes available after renderer ready',()=>{assert.match(html,/<button id="play" disabled>/);const {nodes,listeners,timers}=browser();listeners['mm-ready']();assert.equal(nodes.play.disabled,false);timers[0]();assert.equal(nodes['game-fatal'].hidden,true)})
test('renderer error is visible and disables Play',()=>{const {nodes,listeners}=browser();listeners['mm-fatal']({detail:{code:'RENDERER_INIT',message:'Graphics unavailable'}});assert.equal(nodes['game-fatal'].hidden,false);assert.equal(nodes.play.disabled,true);assert.match(nodes['fatal-detail'].textContent,/RENDERER_INIT/);listeners['mm-ready']();assert.equal(nodes.play.disabled,true);assert.equal(nodes['game-fatal'].hidden,false)})
test('loading timeout has a visible diagnosis',()=>{const {nodes,timers}=browser();timers[0]();assert.equal(nodes['game-fatal'].hidden,false);assert.match(nodes['fatal-detail'].textContent,/START_TIMEOUT/)})
