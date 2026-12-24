import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MovementInput} from '../movement-input.js'
test('two fingers can walk diagonally; releasing one preserves the other',()=>{
 const input=new MovementInput()
 input.start(1,'KeyW');input.start(2,'KeyD')
 assert.deepEqual(input.active(),new Set(['KeyW','KeyD']))
 input.end(1);assert.deepEqual(input.active(),new Set(['KeyD']))
 input.end(2);assert.equal(input.active().size,0)
})
test('keyboard and touch can overlap without dropping a held direction',()=>{
 const input=new MovementInput();input.press('KeyW');input.start(3,'KeyW');input.release('KeyW')
 assert.deepEqual(input.active(),new Set(['KeyW']))
 input.end(3);assert.equal(input.active().size,0)
})
test('clearing on blur or exit drops every input',()=>{
 const input=new MovementInput();input.press('KeyA');input.start(4,'KeyS');input.clear()
 assert.equal(input.active().size,0)
})
