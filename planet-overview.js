import * as T from 'three'
import {RADIUS,surface} from './mars/planet.mjs'
import {origin,landscape,spacing} from './world.mjs'
import {planetPoint,planetScreen,localOffset,dot} from './planet-camera.js'
const colors={water:[36,119,150],'red-rock':[179,102,64],forest:[48,111,62],grass:[121,169,85]}
const homeUnit=origin.map(n=>n/RADIUS),localLimit=Math.cos(230/RADIUS)
export function overviewColor(p,resolution=0){
 const at=p.map(n=>n*RADIUS)
 const offset=dot(homeUnit,p)>localLimit?localOffset(origin,p):null
 // Render the actual factory chart in the satellite layer near its origin.
 if(offset&&Math.hypot(...offset)<230){
  const [x,z]=offset,r=Math.round(z/(spacing*Math.sqrt(.75))),q=Math.round(x/spacing-r/2)
  const t=landscape(q,r)
  return {rgb:colors[t.water?'water':t.forest?'forest':'grass'],height:t.h}
 }
 const t=surface(at,7841,resolution)
 return {rgb:colors[t.biome],height:t.height}
}
// Paint a bounded screen-space projection of the actual spherical surface.
// Near terrain is sampled more finely as the camera approaches it. The
// raster never grows with the number of square metres in the viewport.
export function paintPlanetRows(data,rw,rh,cam,w,h,from,to){
 for(let j=from;j<to;j++)for(let i=0;i<rw;i++){
  const x=(i+.5)*w/rw,y=(j+.5)*h/rh,p=planetPoint(cam,w,h,x,y),k=(j*rw+i)*4
  const u=(x-w/2)*cam.mpp/RADIUS,v=(y-h*.46)*cam.mpp/RADIUS
  if(!p){
   const halo=Math.max(0,1-(Math.hypot(u,v)-1)*70)
   data[k]=11+halo*24;data[k+1]=24+halo*63;data[k+2]=36+halo*83;data[k+3]=255;continue
  }
  const {rgb,height}=overviewColor(p,cam.mpp*Math.max(w/rw,h/rh)),z=Math.sqrt(Math.max(0,1-u*u-v*v))
  const light=Math.max(.56,Math.min(1.19,.73+z*.36-u*.17-v*.15)),relief=Math.max(.78,Math.min(1.22,1+height/2500))
  for(let n=0;n<3;n++)data[k+n]=rgb[n]*light*relief
  data[k+3]=255
 }
}
export function makePlanetOverview(renderer){
 const raster=document.createElement('canvas'),ctx=raster.getContext('2d',{alpha:false})
 const texture=new T.CanvasTexture(raster)
 texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
 camera.position.z=2
 const material=new T.MeshBasicMaterial({map:texture,toneMapped:false})
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);scene.add(mesh)
 let key='',refine=null
 function dimensions(w,h,short,long){
  const ratio=Math.min(1,short/Math.min(w,h),long/Math.max(w,h))
  return [Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio))]
 }
 function commit(im,cam,w,h){
  const rw=im.width,rh=im.height
  if(raster.width!==rw||raster.height!==rh){raster.width=rw;raster.height=rh}
  ctx.putImageData(im,0,0)
  const home=planetScreen(cam,w,h,origin)
  if(home&&home[0]>=0&&home[0]<=w&&home[1]>=0&&home[1]<=h){
   const x=home[0]*rw/w,y=home[1]*rh/h
   ctx.beginPath();ctx.arc(x,y,Math.max(1.2,9*rw/w),0,2*Math.PI);ctx.fillStyle='#ffcb62';ctx.fill();ctx.strokeStyle='#142d39';ctx.lineWidth=Math.max(.5,2*rw/w);ctx.stroke()
  }
  texture.needsUpdate=true
 }
 return {render(cam,w,h){
  const next=JSON.stringify([cam,w,h])
  if(next!==key){
   // During motion paint a small LOD immediately, then refine only when
   // the view stays unchanged. No long synchronous high-resolution render.
   key=next
   const [rw,rh]=dimensions(w,h,48,90),im=ctx.createImageData(rw,rh)
   paintPlanetRows(im.data,rw,rh,cam,w,h,0,rh);commit(im,cam,w,h)
   const [fw,fh]=dimensions(w,h,240,480)
   refine={im:ctx.createImageData(fw,fh),row:0,start:performance.now()+90}
  }else if(refine&&performance.now()>=refine.start){
   const {im}=refine,end=performance.now()+5
   do{
    paintPlanetRows(im.data,im.width,im.height,cam,w,h,refine.row,refine.row+1)
    refine.row++
   }while(refine.row<im.height&&performance.now()<end)
   if(refine.row===im.height){commit(im,cam,w,h);refine=null}
  }
  renderer.render(scene,camera)
 }}
}
