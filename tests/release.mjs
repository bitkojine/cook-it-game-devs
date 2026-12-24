import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'84e060f9e85f446c20fdb89eb91c1d7b68b70c72a18bb7d6f0bfd0ff1dc8884f',
 '/app.js':'f43a5699980e07fd4bd5f25e79740b5b214fcefe6bf1ad9898e37306ee43deb7'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'af07729e75ab9837f897d362cae71cb1877dc1ee9d1eb931199d96487924e6b4')
console.log('Version 21 HTML, client and Worker match')
