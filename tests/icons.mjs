import test from 'node:test'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {renderIcon,iconKeys} from '../render-icons.mjs'
import {icons} from '../icons.generated.mjs'
import {types} from '../world.mjs'
test('every build option has a distinct reproducible antialiased raster of game geometry',()=>{
 const seen=new Set()
 for(const key of [...Object.keys(types),'remove','wheat','tomato','burger']){
  assert.ok(iconKeys.includes(key),key)
  const png=renderIcon(key)
  assert.equal(icons[key],'data:image/png;base64,'+png.toString('base64'))
  assert.equal(png.readUInt32BE(16),72);assert.equal(png.readUInt32BE(20),72)
  const len=png.readUInt32BE(33),pixels=inflateSync(png.subarray(41,41+len))
  let opaque=0,partial=0
  for(let y=0;y<72;y++)for(let x=0;x<72;x++){
   const alpha=pixels[y*289+1+x*4+3]
   if(alpha===255)opaque++;else if(alpha)partial++
   if(x<3||x>68||y<3||y>68)assert.equal(alpha,0,key+' clipped')
  }
  assert.ok(opaque>200&&partial>0,key+' empty or aliased')
  assert.ok(!seen.has(icons[key]),key+' duplicate');seen.add(icons[key])
 }
})
