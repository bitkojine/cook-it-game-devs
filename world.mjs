import districtRich from './mars/district-rich.mjs'
import {position,surfaceHex,surface,chunkAddress,voxelAt,RADIUS,VOXEL_METRES} from './mars/planet.mjs'
export const dirs=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
export const terrain={},keys=[],spacing=6*VOXEL_METRES,origin=position(8,40)
export const id=(q,r)=>q+','+r
export function hash(q,r,i=0){
 let n=Math.imul(q+77,374761393)+Math.imul(r+171,668265263)+Math.imul(i,1274126177)
 n=Math.imul(n^(n>>>13),0x5bd1e995)
 return ((n^(n>>>16))>>>0)/4294967296
}
// A single tangent chart spans both valleys. Project to canonical Mars cells
// before evaluating crops or saving changes. Terrain overlays are in metres.
export function landscape(q,r){
 const k=id(q,r),x=(q+.5*r)*spacing,z=r*spacing*Math.sqrt(.75)
 const v=.38*x+.925*z,u=.925*x-.38*z
 const east=x>34,branch=east?z-6+5*Math.sin(x/11):v-25+2*Math.sin(x/5)
 const stream=q===-1&&r<=-3||q===-2&&r===-2
 const water=stream||(Math.abs(branch)<4.4&&(east?x>47:true))||(!east&&Math.abs(u+22+3*Math.sin(z/9))<3.6)
 const mesa=east?Math.max(0,Math.abs(z)-20,(x-92)) : Math.max(0,-v-18,Math.abs(u)-21)
 const h=stream?Math.max(-1,Math.min(14,(-r-3)*3)):water?-3:Math.min(14,Math.floor(mesa/4)*2)+(east&&z< -6?1:0)
 const forest=!water&&Math.hypot(u,v)>14&&hash(q,r,7)<(east?.29:.48)
 return {stream,k,q,r,x,z,h,forest,water,rich:hash(q,r,42)>.62}
}
for(let r=-15;r<=15;r++)for(let q=-17;q<=26;q++){
 const cell=landscape(q,r),{k,h}=cell
 const at=surfaceHex(origin,q,r,spacing),sample=surface(at)
 const altitude=sample.height+h
 const voxel=voxelAt(at.map(n=>n*(1+altitude/RADIUS)))
 const chunk=chunkAddress(voxel).key
 terrain[k]={...cell,chunk,voxel,altitude,rich:districtRich.has(k)}
 keys.push(k)
}
for(const t of Object.values(terrain)){
 t.neighbors=dirs.map(([q,r])=>id(t.q+q,t.r+r)).filter(k=>terrain[k]&&!terrain[k].water&&Math.abs(t.h-terrain[k].h)<=1)
}
export const types={
 farm:{label:'Wheat',cost:6,output:'wheat',duration:8,desc:'Harvests wheat. Dark soil grows 50% faster.'},
 garden:{label:'Tomatoes',cost:6,output:'tomato',duration:8,desc:'Supplies tomatoes to grills.'},
 mill:{label:'Mill',cost:8,input:'wheat',output:'flour',duration:6,desc:'Grinds wheat into flour.'},
 oven:{label:'Oven',cost:10,input:'flour',output:'bun',duration:7,desc:'Bakes flour into buns.'},
 grill:{label:'Grill',cost:10,input:'bun',second:'tomato',output:'burger',duration:5,desc:'One bun and one tomato make a burger.'},
 port:{label:'Spaceport',cost:12,input:'burger',desc:'Loads burgers for the fleet.'},
 garage:{label:'Bot shop',cost:14,desc:'Adds one worker while standing.'},
 road:{label:'Road',cost:1,desc:'Drag across empty tiles. Bots move twice as fast.'},
 belt:{label:'Conveyor',cost:2,desc:'Drag from a producer to a matching input.'},
 storage:{label:'Silo',cost:5,input:'wheat',output:'wheat',duration:1,desc:'Buffers up to 16 wheat for mills.'}
}
export const valid=k=>typeof k==='string'&&Object.hasOwn(terrain,k)&&!terrain[k].water
export function duration(k,t){return types[t].duration*(t==='farm'&&terrain[k].rich?.67:1)}
export const capacity=t=>t==='storage'?16:4
