// Orthographic software render of our game models. No external icon pack or SVG.
// The same primitives are used in the live world and build palette.
import * as T from 'three'
import {deflateSync} from 'node:zlib'
import {writeFileSync,mkdirSync} from 'node:fs'
import {buildingModel} from './building-model.mjs'
import {seeded} from './scenery.mjs'
const geometries={b:new T.BoxGeometry(),c:new T.CylinderGeometry(1,1,1,12),o:new T.IcosahedronGeometry(1,0),h:new T.CylinderGeometry(1,1,1,6)}
const view=new T.Vector3(1,.95,1.42).normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),view).normalize(),up=new T.Vector3().crossVectors(view,right).normalize()
const light=new T.Vector3(-.6,1,.65).normalize()
const colors={cream:0xfff6d8,gold:0xffbe35,steel:0x284859,orange:0xe95c24}
function model(key,put){
 const b=(...a)=>put('b',...a),c=(...a)=>put('c',...a),o=(...a)=>put('o',...a)
 if(key==='wheat'){
  for(const [x,z,r] of [[-.35,0,-.22],[.42,.15,.13],[0,-.3,0]]){
   b(0xa08236,x,.9,z,.12,1.8,.12,0,r)
   for(let i=0;i<3;i++){const y=1.28+i*.32;b(0xe4a51e,x-.14,y,z,.32,.32,.25,0,-.55+r);b(0xffcf48,x+.15,y+.09,z,.32,.32,.25,0,.55+r)}
   b(0xffd768,x,2.1,z,.23,.45,.22,0,r)
  }return
 }
 if(key==='tomato'){
  o(0xe9412d,0,.72,0,.94,.73,.92)
  for(const a of [0,Math.PI/2])b(0x30823d,0,1.4,0,.22,.11,1.05,a)
  b(0x388944,0,1.55,0,.18,.38,.18);return
 }
 if(key==='burger'){
  for(const [col,y,h,r] of [[0xd8912a,.22,.44,1],[0x593426,.5,.22,1],[0x438a38,.68,.14,1.07],[0xd7512d,.81,.12,1],[0xf9b637,1.06,.39,1],[0xfacb64,1.31,.16,.79]])c(col,0,y,0,r,h,r)
  for(const [x,z] of [[0,0],[.47,.07],[-.44,.15],[.1,-.38],[-.12,.44]])b(colors.cream,x,1.42,z,.1,.036,.16)
  return
 }
 if(key==='belt'){
  b(colors.steel,0,.18,0,3.8,.36,1.85)
  for(let i=0;i<7;i++){b(i%2?0x536d78:0x3e5966,-1.62+i*.54,.47,0,.5,.22,1.42)}
  for(const z of [-.88,.88])b(colors.gold,0,.73,z,3.8,.32,.18)
  for(const x of [-1.25,1.25])for(const z of [-.65,.65])b(colors.steel,x,.09,z,.25,.18,.25)
  return
 }
 if(key==='remove'){
  b(0x5b6971,0,1,0,.32,2.35,.32,0,-.65)
  b(0xcf8d37,.57,1.8,0,.7,.5,.55,0,-.65)
  b(0xd05e40,-.8,2.05,0,1.6,.65,.7,0,-.65)
  b(0xf2bc62,-1.33,2.44,0,.45,.75,.75,0,-.65)
  return
 }
 buildingModel(key,put,seeded(912))
 if(key==='port'){
  c(colors.orange,0,1.34,0,1,.61,1)
  c(colors.cream,0,2.86,0,1.18,2.72,1.18)
  c(colors.orange,0,4.43,0,.92,.6,.92);c(colors.orange,0,4.99,0,.59,.61,.59)
  b(colors.steel,0,3.33,1.1,1.21,.83,.22);b(0x47e9e3,0,3.34,1.24,.96,.46,.11)
 }
 if(key==='mill'){
  b(colors.cream,0,4.83,2.42,3.6,.55,.21)
  b(colors.cream,0,4.83,2.42,.55,3.6,.21)
  o(colors.gold,0,4.83,2.65,.53,.53,.48)
 }
}
function crc32(bytes){let crc=-1;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return(crc^-1)>>>0}
function chunk(type,data){const key=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([key,data])));return Buffer.concat([size,key,data,crc])}
function png(px,w,h){
 const ih=Buffer.alloc(13);ih.writeUInt32BE(w);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=6
 const raw=Buffer.alloc(h*(w*4+1));for(let y=0;y<h;y++)Buffer.from(px.buffer,px.byteOffset+y*w*4,w*4).copy(raw,y*(w*4+1)+1)
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
export function renderIcon(key){
 const tris=[],temp=new T.Vector3(),mat=new T.Matrix4(),rot=new T.Quaternion(),scale=new T.Vector3(),normal=new T.Vector3(),ab=new T.Vector3(),ac=new T.Vector3()
 model(key,(shape,tint,x,y,z,w,h,d,yaw=0,roll=0,pitch=0)=>{
  const geometry=geometries[shape],pos=geometry.attributes.position,index=geometry.index
  rot.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));mat.compose(new T.Vector3(x,y,z),rot,scale.set(w,h,d))
  for(let i=0;i<(index?.count??pos.count);i+=3){
   const verts=[0,1,2].map(j=>temp.fromBufferAttribute(pos,index?index.getX(i+j):i+j).applyMatrix4(mat).clone())
   normal.crossVectors(ab.subVectors(verts[1],verts[0]),ac.subVectors(verts[2],verts[0])).normalize()
   if(normal.dot(view)<=0)continue
   const shade=.56+.44*Math.max(0,normal.dot(light))
   const rgb=[tint>>16&255,tint>>8&255,tint&255].map(n=>Math.round(n*shade))
   tris.push({v:verts.map(v=>[v.dot(right),-v.dot(up),v.dot(view)]),rgb})
  }
 })
 const points=tris.flatMap(t=>t.v),minX=Math.min(...points.map(v=>v[0])),maxX=Math.max(...points.map(v=>v[0])),minY=Math.min(...points.map(v=>v[1])),maxY=Math.max(...points.map(v=>v[1]))
 const n=144,out=72,f=(n-16)/Math.max(maxX-minX,maxY-minY),ox=n/2-(minX+maxX)*f/2,oy=n/2-(minY+maxY)*f/2
 const depth=new Float64Array(n*n).fill(-Infinity),pixels=new Uint8Array(n*n*4)
 for(const {v,rgb} of tris){
  const [a,b,c]=v.map(([x,y,z])=>[x*f+ox,y*f+oy,z])
  const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-8)continue
  for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<Math.min(n,Math.ceil(Math.max(a[1],b[1],c[1])));y++)
   for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<Math.min(n,Math.ceil(Math.max(a[0],b[0],c[0])));x++){
    const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den
    const vv=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,ww=1-u-vv
    if(Math.min(u,vv,ww)<-1e-8)continue
    const j=y*n+x,z=u*a[2]+vv*b[2]+ww*c[2]
    if(z<=depth[j])continue
    depth[j]=z;pixels.set([...rgb,255],j*4)
   }
 }
 const result=new Uint8Array(out*out*4)
 for(let y=0;y<out;y++)for(let x=0;x<out;x++){
  const rgb=[0,0,0];let count=0
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){const j=((y*2+dy)*n+x*2+dx)*4;if(pixels[j+3]){count++;for(let c=0;c<3;c++)rgb[c]+=pixels[j+c]}}
  if(count)result.set([...rgb.map(v=>Math.round(v/count)),Math.round(count*255/4)],(y*out+x)*4)
 }
 return png(result,out,out)
}
export const iconKeys=['wheat','tomato','burger','farm','garden','mill','oven','grill','garage','belt','road','storage','port','remove']
export function generateIcons(){
 const assets=Object.fromEntries(iconKeys.map(key=>[key,'data:image/png;base64,'+renderIcon(key).toString('base64')]))
 writeFileSync('icons.generated.mjs','// Generated by render-icons.mjs. Do not edit.\nexport const icons='+JSON.stringify(assets)+'\n')
 if(process.argv.includes('--preview')){mkdirSync('/tmp/mm-icons',{recursive:true});for(const key of iconKeys)writeFileSync('/tmp/mm-icons/'+key+'.png',renderIcon(key))}
}
if(process.argv[1]?.endsWith('/render-icons.mjs'))generateIcons()
