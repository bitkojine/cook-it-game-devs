import {test} from 'node:test'
import assert from 'node:assert/strict'
import {emotion,faces,facePixels} from '../emotions.js'
test('event-driven facial expressions describe activity without mutating workers or world',()=>{
 const state={due:100};const results=[
 [{id:1,job:null},'calm'],
 [{id:1,happy:99,job:null},'relief'],
 [{id:1,happy:99,job:{kind:'haul'}},'joy'],
 [{id:1,job:{kind:'build'}},'determination'],
 [{id:1,job:{kind:'pickup'}},'focus'],
 [{id:1,job:{kind:'haul',item:'burger'}},'concern'],
 ]
 for(const [w,want] of results){const before=structuredClone(w);assert.equal(emotion(w,state,86),want);assert.deepEqual(w,before)}
 assert.deepEqual(state,{due:100})
})
test('every expression fits the robot display and blinking retains visible eyes',()=>{
 assert.equal(Object.keys(faces).length,7)
 for(const name of Object.keys(faces)){
  assert(faces[name].rows.every(r=>r.length===9))
  for(const blink of [true,false]){
   const pixels=facePixels(name,blink);assert(pixels.length>=5)
   for(const p of pixels){assert(Math.abs(p.x)<=.5);assert(Math.abs(p.y)<=.25)}
  }
 }
})
