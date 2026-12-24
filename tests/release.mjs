import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'84e060f9e85f446c20fdb89eb91c1d7b68b70c72a18bb7d6f0bfd0ff1dc8884f',
 '/app.js':'b5a703f3c087bf3d4b6e854d1f0b18271af8bb8dd22fd0cbd2de09891b1f2844'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'87ca2365643e38c3ded45d4fe62780577e73d7d42dcacec84a32994b5d265bbb')
console.log('Version 20 HTML, client and Worker match')
