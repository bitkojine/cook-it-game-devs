import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'bfdc01c21e1a9bc04a33baabd0c4e2ab86cc7c571898bf1e17a52e15df96c46e',
 '/app.js':'4b27d6844b257562141b9dbf79bbe4dfb2a15d4a1e464040aed4d1b371e170c6'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'a9cc59ba96be2e01f0383cc4a91305382ad72bde6f0e0bde1b2ba6735046c2a2')
console.log('Version 13 HTML, client and Worker match')
