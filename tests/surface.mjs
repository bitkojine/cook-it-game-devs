import {visible,sample,anchor} from '../surface.js'
import {terrain} from '../world.mjs'
import assert from 'node:assert/strict'
const cos=Math.cos(.39),sin=Math.sin(.39)
let trees=0,frames=0
for(const t of Object.values(terrain))assert.equal(sample(t.x,t.z),t)
function rnd(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}}
for(const x of [-65,-64,-16,0,16,64,80])for(const z of [-62,-32,0,32,62])for(const zoom of [.56,1,2]){
 const scene=visible(x,z,21.5/zoom,926*43/428/zoom/.62*.54+8,cos,sin)
 const heights=new Map(scene.columns.map(c=>[c.x*10000+c.z,c.y]))
 for(const t of scene.props){
  if(t.water)continue
  const rr=rnd(Math.round(t.x*13+t.z*541+170000))
  for(let n=0;n<4;n++){
   const [dx,dz]=anchor(t.x,t.z,rr()*4-2,rr()*4-2,t.h)
   rr()
   if(t.forest)trees++
   assert.equal(heights.get(Math.round(t.x+dx)*10000+Math.round(t.z+dz)),t.h)
  }
 }
 frames++
}
console.log({frames,trees})
// Sweep both shoulders of the tilted frustum at all terrain elevations.
// Probe well past the prior ground rectangle, including chunk seams.
for(const [w,h] of [[428,926],[390,844],[375,667],[520,550]]){
 for(const [x,z] of [[-65,-62],[80,-62],[-65,62],[80,62],[0,0]])for(const zoom of [.56,1,2]){
  const scale=Math.min(w/43,h/60)*zoom
  const scene=visible(x,z,w/scale/2,Math.max(26,h/scale/.62*.54+8),cos,sin)
  const ground=new Set(scene.columns.map(c=>c.x*10000+c.z))
  for(let px=0;px<=w;px+=10)for(let py=0;py<=h;py+=10)for(const y of [0,15]){
   const u=(px-w/2)/scale,v=((py-.46*h)/scale+y*Math.sqrt(1-.62**2))/.62
   const i=Math.round(x+u*cos+v*sin),j=Math.round(z-u*sin+v*cos)
   const t=sample(i,j)
   if(!t.water||t.stream)assert(ground.has(i*10000+j))
  }
 }
}
console.log('60 camera coverage checks passed')
