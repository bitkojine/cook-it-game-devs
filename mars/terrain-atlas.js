import * as T from 'three'
import {coverage} from './tile-coverage.mjs'
import {TILE} from './mola-tiles.mjs'
import {elevation} from './mola.mjs'
const CELL=TILE+2,SIDE=6,ATLAS=CELL*SIDE,CACHE_LIMIT=96
const byteTexture=(data,w,h,format)=>{
 const t=new T.DataTexture(data,w,h,format);t.minFilter=t.magFilter=T.NearestFilter;t.needsUpdate=true;return t
}
export function terrainAtlas(fetcher=fetch){
 const data=new Uint8Array(ATLAS*ATLAS*2),atlas=byteTexture(data,ATLAS,ATLAS,T.RGFormat)
 atlas.minFilter=atlas.magFilter=T.LinearFilter
 const blank=byteTexture(new Uint8Array(1),1,1,T.RedFormat)
 const uniforms={terrainAtlas:{value:atlas},terrainIndex:{value:blank},terrainPpd:{value:4}}
 const cache=new Map(),pending=new Map(),attempts=new Map();let desired=null,displayed='4',displayedPlan=null,revision=0,debounce=0,status='ready',active=0,retryTimer=0,readyAt=0
 function publish(plan){
  if(plan.key!==desired?.key||plan.key===displayed||!plan.tiles.every(t=>cache.has(t.key)))return
  const indices=new Uint8Array(plan.cols*plan.rows)
  data.fill(0)
  plan.tiles.forEach((t,i)=>{
   const bytes=cache.get(t.key),x0=i%SIDE*CELL,y0=Math.floor(i/SIDE)*CELL
   indices[t.y*plan.cols+t.x]=i+1
   // Convert signed big-endian metres to the same unsigned representation
   // as the base texture; the high and low bytes bilinearly interpolate.
   for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++){
    const a=2*(y*t.width+x),b=2*((y+y0)*ATLAS+x+x0)
    data[b]=bytes[a]^128;data[b+1]=bytes[a+1]
   }
  })
  atlas.needsUpdate=true
  if(uniforms.terrainIndex.value!==blank)uniforms.terrainIndex.value.dispose()
  uniforms.terrainIndex.value=byteTexture(indices,plan.cols,plan.rows,T.RedFormat)
  uniforms.terrainPpd.value=plan.ppd
  displayed=plan.key;displayedPlan=plan;status='ready';revision++
 }
 function remember(key,bytes){
  cache.delete(key);cache.set(key,bytes)
  for(const k of cache.keys()){if(cache.size<=CACHE_LIMIT)break;if(!desired?.tiles.some(t=>t.key===k)&&!displayedPlan?.tiles.some(t=>t.key===k))cache.delete(k)}
 }
 function pump(){
  const target=desired
  if(!target||target.ppd===4)return
  if(Date.now()<readyAt){clearTimeout(debounce);debounce=setTimeout(pump,readyAt-Date.now());return}
  publish(target)
  for(const t of target.tiles){
   if(active>=3)break
   if(cache.has(t.key)||pending.has(t.key)||(attempts.get(t.key)||0)>=3)continue
   active++
   pending.set(t.key,true)
   void (async()=>{
    try{
     const r=await fetcher('/terrain/mola-v2/'+t.key+'.bin',{signal:AbortSignal.timeout(25000)})
     if(!r.ok)throw new Error('HTTP '+r.status)
     const bytes=new Uint8Array(await r.arrayBuffer())
     if(bytes.length!==t.width*t.height*2)throw new Error('Terrain tile size mismatch')
     remember(t.key,bytes)
    }catch(e){if(desired?.key===target.key){attempts.set(t.key,(attempts.get(t.key)||0)+1);status='waiting';clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(desired?.key===target.key){status='loading';pump();if(target.tiles.some(t=>(attempts.get(t.key)||0)>=3&&!cache.has(t.key)))status='waiting'}},3000)}}
    finally{active--;pending.delete(t.key);if(desired?.key!==target.key||status!=='waiting')pump();else publish(target)}
   })()
  }
 }
 return {uniforms,elevation(lat,lon){
  const p=displayedPlan;if(!p)return elevation(lat,lon)
  const sx=lon*p.ppd,sy=Math.min(180*p.ppd-1e-6,(90-lat)*p.ppd),tx=Math.floor(sx/128),ty=Math.floor(sy/128),t=p.tiles.find(t=>t.x===tx&&t.y===ty),buf=t&&cache.get(t.key)
  if(!buf)return elevation(lat,lon)
  const x=sx-tx*128+.5,y=sy-ty*128+.5,i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j
  const get=(a,b)=>{const k=(b*t.width+a)*2;return ((buf[k]<<8|buf[k+1])<<16)>>16}
  return (get(i,j)*(1-f)+get(i+1,j)*f)*(1-g)+(get(i,j+1)*(1-f)+get(i+1,j+1)*f)*g
 },revision:()=>revision,status:()=>status,ppd:()=>uniforms.terrainPpd.value,
  update(cam,w,h,dpr){
   const plan=coverage(cam,w,h,dpr)
   if(plan.key===desired?.key)return
   desired=plan;attempts.clear();clearTimeout(debounce);clearTimeout(retryTimer);readyAt=Date.now()+450
   // Finish already-issued immutable requests. Aborting and immediately
   // replacing them could leave orphaned upstream requests occupying capacity.
   if(plan.ppd===4){uniforms.terrainPpd.value=4;displayed='4';displayedPlan=null;status='ready';revision++;return}
   if(plan.key===displayed){status='ready';return}
   status='loading'
   if(plan.tiles.every(t=>cache.has(t.key)))publish(plan)
   else debounce=setTimeout(pump,450)
  },
  suspend(){clearTimeout(debounce);clearTimeout(retryTimer);desired=null}
 }
}
