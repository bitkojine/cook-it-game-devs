import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'2f36372b2219df677a062753662834442cb413ddfe90fe8838dd2a059218830a',
 '/app.js':'eb44a8f7f26a5873a6a6ab893515ccd852873ee85fa6de2e3bb0a8f2aefa2a38'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'1db7fdf5e2ea0fa17ec868cc4967f50f20ecffe2d11535b852b8dd6ff1a300e9')
console.log('Version 24 HTML, client and Worker match')
