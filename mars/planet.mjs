// The persistent coordinate contract. Planet coordinates are metres; rendering LOD is not gameplay scale.
// NASA: https://ntrs.nasa.gov/api/citations/20160007377/downloads/20160007377.pdf
export const RADIUS = 3_389_500;
export const VOXEL_METRES = 1;
export const CHUNK_SIZE = 32;
const W = 0x7fffffff;
const norm = v => { const length=Math.hypot(...v); if(v.length!==3||!Number.isFinite(length)||length===0) throw new RangeError('Invalid direction'); return v.map(x=>x/length); };
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot = (a,b) => a.reduce((s,n,i)=>s+n*b[i],0);
export function position(lat,lon,alt=0) {
  if(![lat,lon,alt].every(Number.isFinite)||Math.abs(lat)>90||alt<=-RADIUS) throw new RangeError('Invalid position');
  const a=lat*Math.PI/180,b=lon*Math.PI/180,c=Math.cos(a),r=RADIUS+alt;
  return [r*c*Math.cos(b),r*c*Math.sin(b),r*Math.sin(a)];
}
export function greatCircleDistance(a,b) { // Great-circle distance independent of longitude wrap.
  const p=norm(a),q=norm(b); return RADIUS*Math.atan2(Math.hypot(...cross(p,q)),dot(p,q));
}
export function frame(at) {
  const up=norm(at); const axis=Math.abs(up[2])>.999999?[0,1,0]:[0,0,1];
  const east=norm(cross(axis,up)), north=cross(up,east); return {up,east,north};
}
// Exponential map on the sphere gives a true local metric and smoothly crosses the date line.
// Retain the heading vectors independently in camera state across repeated pans (including poles).
export function pan(at,eastMetres,northMetres) {
  if(![eastMetres,northMetres].every(Number.isFinite)) throw new RangeError('Invalid pan');
  const {up,east,north}=frame(at), d=Math.hypot(eastMetres,northMetres);
  if(d===0) return up.map(x=>x*RADIUS);
  if(d>Math.PI*RADIUS) throw new RangeError('Pan shorter than half a planet');
  const a=d/RADIUS;return up.map((x,i)=>RADIUS*(x*Math.cos(a)+(east[i]*eastMetres+north[i]*northMetres)/d*Math.sin(a)));
}
export const surfaceHex = (at,q,r,spacing=2) => {
  if(!Number.isSafeInteger(q)||!Number.isSafeInteger(r)||!(spacing>0))throw new RangeError('Invalid hex');
  return pan(at,spacing*(q+r/2),spacing*Math.sqrt(3)/2*r);
};
const validateCell = c=>{if(c.length!==3||!c.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<W))throw new RangeError('Invalid voxel');};
export const voxelAt = v=>{if(v.length!==3||!v.every(Number.isFinite))throw new RangeError('Invalid voxel'); const c=v.map(Math.floor); validateCell(c); return c;};
export function chunkAddress(voxel) {
  validateCell(voxel); const chunk=voxel.map(v=>Math.floor(v/CHUNK_SIZE));
  const local=voxel.map((v,i)=>v-chunk[i]*CHUNK_SIZE);
  return {chunk,local,key:chunk.join(',')};
}
function hash(x,y,z,seed) { let h=(seed|0)^Math.imul(x,0x27d4eb2d)^Math.imul(y,0x165667b1)^Math.imul(z,0x85ebca6b);h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967295; }
const smooth=x=>x*x*(3-2*x), lerp=(a,b,t)=>a+(b-a)*t;
function noise(v,scale,seed){
  const base=v.map(x=>Math.floor(x/scale)); const t=v.map((x,i)=>smooth(x/scale-base[i]));
  const c=(i,j,k)=>hash(base[0]+i,base[1]+j,base[2]+k,seed);
  const plane=k=>lerp(lerp(c(0,0,k),c(1,0,k),t[0]),lerp(c(0,1,k),c(1,1,k),t[0]),t[1]);
  return lerp(plane(0),plane(1),t[2]);
}
export function surface(at,seed=7841,resolution=0){
  const p=norm(at).map(v=>v*RADIUS);
  // Globe-space noise has no longitude seams, and produces only queried samples.
  const continent=noise(p,250_000,seed), hill=noise(p,3500,seed+1), local=noise(p,90,seed+2);
  // Fade frequencies below the sampling footprint instead of aliasing
  // metre-scale hills into disconnected pixels when viewed from orbit.
  const weight=period=>Math.max(0,Math.min(1,2-resolution/period));
  const height=Math.round((continent-.43)*1100+(hill-.5)*140*weight(3500)+(local-.5)*8*weight(90));
  const moisture=noise(p,110_000,seed+3);
  return {height,biome:height<0?'water':moisture<.24?'red-rock':moisture>.68?'forest':'grass'};
}
export function sampleVoxel(cell,seed=7841){
  validateCell(cell);const center=cell.map(v=>v+.5),n=Math.hypot(...center);
  // Interior and far-space queries need no expensive surface noise.
  if(n<RADIUS-2000)return 'rock'; if(n>RADIUS+2000)return 'air';
  const {height,biome}=surface(center,seed),alt=n-RADIUS;
  if(alt>height)return alt<0?'water':'air';
  return alt>height-1?(biome==='water'?'rock':biome):alt>height-5?'soil':'rock';
}
