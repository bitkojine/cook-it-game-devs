import {planTile,assembleTile,fetchStripe,TILE} from './mola-tiles.mjs'
const requests=new Set(),MAX_ACTIVE=6
const stripeCaches=new WeakMap()
function sharedStripe(g,fetcher){
 let state=stripeCaches.get(fetcher);if(!state){state={cache:new Map()};stripeCaches.set(fetcher,state)}
 const key=g.url+':'+g.start+'-'+g.end,old=state.cache.get(key)
 if(old&&Date.now()-old.at<60000){state.cache.delete(key);state.cache.set(key,old);return Promise.resolve(old.bytes)}
 // Workers cannot share request-owned I/O promises between incoming
 // requests. Only complete byte arrays are reused between invocations.
 return fetchStripe(g,fetcher).then(bytes=>{state.cache.set(key,{bytes,at:Date.now()});while(state.cache.size>4)state.cache.delete(state.cache.keys().next().value);return bytes})
}
const headers={'Content-Type':'application/octet-stream','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'}
const error=(status,message)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store',...(status===503?{'Retry-After':'3'}:{})}})
export function tileAddress(path){
 const m=/^\/terrain\/mola-v2\/(16|32|64|128)\/(0|[1-9]\d{0,2})\/(0|[1-9]\d{0,2})\.bin$/.exec(path)
 if(!m)return null
 const [ppd,x,y]=m.slice(1).map(Number)
 if(x>=Math.ceil(360*ppd/TILE)||y>=Math.ceil(180*ppd/TILE)||(ppd===128&&(y*TILE-1<256||(y+1)*TILE>=178*ppd)))return null
 const width=Math.min(TILE,360*ppd-x*TILE)+2,height=Math.min(TILE,180*ppd-y*TILE)+2
 return {ppd,x,y,width,height,key:`mola-v2/${ppd}/${x}/${y}.bin`}
}
export async function serveTerrain(req,bucket,fetcher=fetch){
 if(req.method!=='GET')return error(405,'GET required')
 const addr=tileAddress(new URL(req.url).pathname)
 if(!addr)return error(404,'Unknown terrain tile')
 if(!bucket)return error(503,'Terrain storage unavailable')
 const size=addr.width*addr.height*2
 try{
  const cached=await bucket.get(addr.key)
  if(cached){
   if(cached.size!==size)throw new Error('Stored terrain tile length mismatch')
   return new Response(cached.body,{headers:{...headers,'Content-Length':String(size)}})
  }
  if(requests.has(addr.key)||requests.size>=MAX_ACTIVE)return error(503,'Terrain source busy')
  requests.add(addr.key)
  try{
   const plan=planTile(addr.ppd,addr.x,addr.y)
   const stripes=new Map()
   for(const g of plan.groups)stripes.set(g.url,await sharedStripe(g,fetcher))
   const bytes=assembleTile(plan,stripes)
   if(bytes.length!==size)throw new Error('Unexpected terrain tile length')
   await bucket.put(addr.key,bytes,{httpMetadata:{contentType:headers['Content-Type'],cacheControl:headers['Cache-Control']}})
   return new Response(bytes,{headers:{...headers,'Content-Length':String(size)}})
  }finally{requests.delete(addr.key)}
 }catch(e){console.error(JSON.stringify({event:'terrain_tile_failure',tile:addr.key,error:String(e.message||e)}));return error(502,'NASA terrain tile temporarily unavailable')}
}
