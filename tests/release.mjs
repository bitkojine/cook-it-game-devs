import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from '../dist/server/index.js'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const expected={
 '/':'70e095e766adbe915d405487650c8401c2bff23013788b9ce27235016477dfd8',
 '/app.js':'303f942fa54b500d9ffa7349ba7e2b9132d16cb248a9fa3c0e829dc482bd3b3a'
}
for(const [path,hash] of Object.entries(expected)){
 const response=await worker.fetch(new Request('https://localhost'+path),{})
 assert.equal(digest(await response.text()),hash,path)
}
assert.equal(digest(readFileSync('dist/server/index.js')),'62f0deac2a97259ec6acccfaf62d0f257aea684d1cfe5b76d21cfc6460cb9e2a')
console.log('Hotfix HTML, client and Worker match')
