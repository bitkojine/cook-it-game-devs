import {terrain,landscape,spacing,hash} from './world.mjs'
const step=spacing*Math.sqrt(.75)
const cells=new Map(),blocks=new Map()
function cell(q,r){
 const k=q+','+r
 if(terrain[k])return terrain[k]
 if(!cells.has(k))cells.set(k,landscape(q,r))
 return cells.get(k)
}
// Shared one-metre sampling at chunk boundaries, including negative indices.
export function sample(x,z){
 const r=z/step,q=x/spacing-r/2
 let near,dist=Infinity
 for(let i=Math.floor(q);i<=Math.ceil(q);i++)for(let j=Math.floor(r);j<=Math.ceil(r);j++){
  const d=((i+j*.5)*spacing-x)**2+(j*step-z)**2
  if(d<dist){near=[i,j];dist=d}
 }
 return cell(...near)
}
export const top=t=>t.stream?t.h-.1:t.water?-1.24:t.h
const size=16
function block(bx,bz){
 const k=bx+','+bz
 if(blocks.has(k))return blocks.get(k)
 const columns=[],props=[]
 for(let x=bx*size;x<(bx+1)*size;x++)for(let z=bz*size;z<(bz+1)*size;z++){
  const t=sample(x,z)
  if(x===Math.round(t.x)&&z===Math.round(t.z))props.push(t)

  const y=top(t),east=top(sample(x+1,z)),south=top(sample(x,z+1)),west=top(sample(x-1,z)),north=top(sample(x,z-1))
  const shades=t.rich?[0x70ac48,0x77b04d,0x71aa48]:[0x91c652,0x94c955,0x98c957]
  columns.push({x,z,y,east,south,west,north,water:t.water,stream:t.stream,tint:shades[Math.floor(hash(x,z,38)*3)]})
 }
 const result={columns,props}
 blocks.set(k,result)
 return result
}
export function visible(cx,cz,half,depth,cos,sin){
 // Include rebuild hysteresis, full tree canopy, terrain relief and tilt.
 const a=half+15,b=depth+36,dx=a*Math.abs(cos)+b*Math.abs(sin)+6,dz=b*Math.abs(cos)+a*Math.abs(sin)+6
 const columns=[],props=[]
 for(let i=Math.floor((cx-dx)/size);i<=Math.floor((cx+dx)/size);i++)
 for(let j=Math.floor((cz-dz)/size);j<=Math.floor((cz+dz)/size);j++){
  const x=(i+.5)*size-cx,z=(j+.5)*size-cz
  const u=Math.abs(x*cos-z*sin),v=Math.abs(x*sin+z*cos)
  if(u>a+17||v>b+17)continue
  const part=block(i,j)
  for(const c of part.columns)if(Math.abs((c.x-cx)*cos-(c.z-cz)*sin)<a+5&&Math.abs((c.x-cx)*sin+(c.z-cz)*cos)<b+5)columns.push(c)
  for(const t of part.props)if(Math.abs((t.x-cx)*cos-(t.z-cz)*sin)<a&&Math.abs((t.x-cx)*sin+(t.z-cz)*cos)<b)props.push(t)
 }
 return {columns,props}
}
export function anchor(x,z,a,b,h){
 for(let f=1;f>0;f-=.25){
  const t=sample(Math.round(x+a*f),Math.round(z+b*f))
  if(!t.water&&t.h===h)return [a*f,b*f]
 }
 return [0,0]
}
