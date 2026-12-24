import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'585199d80ef8c9d48bda2d1f6391a443bef4d93b8f24914b2a968e0872190ffe',
 '/app.js':'6a39c02543a2a6e2daf39bd9b1e4e5e1e6d5a706984a70d99948dd651e396201'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'84a333aec281d3606b0046d9fd5bf07ce598c925f3f7d115af0231ba67fda964')
console.log('Version 17 HTML, client and Worker match')
