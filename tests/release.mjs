import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'3ed24c7a1d4e3ce6bf39f7728a525b39af508984f10fba44821ffe9f60761633',
 '/app.js':'a257fc431d81fd3ebafd4cce050b8e40bcd1b73931329f92e58ee7f6b600e168'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'d508c7ec792686240ad17c4a52efd480759f03db47767e2a3d45e5ffc6d2afb8')
console.log('Version 18 HTML, client and Worker match')
