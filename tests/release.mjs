import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'3ed24c7a1d4e3ce6bf39f7728a525b39af508984f10fba44821ffe9f60761633',
 '/app.js':'349709cfaf966c1a0cb84c833e4d7be6d7828652f540a6b9e4ba226b402ea16b'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'aab27fac72568f247be48f3d0a3554b38286b423da8c330ba04168917444e719')
console.log('Version 19 HTML, client and Worker match')
