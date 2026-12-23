import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {nodes,shape} from './rules.js'
const teal=0x327367,cream=0xe6d6a2,black=0x111912,red=0xb73824
const pos=k=>[(k%3-1)*3.1,(Math.floor(k/3)-1)*3.1+.68]
const colors=[0xff654b,0xffcf78,0x83eeee,0xff654b,0xffcf78,0x83eeee]
export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.setPixelRatio(Math.min(2,devicePixelRatio))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.1,80)
 scene.background=new T.Color(0x193449)
 cam.position.set(0,23,20);cam.lookAt(0,0,0)
 const key=new T.DirectionalLight(0xffe6a2,2.1)
 key.position.set(-5,12,-4);key.castShadow=true
 Object.assign(key.shadow.camera,{left:-10,right:10,top:11,bottom:-11,near:1,far:32})
 key.shadow.mapSize.set(1024,1024);key.shadow.bias=-.0006;key.shadow.normalBias=.026
 const sunlight=new T.PointLight(0xffde9d,26,11),tube=new T.PointLight(0xc3ebff,24,11)
 sunlight.position.set(3,3,-2);tube.position.set(-3,4,0)
 scene.add(key,sunlight,tube,new T.HemisphereLight(0xfff8ec,0x94bbdf,1.65))
 const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,24,16),disk=new T.CylinderGeometry(1,1,1,32)
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.58})
 const parts=[]
 function fixed(geom,color,x,y,z,w,h,d,r=0){
  const g=geom.index?geom.toNonIndexed():geom.clone()
  g.scale(w,h,d);g.rotateY(r);g.translate(x,y,z)
  const rgb=new T.Color(color),arr=new Float32Array(g.attributes.position.count*3)
  for(let i=0;i<arr.length;i+=3)rgb.toArray(arr,i)
  g.setAttribute('color',new T.BufferAttribute(arr,3));parts.push(g)
 }
 const b=(...a)=>fixed(box,...a),c=(...a)=>fixed(disk,...a)
 function mesh(parent,g,color,x,y,z,w,h,d,lit=false){
  const m=new T.Mesh(g,lit?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.37}))
  m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
 }
 // Checkerboard porcelain, deep grout and a cutaway wall.
 b(black,0,-.46,.3,10.94,.8,11)
 for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
  b((i+j)%2?0x578590:0xe6d6aa,i,-.064,j+.3,.977,.12,.977)
  for(let q=0;q<2;q++)b(q?0x647065:0x7d8467,i,q+.45,-5.18,.97,.965,.35)
 }
 b(0x1e332d,0,2.2,-5.45,11,4.6,.5)
 for(let i=-26;i<=26;i++)b(i%2?0x5495a6:0x95c6c2,i*.205,3.15,-5.13,.205,2.3,.09)
 for(const i of [-1,1]){
  b(teal,5.46*i,.47,.3,.2,1.1,11)
  b(cream,5.46*i,1.04,.3,.23,.06,11)
  b(black,5.46*i,2.12,-4.18,.26,4.3,2.2)
 }
 b(red,0,-.3,5.81,10.9,.12,.04)
 // Range, sink, brass fittings and freezer.
 for(const x of [-3.9,-2.36,-.82,.72,2.26]){
  b(teal,x,.8,-4.09,1.49,1.6,1.74)
  b(0x194336,x,.72,-3.22,1.4,1.28,.06)
  b(teal,x,.72,-3.17,1.27,1.17,.06)
  b(cream,x,1.13,-3.1,.64,.065,.09)
 }
 b(cream,-.85,1.68,-4.09,7.88,.18,1.94)
 for(const x of [-4.16,-3.28])for(const z of [-4.48,-3.64]){
  c(black,x,1.8,z,.38,.07,.38);c(red,x,1.85,z,.26,.04,.26);c(black,x,1.89,z,.19,.04,.19)
 }
 b(black,-1.05,1.8,-4.02,2.28,.05,1.26);b(0x51938a,-1.05,1.84,-4.02,2,.04,1)
 b(cream,-1,2.17,-4.76,.12,.9,.13);b(cream,-1,2.59,-4.5,.12,.12,.65)
 for(let i=0;i<7;i++)c(i%2?cream:0xadb89a,1.25,1.82+i*.08,-4,.59,.074,.59)
 b(0x8eaa8b,4.1,1.88,-4,2.03,3.76,2.05)
 for(const y of [1.19,3.06]){
  b(cream,4.1,y,-2.92,1.98,y>2?1.26:2.33,.16)
  b(black,3.38,y,-2.78,.09,.75,.13)
 }
 b(red,4.4,2.99,-2.8,.4,.32,.05,.1)
 b(black,0,3.4,-5,4.64,2.23,.26)
 // The window looks out on a sunlit, slowly moving paper seascape.
 const vista=new T.Group();scene.add(vista)
 vista.position.set(0,3.54,-4.73);vista.rotation.x=-.58
 const cutout=(g,col,x,y,z,w,h,d)=>mesh(vista,g,col,x,y,z,w,h,d,true)
 cutout(box,0x6fd6ff,0,0,0,4.35,1.92,.05)
 cutout(ball,0xffdb53,1.14,.28,.06,.51,.51,.04)
 cutout(box,0x207cbd,0,-.55,.14,4.35,.82,.04)
 const sail=cutout(new T.ConeGeometry(.29,.64,3),0xfff1cc,-.8,-.01,.22,1,1,1)
 const boat=cutout(box,0xff714a,-.8,-.36,.22,.79,.13,.06)
 for(let i=0;i<8;i++)cutout(box,0x8be4f3,i*.53-1.85,-.56-(i%3)*.1,.19,.3,.045,.02)
 for(const x of [-1.52,-1.23,-.94])cutout(ball,0xfffaf0,x,x===-1.23?.57:.49,.13,.32,.14,.05)
 for(const x of [-4.42,-3.5])b(0x253126,x,3.27,-4.69,.86,1.95,.81)
 mesh(scene,box,0xbfffd8,-3.85,2.24,-4.32,2.19,.1,.16,true)
 const room=new T.Mesh(mergeGeometries(parts),mat)
 room.receiveShadow=room.castShadow=true;scene.add(room);renderer.shadowMap.needsUpdate=true
 const drain=new T.Group();scene.add(drain);drain.position.z=.68
 for(const [r,y,col] of [[1.14,.08,black],[1,.16,0xab9d67],[.86,.24,black]])mesh(drain,disk,col,0,y,0,r,.12,r)
 for(let i=-2;i<=2;i++)mesh(drain,box,0xd3ff50,i*.28,.32,0,.09,.05,1.4-.12*i*i,true)
 const spots=[],belts=[]
 const spores=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.MeshStandardMaterial({roughness:.37}),88)
 const transfer=new T.InstancedMesh(new T.IcosahedronGeometry(.21,0),new T.MeshStandardMaterial(),8)
 scene.add(spores,transfer)
 const transform=new T.Object3D(),tint=new T.Color()
 spores.frustumCulled=transfer.frustumCulled=false
 for(const k of nodes){
  const [x,z]=pos(k),group=new T.Group();scene.add(group);group.position.set(x,.04,z)
  const dirt=new T.Group();group.add(dirt)
  const plate=mesh(dirt,disk,cream,0,.11,0,1.09,.17,1.09)
  const rim=mesh(dirt,new T.TorusGeometry(.96,.074,8,36),0xf2eed9,0,.21,0,1,1,1);rim.rotation.x=Math.PI/2
  const pad=mesh(group,disk,0x141812,0,.34,0,.68,.1,.68)
  const glyph=mesh(group,box,cream,0,.43,0,.42,.42,.42,true)
  glyph.rotation.x=-Math.PI/2
  const belt=new T.Group();scene.add(belt);belt.position.set(x,.15,z)
  mesh(belt,box,black,1.55,0,0,3.1,.13,.61)
  for(const sign of [-1,1])mesh(belt,box,0xb4a584,1.55,.09,sign*.29,3.1,.07,.055)
  const arrows=Array.from({length:5},()=>mesh(belt,new T.ConeGeometry(.19,.28,3),0xdfff56,0,.16,0,1,1,1,true))
  arrows.forEach(a=>a.rotation.z=-Math.PI/2)
  spots[k]={group,plate,rim,dirt,glyph,pad};belts[k]={belt,arrows}
 }
 const glyphs=[4,48,3,12,4,10].map((n,i)=>{
  const s=new T.Shape()
  for(let j=0;j<n;j++){
   let a=Math.PI/2+j*2*Math.PI/n+(i===4?Math.PI/4:0),r=i===5&&j%2?.46:1
   let x=Math.cos(a)*r,y=Math.sin(a)*r
   if(i===3)[x,y]=[[-1,.32],[-.32,.32],[-.32,1],[.32,1],[.32,.32],[1,.32],[1,-.32],[.32,-.32],[.32,-1],[-.32,-1],[-.32,-.32],[-1,-.32]][j]
   j?s.lineTo(x,y):s.moveTo(x,y)
  }
  return new T.ShapeGeometry(s)
 })
 const brush=new T.Group();scene.add(brush)
 const head=mesh(brush,box,0xdfff50,0,.5,0,1,.23,.44)
 mesh(brush,box,cream,.46,1.3,0,.12,1.8,.12).rotation.z=-.49
 const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:0xeaff46}));scene.add(line)
 let w,h,scale,cy
 function resize(){
  w=innerWidth;h=innerHeight;renderer.setSize(w,h,false)
  const wide=h<=650
  scale=Math.max(1,Math.min(w/(wide?22:11.85),(h-(wide?8:344))/11.85,83))
  cy=wide?h*.59:(h-106)/2+scale*1.14
  cam.left=-w/2/scale;cam.right=-cam.left;cam.top=cy/scale;cam.bottom=(cy-h)/scale;cam.updateProjectionMatrix()
 }
 resize()
 function pick(x,y){
  let k=-1,best=1.44
  const a=(x-w/2)/scale,b=((y-cy)/scale+.25)/.755
  for(let i=0;i<9;i++){const [u,v]=pos(i),d=Math.hypot(u-a,v-b);if(d<best){best=d;k=i}}
  return {k,x:a,z:b}
 }
 function draw(s,t,drag,selected){
  if(w!==innerWidth||h!==innerHeight)resize()
  sail.position.x=boat.position.x=1.48*Math.sin(t*.21)
  sail.position.y=-.01+.038*Math.sin(t*2)
  boat.position.y=sail.position.y-.35
  drain.rotation.y=t*.66
  brush.visible=!!drag&&!drag.link;line.visible=!!drag&&drag.link
  if(drag){
   brush.position.set(drag.x,.2,drag.z);head.scale.z=selected%3===0?.44:.89
   const [x,z]=pos(drag.from),p=line.geometry.attributes.position
   p.setXYZ(0,x,.56,z);p.setXYZ(1,drag.x,.56,drag.z);p.needsUpdate=true;line.frustumCulled=false
  }
  spores.count=transfer.count=0
  for(const k of nodes){
   const {plate,rim,dirt,glyph,pad}=spots[k],i=shape(s,k),kind=i%3,clean=!!s.clean[k]
   const {belt,arrows}=belts[k],to=s.links[k]
   dirt.visible=!clean;plate.visible=rim.visible=kind===1
   dirt.scale.setScalar(drag?.from===k&&!clean?1-.6*drag.work:1)
   if(!clean)for(let j=0;j<11;j++){
    const [x,z]=pos(k),a=j*2.4,r=Math.sqrt(j)*.32*dirt.scale.x
    const size=(kind===0?.45:kind===1?.26:.15)*dirt.scale.x
    transform.position.set(x+Math.cos(a)*r,kind===1?.28:kind===0?.065:.16,z+Math.sin(a)*r)
    transform.scale.set(size,size*(kind===0?.12:.64),size)
    transform.updateMatrix()
    spores.setMatrixAt(spores.count,transform.matrix)
    spores.setColorAt(spores.count++,tint.setHex([0xe87825,0x8b470e,0x2a6670][kind]))
   }
   glyph.geometry=clean?glyphs[1]:glyphs[i]
   glyph.material.color.setHex(clean?0xdfff50:colors[i])
   glyph.scale.setScalar(clean?.2:(selected===i?.5+.055*Math.sin(t*6):.4))
   pad.material.color.setHex(selected===i&&!clean?0x402420:black)
   belt.visible=to!=null
   if(belt.visible){
    const [x,z]=pos(k),[u,v]=pos(to)
    // Each connected machine sends waste along its entire path to the drain.
    let origin=k,phase=(t*.74+k*.47)%9
    while(phase>=1&&origin!==4){origin=s.links[origin];phase--}
    if(origin!==4){
     const [a,b]=pos(origin),[e,f]=pos(s.links[origin])
     transform.position.set(a+(e-a)*phase,.56,b+(f-b)*phase)
     transform.scale.setScalar(1);transform.rotation.set(t,t*2,0);transform.updateMatrix()
     transfer.setMatrixAt(transfer.count,transform.matrix)
     transfer.setColorAt(transfer.count++,tint.setHex(colors[i]))
     transform.rotation.set(0,0,0)
    }
    belt.rotation.y=-Math.atan2(v-z,u-x)
    arrows.forEach((m,j)=>m.position.x=((t*2+j)%5)*.62)
   }
  }
  for(const pool of [spores,transfer]){
   pool.instanceMatrix.needsUpdate=true
   if(pool.instanceColor)pool.instanceColor.needsUpdate=true
  }
  renderer.render(scene,cam)
 }
 return {draw,pick}
}
