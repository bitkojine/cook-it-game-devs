import * as T from 'three'
import {RADIUS,surface,frame} from './mars/planet.mjs'
import {coordinates,elevation,SEA_LEVEL,MOLA_PPD,molaGrid,MOLA_WIDTH,MOLA_HEIGHT} from './mars/mola.mjs'
import {origin,landscape,spacing} from './world.mjs'
import {MAP_TILT} from './map-camera.js'
import {districtChart,planetPoint,localOffset,dot} from './planet-camera.js'
import {terrainAtlas} from './mars/terrain-atlas.js'
const colors={water:[36,119,150],'red-rock':[179,102,64],forest:[48,111,62],grass:[121,169,85]}
const homeUnit=origin.map(n=>n/RADIUS),localLimit=Math.cos(230/RADIUS)
export function overviewColor(p,resolution=0){
 const at=p.map(n=>n*RADIUS)
 const offset=dot(homeUnit,p)>localLimit?localOffset(origin,p):null
 // Render the actual factory chart in the satellite layer near its origin.
 if(resolution<30&&offset&&Math.hypot(...offset)<230){
  const [x,z]=offset,r=Math.round(z/(spacing*Math.sqrt(.75))),q=Math.round(x/spacing-r/2)
  const t=landscape(q,r)
  return {rgb:colors[t.water?'water':t.forest?'forest':'grass'],height:t.h,shade:1}
 }
 const t=surface(at,7841,resolution)
 const {lat,lon}=coordinates(p)
 const step=Math.max(1/MOLA_PPD,resolution/RADIUS*180/Math.PI)
 const north=elevation(Math.min(90,lat+step),lon),south=elevation(Math.max(-90,lat-step),lon)
 const east=elevation(lat,lon+step),west=elevation(lat,lon-step)
 // Relief shading uses the same data, including submerged basins. Light from NW.
 const shade=1+.28*Math.tanh((north-south+west-east)/Math.max(800,resolution*.045))
 let rgb=colors[t.biome]
 if(t.height<SEA_LEVEL){const depth=Math.min(1,(SEA_LEVEL-t.height)/4700);rgb=[36-18*depth,119-54*depth,150-45*depth]}
 else {
  // A continuous future climate palette keeps real relief readable instead
  // of covering the globe in random biome speckles.
  const upland=Math.max(0,Math.min(1,(t.height-1800)/6200))
  const dry=Math.max(0,Math.min(1,Math.abs(lat)/75))
  const low=[97+45*dry,165-23*dry,85+12*dry],rock=[183,137,94]
  rgb=low.map((n,i)=>n+(rock[i]-n)*upland)
  if(t.height>8000){const snow=Math.min(1,(t.height-8000)/10000);rgb=rgb.map((n,i)=>n+([241,230,212][i]-n)*snow)}
 }
 return {rgb,height:t.height,shade}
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
  const {rgb,height,shade}=overviewColor(p,cam.mpp*Math.max(w/rw,h/rh)),z=Math.sqrt(Math.max(0,1-u*u-v*v))
  const light=Math.max(.56,Math.min(1.19,.73+z*.36-u*.17-v*.15)),relief=Math.max(.78,Math.min(1.22,1+height/25000))
  for(let n=0;n<3;n++)data[k+n]=rgb[n]*light*relief*shade
  data[k+3]=255
 }
}
// The globe is projected per display pixel on the GPU. Only the measured
// elevation source is sampled; no tiny screen-space preview or idle refinement.
export function encodeElevation(grid){
 const data=new Uint8Array(grid.length*4)
 for(let i=0;i<grid.length;i++){const n=grid[i]+32768;data[4*i]=n>>8;data[4*i+1]=n&255;data[4*i+3]=255}
 return data
}
function elevationTexture(grid){
 const tex=new T.DataTexture(encodeElevation(grid),MOLA_WIDTH,MOLA_HEIGHT)
 tex.wrapS=T.RepeatWrapping;tex.wrapT=T.ClampToEdgeWrapping
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
// The local chart stores one value per canonical six metre hex, not
// one texel per screen/world pixel. The shader draws geometric cell edges.
const LOCAL_SIZE=161,LOCAL_ORIGIN=80
function localTexture(){
 const data=new Uint8Array(LOCAL_SIZE*LOCAL_SIZE*4)
 for(let j=0;j<LOCAL_SIZE;j++)for(let i=0;i<LOCAL_SIZE;i++){
  const t=landscape(i-LOCAL_ORIGIN,j-LOCAL_ORIGIN),rgb=colors[t.water?'water':t.forest?'forest':'grass'],k=(j*LOCAL_SIZE+i)*4
  data.set([...rgb,t.h+128],k)
 }
 const tex=new T.DataTexture(data,LOCAL_SIZE,LOCAL_SIZE)
 tex.minFilter=tex.magFilter=T.NearestFilter;tex.needsUpdate=true
 return tex
}
const vertexShader=`
 varying vec2 screenUV;
 void main(){screenUV=uv;gl_Position=vec4(position.xy,0.,1.);}
`
const fragmentShader=`
 uniform sampler2D topo, district, terrainAtlas, terrainIndex;
 uniform float terrainPpd;
 uniform vec2 viewport,poleMean;
 uniform vec3 up,right,down,homeUp,homeEast,homeNorth;
 uniform float mpp,chartTilt;
 uniform vec4 chart;
 varying vec2 screenUV;
 const float R=3389500., PI=3.141592653589793, SEA=-2500.;
 float elev(vec2 uv){
  vec2 b=texture2D(topo,vec2(fract(uv.x),clamp(uv.y,0.,1.))).rg*255.;
  float h=dot(b,vec2(256.,1.))-32768.;
  float edge=clamp(min(uv.y,1.-uv.y)*180.*8.,0.,1.);
  return mix(uv.y<.5?poleMean.x:poleMean.y,h,edge);
 }
 // Read padded tiles from a bounded texture atlas. The same adjacent
 // samples are used on both sides of any tile seam.
 vec3 tileLocation(vec2 uv){
  vec2 cells=vec2(360.,180.)*terrainPpd;
  vec2 samplePos=vec2(fract(uv.x),clamp(uv.y,0.,.999999))*cells;
  vec2 tile=floor(samplePos/128.),size=ceil(cells/128.);
  float slot=floor(texture2D(terrainIndex,(tile+.5)/size).r*255.+.5)-1.;
  vec2 at=vec2(mod(slot,6.),floor(slot/6.))*130.+samplePos-tile*128.+1.;
  return vec3(at,slot);
 }
 float localElev(vec2 loc){
  vec2 b=texture2D(terrainAtlas,loc/780.).rg*255.;
  return dot(b,vec2(256.,1.))-32768.;
 }
 // Designed agricultural infrastructure on future Mars, not a fictional
 // elevation map. Stable metre-scale plots and rows appear as zoom permits.
 vec3 farmCover(vec3 rgb,vec3 p,float h){
  if(mpp>360.)return rgb;
  // Stable tangent-like coordinates from the dominant world axis. At the
  // angular seams the selected material is only future landcover, not relief.
  vec3 a=abs(p);vec2 xy=a.z>=max(a.x,a.y)?p.xy:(a.x>=a.y?p.yz:p.xz);
  xy*=R;
  float detail=1.-smoothstep(70.,200.,mpp);
  if(h<SEA){
   // Long coherent wave bands, no stochastic noise or magnified raster.
   float phase=xy.x*.013+xy.y*.008+sin(xy.y*.003)*1.8;
   float waves=pow(.5+.5*sin(phase),12.);
   float swells=pow(.5+.5*sin(xy.x*.64+xy.y*.42+sin(xy.y*.16)*1.5),12.);
   float ripples=pow(.5+.5*sin(xy.x*2.7+xy.y*1.3+sin(xy.y*.45)*1.8),10.);
   vec3 shimmer=vec3(11.,23.,27.)*(waves*(1.-smoothstep(5.,40.,mpp))+swells*(1.-smoothstep(.7,3.,mpp))+ripples*(1.-smoothstep(.15,.55,mpp)));
   return rgb+detail*shimmer;
  }
  if(h>4200.){
   // Imagined layered exposed rock and snow, not added topographic features.
   float band=fract((xy.y+xy.x*.28)/124.);
   float aa=clamp(mpp/124.,.01,.22);
   float strata=smoothstep(.15-aa,.15+aa,band)*(1.-smoothstep(.85-aa,.85+aa,band));
   vec3 rock=mix(vec3(151.,127.,109.),vec3(210.,207.,194.),strata);
   return mix(rgb,rock,min(.7,detail)*(1.-smoothstep(10.,70.,mpp)));
  }
  // Multiscale farm estates are deliberate layouts: fields, wooded
  // windbreaks, access tracks and varying crop colours.
  vec2 area=floor(xy/768.),f=fract(xy/768.);
  vec2 estate=floor(xy/3072.);
  float districtId=fract(sin(dot(mod(estate,512.),vec2(23.731,47.913)))*43758.5453);
  float id=fract(sin(dot(mod(area,512.),vec2(27.137,79.419)))*43758.5453);
  float aa=clamp(mpp/768.,.0004,.15);
  float margin=min(min(f.x,1.-f.x),min(f.y,1.-f.y));
  float plot=smoothstep(.045-aa,.045+aa,margin);
  vec3 crops=mix(vec3(104.,143.,69.),vec3(177.,172.,90.),id);
  if(id>.79)crops=vec3(71.,122.,69.);
  if(districtId>.78)crops=mix(crops,vec3(60.,112.,70.),.7);
  float estateEdge=min(min(fract(xy.x/3072.),1.-fract(xy.x/3072.)),min(fract(xy.y/3072.),1.-fract(xy.y/3072.)));
  float access=smoothstep(.007-mpp/3072.,.007+mpp/3072.,estateEdge);
  vec3 c=mix(rgb,mix(vec3(121.,117.,88.),mix(vec3(82.,118.,66.),crops,plot),access),.72*detail);
  vec2 sub=fract(xy/64.);
  float edge=min(min(sub.x,1.-sub.x),min(sub.y,1.-sub.y));
  float aa2=clamp(mpp/64.,.002,.25);
  float bed=smoothstep(.045-aa2,.045+aa2,edge);
  c=mix(c,c*mix(.78,1.04,bed),plot*(1.-smoothstep(8.,32.,mpp)));
  float row=fract((id>.5?xy.x:xy.y)/6.);
  float rows=smoothstep(.16-clamp(mpp/6.,.015,.25),.16+clamp(mpp/6.,.015,.25),min(row,1.-row));
  return mix(c,c*mix(.83,1.06,rows),plot*bed*(1.-smoothstep(.65,3.,mpp)));
 }
 vec2 chartHex(vec2 p){
  float r=p.y/(6.*sqrt(.75)),q=p.x/6.-r*.5;
  vec3 cube=vec3(q,r,-q-r),cell=floor(cube+.5),err=abs(cell-cube);
  if(err.x>err.y&&err.x>err.z)cell.x=-cell.y-cell.z;
  else if(err.y>err.z)cell.y=-cell.x-cell.z;
  return cell.xy;
 }
 vec3 palette(float h,float lat){
  if(h<SEA){float d=clamp((SEA-h)/4700.,0.,1.);return vec3(36.,119.,150.)-d*vec3(18.,54.,45.);}
  float upland=clamp((h-1800.)/6200.,0.,1.),dry=clamp(abs(lat)/75.,0.,1.);
  vec3 c=mix(vec3(97.,165.,85.)+dry*vec3(45.,-23.,12.),vec3(183.,137.,94.),upland);
  return mix(c,vec3(241.,230.,212.),clamp((h-8000.)/10000.,0.,1.));
 }
 vec3 homeMarker(vec3 color,vec2 pixel){
  // Screen-space overlay: the entire dot stays visible at the planet limb.
  if(dot(homeUp,up)>0.&&mpp>1.){
   vec2 marker=vec2(dot(homeUp,right),dot(homeUp,down))*R/mpp+viewport*vec2(.5,.46);
   float dist=length(pixel-marker)+10.*(1.-smoothstep(1.,4.,mpp));
   color=mix(color,vec3(20.,45.,57.)/255.,1.-smoothstep(9.,10.,dist));
   color=mix(color,vec3(255.,203.,98.)/255.,1.-smoothstep(7.,8.,dist));
  }
  return color;
 }
 void main(){
  vec2 pixel=vec2(screenUV.x,1.-screenUV.y)*viewport;
  vec2 p=(pixel-viewport*vec2(.5,.46))*mpp/R;
  float d=length(p);
  if(d>1.){
   float halo=max(0.,1.-(d-1.)*70.);
   gl_FragColor=vec4(homeMarker((vec3(11.,24.,36.)+halo*vec3(24.,63.,83.))/255.,pixel),1.);return;
  }
  float z=sqrt(max(0.,1.-dot(p,p)));
  vec3 at=normalize(right*p.x+down*p.y+up*z);
  float lat=asin(clamp(at.z,-1.,1.))*180./PI;
  vec2 uv=vec2(atan(at.y,at.x)/(2.*PI),.5-lat/180.);
  float h=elev(uv);
  float step=max(.25,mpp/R*180./PI);
  float slope=elev(uv-vec2(0.,step/180.))-elev(uv+vec2(0.,step/180.))+elev(uv-vec2(step/360.,0.))-elev(uv+vec2(step/360.,0.));
  float relScale=max(800.,mpp*.045);
  if(terrainPpd>4.){
   vec3 tl=tileLocation(uv);
   if(tl.z>=0.){
    h=localElev(tl.xy);
    // One source sample, not one display pixel. Padded edge data
    // permits continuous relief even for exact tile boundary points.
    slope=localElev(tl.xy-vec2(0.,.5))-localElev(tl.xy+vec2(0.,.5))+localElev(tl.xy-vec2(.5,0.))-localElev(tl.xy+vec2(.5,0.));
    relScale=max(60.,800.*4./terrainPpd);
   }
  }
  float rel=clamp(slope/relScale,-8.,8.);float ex=exp(2.*rel);float shade=1.+.28*(ex-1.)/(ex+1.);
  vec3 rgb=farmCover(palette(h,lat),at,h);
  // Keep the metre coordinates camera-relative. Projecting an absolute
  // planet vector back to metres quantizes the hex edges at high DPR.
  if(chartTilt>0.){
   vec2 plane=(pixel-viewport*vec2(.5,.46))*mpp;
   mat2 axes=mat2(chart.z,-chart.w,chart.w,chart.z);
   vec2 local=chart.xy+axes*vec2(plane.x,plane.y/chartTilt);
   vec4 t=texture2D(district,(chartHex(local)+80.5)/161.);
   float weight=(1.-smoothstep(115.,230.,length(local)))*(1.-smoothstep(4.,18.,mpp))
               *(1.-smoothstep(230.,460.,length(chart.xy)));
   rgb=mix(rgb,t.rgb*255.,weight);h=mix(h,t.a*255.-128.,weight);shade=mix(shade,1.,weight);
  }
  float light=clamp(.73+z*.36-p.x*.17-p.y*.15,.56,1.19);
  vec3 color=rgb*light*clamp(1.+h/25000.,.78,1.22)*shade/255.;
  gl_FragColor=vec4(clamp(homeMarker(color,pixel),0.,1.),1.);
 }
`
export function makePlanetOverview(renderer){
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10)
 camera.position.z=2
 const {up:homeUp,east:homeEast,north:homeNorth}=frame(origin)
 const vector=v=>new T.Vector3(...v)
 const tiles=terrainAtlas()
 const grid=molaGrid(),mean=row=>grid.subarray(row*MOLA_WIDTH,(row+1)*MOLA_WIDTH).reduce((a,b)=>a+b,0)/MOLA_WIDTH
 const uniforms={...tiles.uniforms,chart:{value:new T.Vector4()},chartTilt:{value:0},topo:{value:elevationTexture(grid)},poleMean:{value:new T.Vector2(mean(0),mean(MOLA_HEIGHT-1))},district:{value:localTexture()},viewport:{value:new T.Vector2()},mpp:{value:0},
  up:{value:new T.Vector3()},right:{value:new T.Vector3()},down:{value:new T.Vector3()},
  homeUp:{value:vector(homeUp)},homeEast:{value:vector(homeEast)},homeNorth:{value:vector(homeNorth)}}
 const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false,toneMapped:false})
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);mesh.frustumCulled=false;scene.add(mesh)
 return {update(cam,w,h){tiles.update(cam,w,h,renderer.getPixelRatio())},elevation:tiles.elevation,revision:tiles.revision,status:tiles.status,ppd:tiles.ppd,suspend:tiles.suspend,render(cam,w,h){
  const local=districtChart(cam,origin)
  uniforms.chartTilt.value=local?MAP_TILT:0
  if(local)uniforms.chart.value.set(local.cx,local.cz,Math.cos(local.angle),Math.sin(local.angle))
  uniforms.viewport.value.set(w,h);uniforms.mpp.value=cam.mpp
  for(const name of ['up','right','down'])uniforms[name].value.fromArray(cam[name])
  renderer.render(scene,camera)
 }}
}
