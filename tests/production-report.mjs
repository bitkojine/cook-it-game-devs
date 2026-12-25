import test from 'node:test'
import assert from 'node:assert/strict'
import {create} from '../sim.mjs'
import {productionReport,contractProgress,stageLabel} from '../production-report.mjs'
const state=()=>({...create(0),offer:12,pledge:0,ahead:0})
test('actual unsigned offer and signing order determine available cargo',()=>{
 const s=state();s.offer=8;s.delivered=9;s.ahead=6
 assert.deepEqual(contractProgress(s),{total:8,loaded:3,remaining:5,signed:false,earlier:0,canSign:true})
 s.pledge=7;s.delivered=4
 assert.deepEqual(contractProgress(s),{total:7,loaded:0,remaining:7,signed:true,earlier:2,canSign:true})
 s.now=150;assert.equal(contractProgress(s).canSign,false)
})
test('missing and queued production stages never claim to be operating',()=>{
 const s=state();assert.equal(productionReport(s).focus.build,'grill')
 s.plans.push({k:'0,1',type:'grill'});const r=productionReport(s)
 assert.equal(r.focus.key,'0,1');assert.equal(stageLabel(r.rows.find(x=>x.type==='grill')),'Under construction')
 s.structures['0,1']={type:'grill',input:0,second:0,output:0,removing:true}
 assert.equal(productionReport(s).rows.find(x=>x.type==='grill').count,0)
})
test('reports concrete blocked output with downstream headroom',()=>{
 const s=state();s.structures['0,1']={type:'grill',input:0,second:0,output:4}
 const r=productionReport(s)
 assert.equal(r.focus.key,'0,1');assert.match(r.focus.title,/output backed up/)
 assert.equal(r.rows.find(x=>x.type==='grill').blocked,1)
 assert.equal(r.crew.idle,4)
})
test('fully starved grill is reported as waiting not forecast',()=>{
 const s=state();s.structures['0,1']={type:'grill',input:0,second:1,output:0}
 assert.match(productionReport(s).focus.title,/waiting for buns/)
 assert.equal(productionReport(s).rows.find(x=>x.type==='grill').active,0)
})
test('expired rush progress uses the actual allocation despite later cargo',()=>{
 const s={...state(),pledge:10,delivered:18,signed:{filled:9,status:'missed'}}
 assert.equal(contractProgress(s).loaded,9)
})
