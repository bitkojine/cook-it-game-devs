// Deterministic fixtures shared by replay equivalence tests and benchmarks.
import assert from 'node:assert/strict'
import {terrain} from '../world.mjs'
export function expandedFactory(sim,extra){
 const s=sim.create(0)
 assert.equal(sim.command(s,{action:'build',type:'grill',cells:['0,1']},'setup'),undefined)
 sim.advance(s,60000)
 const seen=new Set(['0,0']),q=['0,0']
 for(let i=0;i<q.length;i++)for(const p of terrain[q[i]].neighbors)if(!seen.has(p)){seen.add(p);q.push(p)}
 const blocked=new Set([...Object.keys(s.structures),...s.belts.flatMap(b=>b.path)])
 const choices=q.filter(k=>!blocked.has(k)),cycle=['farm','mill','oven','garden','grill','garage','port','garage']
 for(let i=0;i<extra;i++)s.structures[choices[i]]={type:cycle[i%cycle.length],second:0,input:0,output:0,progress:0}
 return s
}
const b=(type,...cells)=>({action:'build',type,cells})
const r=k=>({action:'remove',cells:[k]})
const pledge={action:'pledge'}
export const cases=[
 {name:'contended cargo reservations and idle bots',initial:sim=>{
   const s=sim.create(0);s.structures['-2,0'].output=4;s.structures['-1,3'].output=4;s.structures['0,-2'].input=2
   s.belts[0].items.push({item:'wheat',start:0,end:4});s.structures['-2,1'].output=4
   s.structures['2,-2'].output=4;s.structures['0,1']={type:'grill',input:0,second:0,output:0,progress:0}
   s.structures['1,0']={type:'garage',input:0,second:0,output:0,progress:0}
   return s
 },end:120,commands:[],verify:(s,e)=>{assert(e.pickup&&e.haul&&e.beltCargo&&e.contention&&e.idle&&e.signedTie===false)}},
 {name:'construction, conveyor, road and dismantling',initial:sim=>sim.create(0),end:280,commands:[
   [0,'a',b('grill','0,1')],[0,'b',b('road','0,0','1,0')],
   [20,'a',b('belt','-2,1','-1,1','0,1')],
   [70,'b',r('-1,1')],[90,'a',r('1,0')],
   [120,'a',b('garage','1,0')],[175,'b',r('1,0')],
   [200,'b',r('0,1')]
 ],verify:(s,e)=>{assert(e.build&&e.remove&&e.wire&&e.road&&e.beltAdded&&e.beltRemoved&&e.moreBots&&e.fewerBots)}},
 {name:'competing fleet contracts and deadlines',initial:sim=>sim.create(0),end:540,commands:[
   [0,'a',pledge],[0,'b',pledge],[0,'a',b('grill','0,1')],
   [100,'a',pledge],[180,'a',pledge],[180,'b',pledge],
   [360,'b',pledge],[360,'c',pledge],[360,'a',pledge]
 ],verify:(s,e)=>{assert(e.fleet&&e.debt&&e.shipped&&e.signedTie);assert(s.book.operators.a&&s.book.operators.b&&s.book.operators.c)}},
 {name:'fully idle factory with saturated or missing destinations',initial:sim=>{
   const s=sim.create(0);s.belts=[];s.structures={'-2,0':{type:'farm',input:0,second:0,output:4,progress:0},'-2,3':{type:'garage',input:0,second:0,output:0,progress:0}}
   return s
 },end:95,commands:[],verify:(s,e)=>{assert(e.idle&&!e.pickup&&!e.haul);assert.equal(s.structures['-2,0'].output,4)}},
 {name:'large factory offline catch-up and repeated save reload',initial:sim=>expandedFactory(sim,96),end:660,commands:[
   [60,'a',pledge],[60,'b',pledge],[180,'a',pledge],[180,'b',pledge],[360,'b',pledge],[540,'a',pledge]
 ],verify:(s,e)=>{assert(e.pickup&&e.haul&&e.contention&&e.fleet&&e.shipped&&e.moreBots&&e.beltCargo);assert.equal(Object.keys(s.structures).length,106);assert.equal(s.workers.length,28)}}
]
export function runFixture(sim,fixture,onState){
 let s=fixture.initial(sim),initialWorkers=s.workers.length,initialBelts=s.belts.length,lastWorkers=initialWorkers
 const events={pickup:false,haul:false,build:false,remove:false,wire:false,beltCargo:false,contention:false,idle:false,road:false,beltAdded:false,beltRemoved:false,moreBots:false,fewerBots:false,fleet:false,debt:false,shipped:false,signedTie:false}
 for(let t=s.now;t<=fixture.end;t++){
  sim.advance(s,t*1000)
  for(const [when,id,op] of fixture.commands)if(when===t)onState('command',sim.command(s,op,id)??null)
  const destinations=new Set(),sources=new Set()
  for(const w of s.workers){
   const j=w.job;if(!j){events.idle=true;continue}
   events[j.kind]=true
   if(j.item!==undefined){const key=`${j.to}|${j.item}`;if(destinations.has(key))events.contention=true;destinations.add(key)}
   if(j.kind==='pickup'){if(sources.has(j.from))events.contention=true;sources.add(j.from)}
  }
  events.beltCargo ||= s.belts.some(l=>l.items.length>0)
  events.road ||= Object.values(s.structures).some(b=>b.type==='road')
  events.beltAdded ||= s.belts.length>initialBelts
  events.beltRemoved ||= events.beltAdded&&s.belts.length<=initialBelts
  events.moreBots ||= s.workers.length>initialWorkers
  events.fewerBots ||= s.workers.length<lastWorkers
  lastWorkers=s.workers.length
  events.fleet ||= s.fleet>1;events.shipped ||= s.sent>0
  events.debt ||= Object.values(s.book.operators).some(o=>o.debt>0)
  events.signedTie ||= s.contracts.length>1
  onState('state',s)
  if(t%37===0)s=JSON.parse(JSON.stringify(s))
 }
 fixture.verify(s,events)
 return {state:s,events}
}
