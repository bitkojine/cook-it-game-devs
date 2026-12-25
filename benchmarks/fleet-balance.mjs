import {create,command,advance,rushOffer} from '../sim.mjs'
import assert from 'node:assert/strict'
const sites=['0,1','1,0','0,0','1,1','-1,1','2,-1','0,2','1,-1']
for(const route of [false,true]){
 const wins=Array(4).fill(0)
 for(const site of route?['0,1']:sites){
  const s=create(0),scores=[]
  assert.equal(command(s,{action:'build',type:'grill',cells:[site]},'builder'),undefined)
  for(let i=0;i<10;i++){
   const id='operator'+i,{goal,deadline}=rushOffer(s,id)
   assert.equal(command(s,{action:'pledge',kind:'rush',goal,fleet:s.fleet,ahead:0},id),undefined)
   if(route&&!i){
    advance(s,16000)
    assert.equal(command(s,{action:'build',type:'belt',cells:['-2,1','-1,1','0,1']},'builder'),undefined)
   }
   advance(s,deadline*1000)
   scores.push(s.delivered)
   advance(s,s.due*1000)
   if(!s.book.operators[id].debt)wins[i?1+(i-1)%3:0]++
  }
  console.log(site,route?'tomato belt':'bots',scores.join(' '))
 }
 console.log('Wins by window',wins)
}
