import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createEmptyWorld,command,advance} from '../sim.mjs'
import {experience,availableTools} from '../progression.mjs'
test('XP is private, accrues only on completed builds, persists and never rewards grief',()=>{
 const s=createEmptyWorld(0)
 assert.deepEqual(experience(s,'a'),{xp:0,level:1,next:20})
 assert.equal(command(s,{action:'build',type:'farm',cells:['0,1']},'a'),undefined)
 assert.equal(experience(s,'a').xp,0)
 assert(command(s,{action:'build',type:'farm',cells:['0,1']},'b'))
 advance(s,20000)
 assert.equal(experience(s,'a').xp,10);assert.equal(experience(s,'b').xp,0)
 assert.equal(command(s,{action:'build',type:'mill',cells:['1,0']},'a'),undefined)
 const saved=JSON.parse(JSON.stringify(s));advance(saved,50000)
 assert.deepEqual(experience(saved,'a'),{xp:20,level:2,next:20})
 assert.equal(command(saved,{action:'remove',cells:['0,1']},'b'),undefined);advance(saved,90000)
 assert.equal(experience(saved,'a').xp,20);assert.equal(experience(saved,'b').xp,0)
 assert.deepEqual(availableTools(['farm','garden'],2),['farm'])
 assert.deepEqual(availableTools(['mill','oven','grill','garage'],3),['mill','oven'])
 assert.deepEqual(availableTools(['belt','road','remove'],4),['belt','remove'])
 assert.deepEqual(availableTools(['port','storage'],5),['port'])
})
