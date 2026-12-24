import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'b2247a80a414faff3d1a2b9772100674f4a8f5ac436bb985044093cd7bb610cc',
 '/app.js':'34e23428694c0d0b2cb46a268c68c4698dbab94a644c8f9a8e693735c82b7eaf'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'d3ea54a35a65b09c0b3ef03574fea7609cb384d09a0e442d2ce0e316671d1b50')
console.log('Version 23 HTML, client and Worker match')
