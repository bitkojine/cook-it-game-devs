import {test} from 'node:test';import assert from 'node:assert/strict';import {sourceAt,planTile,assembleTile,fetchStripe,levelForScale} from '../../mars/mola-tiles.mjs'
test('official source file boundaries, including date line and polar limits',()=>{
 assert.equal(sourceAt(16,0,0).file,'megt90n000eb.img');assert.equal(sourceAt(32,0,0).width,11520)
 assert.equal(sourceAt(64,11520,5760).file,'megt00n180gb.img');assert.equal(sourceAt(128,-1,256).file,'megt88n270hb.img');assert.equal(sourceAt(128,0,255),null);assert.equal(sourceAt(128,0,178*128),null)
 assert.equal(sourceAt(128,90*128,46*128).file,'megt44n090hb.img');assert.equal(sourceAt(128,0,134*128).file,'megt44s000hb.img')
})
test('border padding stitches exact signed samples across file boundaries',()=>{
 const p=planTile(128,90,46);assert.equal(p.width,130);assert.equal(p.height,130);assert.equal(p.groups.length,4)
 const data=new Map(p.groups.map(g=>[g.url,new Uint8Array(g.end-g.start+1).fill(g.east===0?90:120)]));const out=assembleTile(p,data);const row=70*p.width*2;assert.equal(out[row],90);assert.equal(out[row+2],120);assert.equal(out.length,130*130*2)
 assert.throws(()=>assembleTile(p,new Map()),/range length/)
})
test('range request rejects full files, truncated content or incorrect coordinates',async()=>{
 const g=planTile(16,0,0).groups[0];const length=g.end-g.start+1
 const valid=()=>new Response(new Uint8Array(length),{status:206,headers:{'Content-Range':`bytes ${g.start}-${g.end}/${g.total}`}})
 assert.equal((await fetchStripe(g,valid)).length,length);await assert.rejects(fetchStripe(g,()=>new Response('wrong')));await assert.rejects(fetchStripe(g,()=>new Response('x',{status:206,headers:{'Content-Range':`bytes ${g.start}-${g.end}/${g.total}`}})))
})
test('zoom selects finest legitimate measured level, not imaginary detail',()=>{assert.equal(levelForScale(20000,0),4);assert.equal(levelForScale(1600,0),32);assert.equal(levelForScale(100,0),128);assert.equal(levelForScale(.2,89),64)})
