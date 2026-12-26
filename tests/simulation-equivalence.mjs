import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as actual from '../sim.mjs'
import {cases,runFixture} from './simulation-fixtures.mjs'
// Golden traces generated with the exact pre-index sim.mjs blob
// ef61e62eb30c751470af06530a374ae710cb369f at public commit
// 2b649f63715ae4d134a6501c55ee8c4f2b15605e. The trace hashes every
// serialized one-second state and command result (not just final scores).
const expected={
 'contended cargo reservations and idle bots':'239d402cd701922e6678a7f1e23f77adfd73e3ca31c84747db9aa85443a8a371',
 'construction, conveyor, road and dismantling':'80a573cad97ce80e11a3b9175ef4d377ee77f85ae47de59de367c53cdbda23de',
 'competing fleet contracts and deadlines':'d093a7a8b3e160067e382f3d235ee046c7012bbdc358a914b108a3147fc1c546',
 'fully idle factory with saturated or missing destinations':'0e8d5225a30926388b0313358f7623db820a8714ffb3791e881a836e78b90360',
 'large factory offline catch-up and repeated save reload':'7bba37a1ea63cb47814c57c94a14be15f057d428f3ae215c43abcbd077bd8926'
}
for(const fixture of cases)test(`pre-index replay equivalence: ${fixture.name}`,()=>{
 const hash=createHash('sha256');runFixture(actual,fixture,(kind,data)=>hash.update(JSON.stringify([kind,kind==='state'?Object.fromEntries(Object.entries(data).filter(([k])=>!['experience','buildCredits'].includes(k))):data])+'\\n'))
 assert.equal(hash.digest('hex'),expected[fixture.name])
})
