// NASA Mars Global Surveyor MOLA MEGDR v2.0, 4 pixels/degree.
// PDS simple cylindrical, 0–360 east, planetocentric, pixel centres, signed metres above areoid.
import encoded from './.mola/elevation.generated.mjs'
export const MOLA_WIDTH=1440,MOLA_HEIGHT=720,MOLA_PPD=4
export const MOLA_GRID_METRES=14818
export const MOLA_SHA256='25f16fb7aaf857898dcf98bc4f841341a24f8b9f7e98453ca083bc45d897ca2c'
export const SEA_LEVEL=-2500 // Fictional terraforming elevation, not observed Martian water.
const W=MOLA_WIDTH,H=MOLA_HEIGHT
let grid
function decode(){
 if(grid)return grid
 const b=atob(encoded),a=new Int16Array(W*H)
 let k=0
 for(let i=0;i<a.length;i++){
  const x=i%W,y=(i/W)|0
  let n=0,s=0,v
  do{if(k>=b.length||s>21)throw new Error('Corrupt MOLA grid');v=b.charCodeAt(k++);n|=(v&127)<<s;s+=7}while(v&128)
  const p=x&&y?a[i-1]+a[i-W]-a[i-W-1]:x?a[i-1]:y?a[i-W]:0
  a[i]=p+((n>>>1)^-(n&1))
 }
 if(k!==b.length)throw new Error('Unexpected MOLA grid length')
 grid=a;return a
}
export function molaGrid(){return decode().slice()}
const mod=(n,m)=>(n%m+m)%m,clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
export function coordinates(p){
 const length=Math.hypot(...p)
 if(p.length!==3||!Number.isFinite(length)||length===0)throw new RangeError('Invalid Mars direction')
 return {lat:Math.asin(clamp(p[2]/length,-1,1))*180/Math.PI,lon:mod(Math.atan2(p[1],p[0])*180/Math.PI,360)}
}
export function elevation(lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90)throw new RangeError('Invalid Mars coordinate')
 const a=decode(),x=mod(lon,360)*4-.5,y=clamp((90-lat)*4-.5,0,H-1)
 const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,next=Math.min(j+1,H-1)
 const row=r=>a[r*W+mod(i,W)]*(1-f)+a[r*W+mod(i+1,W)]*f
 // Longitude is undefined at the poles; smoothly converge to the row mean.
 const p=clamp((90-Math.abs(lat))*8,0,1)
 if(p<1){const r=lat>0?0:H-1;let sum=0;for(let t=0;t<W;t++)sum+=a[r*W+t];return p*row(r)+(1-p)*sum/W}
 return row(j)*(1-g)+row(next)*g
}
export function elevationAt(p){const {lat,lon}=coordinates(p);return elevation(lat,lon)}
