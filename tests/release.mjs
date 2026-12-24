import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'585199d80ef8c9d48bda2d1f6391a443bef4d93b8f24914b2a968e0872190ffe',
 '/app.js':'5918783b0d486a727dae298687af793d2f5e26fa5f27b3460f72e9501a83f853'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'846e9bb9c43b877326778c1a76f07a3ecb9f993a5e9859a15a8207d7e6417da6')
console.log('Version 15 HTML, client and Worker match')
