import {test} from 'node:test'
import assert from 'node:assert/strict'
import {terrainAtlas} from '../../mars/terrain-atlas.js'
import {planetCamera} from '../../planet-camera.js'
import {position} from '../../mars/planet.mjs'
import {coverage} from '../../mars/tile-coverage.mjs'
const wait=async check=>{for(let i=0;i<200;i++){if(check())return;await new Promise(r=>setTimeout(r,10))}throw Error('Timed out waiting for atlas')}
test('native-resolution atlas publishes only complete measured coverage and decodes signed heights',async()=>{
 const cam=planetCamera(position(8.3,40.5),0,1),p=coverage(cam,390,844,3);let calls=0
 const atlas=terrainAtlas(async url=>{
  calls++;const t=p.tiles.find(t=>url.endsWith(t.key+'.bin'));assert.ok(t)
  const data=new Uint8Array(t.width*t.height*2);for(let i=0;i<data.length;i+=2){data[i]=0xff;data[i+1]=0x9c}
  return new Response(data)
 })
 atlas.update(cam,390,844,3);assert.equal(atlas.ppd(),4);await wait(()=>atlas.status()==='ready')
 assert.equal(atlas.ppd(),128);assert.equal(atlas.elevation(8.3,40.5),-100);assert.equal(calls,p.tiles.length)
 assert.equal(atlas.uniforms.terrainAtlas.value.image.width,780)
 assert.equal(atlas.uniforms.terrainIndex.value.image.data.filter(n=>n>0).length,p.tiles.length)
 atlas.suspend();atlas.update(cam,390,844,3);assert.equal(atlas.status(),'ready');assert.equal(calls,p.tiles.length)
})
