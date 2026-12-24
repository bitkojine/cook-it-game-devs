import {test} from 'node:test'
import assert from 'node:assert/strict'
import {coverage,MAX_TILES} from '../../mars/tile-coverage.mjs'
import {position} from '../../mars/planet.mjs'
import {planetCamera,planetPoint} from '../../planet-camera.js'
import {coordinates} from '../../mars/mola.mjs'
test('conservative bounded coverage includes every viewport sample across longitude seam and poles',()=>{
 for(const lat of [-89,-60,0,8,50,89])for(const lon of [0,40,359.9])for(const mpp of [14000,6000,1800,450,50,.3]){
  const cam=planetCamera(position(lat,lon),.83,mpp),plan=coverage(cam,390,844,3)
  assert.ok(plan.tiles.length<=MAX_TILES)
  if(plan.ppd===4)continue
  const keys=new Set(plan.tiles.map(t=>t.key))
  for(let y=0;y<=844;y+=20)for(let x=0;x<=390;x+=20){
   const p=planetPoint(cam,390,844,x,y);if(!p)continue
   const c=coordinates(p),tx=Math.floor(c.lon*plan.ppd/128),ty=Math.min(plan.rows-1,Math.floor((90-c.lat)*plan.ppd/128))
   assert.ok(keys.has(`${plan.ppd}/${tx}/${ty}`),JSON.stringify({lat,lon,mpp,c,ppd:plan.ppd}))
  }
 }
})
test('factory regional view requests real high resolution local tiles',()=>{
 const plan=coverage(planetCamera(position(8,40),0,100),390,844,3)
 assert.equal(plan.ppd,128);assert.ok(plan.tiles.some(t=>t.key==='128/40/82'))
})
