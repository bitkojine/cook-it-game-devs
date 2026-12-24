// NASA MOLA MEGDR v2.0 immutable data layout. 128 ppd covers 88N–88S;
// 64 ppd covers the poles. Exact signed big-endian metres, no invented relief.
// https://pds-geosciences.wustl.edu/missions/mgs/megdr.html
const ROOT='https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/'
export const LEVELS=Object.freeze([4,16,32,64,128]);export const TILE=128
const mod=(n,m)=>(n%m+m)%m
const latTag=n=>String(Math.abs(n)).padStart(2,'0')+(n<0?'s':'n')
export function sourceAt(ppd,x,y){
 if(!LEVELS.includes(ppd)||!Number.isInteger(x)||!Number.isInteger(y)||y<0||y>=180*ppd)throw new RangeError('Invalid MOLA sample')
 x=mod(x,360*ppd)
 if(ppd===128&&(y<2*ppd||y>=178*ppd))return null
 const spanX=ppd<64?360:ppd===64?180:90,spanY=ppd<64?180:ppd===64?90:44
 const row0=ppd===128?2*ppd:0,col=Math.floor(x/(spanX*ppd)),row=Math.floor((y-row0)/(spanY*ppd))
 const north=90-row0/ppd-row*spanY,east=col*spanX,width=spanX*ppd,height=spanY*ppd
 const suffix={4:'cb',16:'eb',32:'fb',64:'gb',128:'hb'}[ppd]
 const file=`megt${latTag(north)}${String(east).padStart(3,'0')}${suffix}.img`,url=ROOT+`meg${String(ppd).padStart(3,'0')}/`+file
 return {url,file,width,height,x:x-col*width,y:y-row0-row*height,north,east,ppd}
}
// Plan a padded tile from exact source rows. Each source receives a bounded
// contiguous row range, regardless of how many output columns use it.
export function planTile(ppd,tileX,tileY){
 if(!LEVELS.includes(ppd)||!Number.isInteger(tileX)||!Number.isInteger(tileY)||tileX<0||tileY<0||tileX>=Math.ceil(360*ppd/TILE)||tileY>=Math.ceil(180*ppd/TILE))throw new RangeError('Invalid tile coordinate')
 const width=Math.min(TILE,360*ppd-tileX*TILE),height=Math.min(TILE,180*ppd-tileY*TILE),outW=width+2,outH=height+2,groups=new Map()
 for(let j=0;j<outH;j++)for(let i=0;i<outW;i++){
  const y=Math.min(180*ppd-1,Math.max(0,tileY*TILE+j-1)),x=tileX*TILE+i-1
  const src=sourceAt(ppd,x,y);if(!src)throw new RangeError('128 ppd polar boundary requires a lower measured level')
  let g=groups.get(src.url);if(!g){g={...src,firstRow:src.y,lastRow:src.y,copies:[]};groups.set(src.url,g)}
  g.firstRow=Math.min(g.firstRow,src.y);g.lastRow=Math.max(g.lastRow,src.y);g.copies.push([src.x,src.y,(j*outW+i)*2])
 }
 return {ppd,tileX,tileY,width:outW,height:outH,groups:[...groups.values()].map(g=>({...g,start:g.firstRow*g.width*2,end:(g.lastRow+1)*g.width*2-1,total:g.width*g.height*2}))}
}
export function assembleTile(plan,stripes){
 const out=new Uint8Array(plan.width*plan.height*2)
 for(const g of plan.groups){const bytes=stripes.get(g.url);if(!(bytes instanceof Uint8Array)||bytes.length!==g.end-g.start+1)throw new Error('Invalid NASA range length')
  for(const [x,y,target] of g.copies){const source=((y-g.firstRow)*g.width+x)*2;out[target]=bytes[source];out[target+1]=bytes[source+1]}
 }
 return out
}
export async function fetchStripe(g,fetcher=fetch){
 const response=await fetcher(g.url,{headers:{Range:`bytes=${g.start}-${g.end}`,'Accept-Encoding':'identity'},redirect:'error',signal:AbortSignal.timeout(15000)})
 if(response.status!==206||response.headers.get('Content-Range')!==`bytes ${g.start}-${g.end}/${g.total}`)throw new Error('NASA MOLA source did not return the exact requested byte range')
 const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.length!==g.end-g.start+1)throw new Error('NASA MOLA source range truncated')
 return bytes
}
export function levelForScale(mpp,lat){
 if(!Number.isFinite(mpp)||mpp<=0||!Number.isFinite(lat)||Math.abs(lat)>90)throw new RangeError('Invalid map scale')
 // One sample per ~2 screen pixels is preferable; never claim measured
 // metre-scale detail where the source only has ~460m spacing.
 const highest=Math.abs(lat)>87?64:128
 return LEVELS.find(n=>n<=highest&&14818*4/n<=mpp*2)||highest
}
