import {coordinates,MOLA_GRID_METRES} from './mola.mjs'
import {RADIUS} from './planet.mjs'
import {levelForScale,TILE} from './mola-tiles.mjs'
export const MAX_TILES=32
const mod=(x,n)=>(x%n+n)%n, rad=Math.PI/180
export function coverage(cam,w,h,dpr=1){
 const {lat,lon}=coordinates(cam.up)
 // A conservative spherical cap encloses all corners, irrespective of rotation.
 const radius=Math.asin(Math.min(1,Math.hypot(w/2,h*.54)*cam.mpp/RADIUS))/rad
 const south=Math.max(-90,lat-radius),north=Math.min(90,lat+radius)
 const full=south===-90||north===90
 const eastWest=full?180:Math.asin(Math.min(1,Math.sin(radius*rad)/Math.cos(lat*rad)))/rad
 let ppd=levelForScale(cam.mpp/dpr,Math.max(Math.abs(south),Math.abs(north)))
 while(ppd>4){
  const cols=Math.ceil(360*ppd/TILE),rows=Math.ceil(180*ppd/TILE)
  const y0=Math.max(0,Math.floor(((90-north)*ppd-1)/TILE)),y1=Math.min(rows-1,Math.floor(((90-south)*ppd+1)/TILE))
  if(ppd===128&&(y0<3||y1>=177)){ppd=64;continue}
  // Longitude wrapping uses actual source sample count, not the padded last tile.
  const ranges=full?[[0,360]]:lon-eastWest<0?[[0,lon+eastWest],[lon-eastWest+360,360]]:lon+eastWest>=360?[[lon-eastWest,360],[0,lon+eastWest-360]]:[[lon-eastWest,lon+eastWest]]
  const xs=new Set()
  for(const [a,b] of ranges)for(let x=Math.floor(a*ppd/TILE);x<=Math.min(cols-1,Math.floor(b*ppd/TILE));x++)xs.add(mod(x,cols))
  if((y1-y0+1)*xs.size<=MAX_TILES){
   const tiles=[];for(let y=y0;y<=y1;y++)for(const x of xs)tiles.push({ppd,x,y,key:`${ppd}/${x}/${y}`,width:Math.min(TILE,360*ppd-x*TILE)+2,height:Math.min(TILE,180*ppd-y*TILE)+2})
   return {ppd,cols,rows,tiles,key:tiles.map(t=>t.key).join('|'),resolution:MOLA_GRID_METRES*4/ppd}
  }
  ppd=ppd===16?4:ppd/2
 }
 return {ppd:4,tiles:[],key:'4',resolution:MOLA_GRID_METRES}
}
