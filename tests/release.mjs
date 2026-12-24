import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'1c7ea420ac807feb6c525f5a2681d447a46a5e9c3f413a0f49212593673762af',
 '/app.js':'98070174c7a457c26ad93e9fdbe4d3bbe8a6da2648c5d826f4d6b168b98f0944'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'c0602de15bedfb4ce09ac9083c1520215dd5b9038d37f6874130361e79ee507e')
console.log('Version 22 HTML, client and Worker match')
