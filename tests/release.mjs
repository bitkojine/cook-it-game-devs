import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'bfdc01c21e1a9bc04a33baabd0c4e2ab86cc7c571898bf1e17a52e15df96c46e',
 '/app.js':'31c03ecd2037e180623538e2fb7fb17ec5210c320c57bd52d90f3e3fe2e5cab7'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'47071818447cd4e01ebcccd35acb3152f2c0daebdeb8d2c32c78fa68b581d541')
console.log('Version 12 HTML, client and Worker match')
