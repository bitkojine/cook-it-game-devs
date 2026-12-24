import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'de6c46cb36da73293af858ce245179bbf44a3e37d5916dab0289ff708ad4a84f',
 '/app.js':'3c22536fb8f09ed140a7f29399594803695c7bee6ad368d93ea4723a716b6587'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'0763a1c5ec4f23a5784f71c3d7ebdb6eb7e16af5e962bbb8d66bf567aeef83a0')
console.log('Release candidate HTML, client and Worker match')
