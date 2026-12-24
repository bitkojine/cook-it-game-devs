import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'d8d9d04d4e328e6f20ad028be9e7588688461846d75b1ced0310ea4ab04fab3b',
 '/app.js':'cdd644061b016bebeb448dc5ab05c9907d011122f1e539500e347ad7177dbcc6'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'c0c1f63d0612233032684ff6499f61d5ee451cb1380fb97b24e6484780514939')
console.log('Version 14 HTML, client and Worker match')
