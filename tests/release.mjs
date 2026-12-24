import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'585199d80ef8c9d48bda2d1f6391a443bef4d93b8f24914b2a968e0872190ffe',
 '/app.js':'173a80cb29cb795fab783095324c00898f81f6768a0372721499dc08946962ce'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'83d765bdb1574a2b97170ff2e735ddf2482c1fdf16a3fcb8aa30c8a97a6aaa7f')
console.log('Version 16 HTML, client and Worker match')
