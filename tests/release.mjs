import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'de6c46cb36da73293af858ce245179bbf44a3e37d5916dab0289ff708ad4a84f',
 '/app.js':'2f04f0bcab173977c8dfb072529b7fe18701d55a3347dee452229de474eb5123'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'a61f1cd527e33ae00d3d685ec64767976dd8ca8147b920b498c1fada82be51d5')
console.log('Release candidate HTML, client and Worker match')
