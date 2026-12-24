import {roadStripeLength} from './visual-geometry.mjs'
const steel=0x284859,shade=0x213445,metal=0x87a9ad,white=0xfff6d8,gold=0xffbe35,orange=0xe95c24,cyan=0x47e9e3,blue=0x128194,ink=shade
const paint={farm:0xe8a02a,grill:gold,mill:0xd98622,oven:orange,port:blue,garage:0x528cc4,road:0xe4c077}
// Shared primitive geometry: world structures and their HUD illustrations.
export function buildingModel(t,part,rr){
 const box=(...a)=>part('b',...a),disc=(...a)=>part('c',...a)
   if(t==='road'){
    part('h',0xe8c480,0,.045,0,3.43,.09,3.43)
    for(let i=-2;i<=2;i++)box(0xd6ac6c,i,.102,0,.12,.03,roadStripeLength(i))
    return
   }
   if(t==='farm'||t==='garden'){
    box(0x855234,0,.15,0,5,.3,4.9)
    for(let i=-2;i<=2;i++){
     box(0xb47642,i,.34,0,.85,.23,4.6)
     for(let j=-4;j<=4;j++){
      const a=i+rr()*.4-.2,b=j*.51,top=.89+rr()*.45
      if(t==='garden'){
       box(i%2?0x358e32:0x459729,a,.71,b,.87,.79,.64)
       part('o',rr()>.3?0xfa3d14:0xff7c14,a,top,b,.35,.34,.34)
       box(0x418132,a,top+.31,b,.2,.1,.18)
       continue
      }
      box(0xb4a532,a,top/2,b,.18,top,.18)
      box(i%2?0xf9bd29:0xffde55,a,top,b,.46,.61,.4)
     }
    }
    for(const a of [-2.5,2.5]){
     for(const b of [-2,0,2])box(white,a,.61,b,.18,1.22,.18)
     box(white,a,.82,0,.14,.15,4.6)
    }
    box(blue,2.34,1.62,1.88,.5,1.2,.55);box(cyan,2.34,2,2.17,.23,.21,.08)
    return
   }
   box(steel,0,.21,0,4.86,.42,4.44)
   box(metal,0,.49,0,4.62,.21,4.26)
   for(const a of [-1.96,1.96])for(const b of [-1.76,1.76]){
    box(orange,a,.75,b,.49,.59,.56)
    box(ink,a,.98,b,.25,.13,.26)
   }
   if(t==='port'){
    disc(steel,0,.65,0,2.36,.3,2.36);disc(white,0,.83,0,1.94,.09,1.94)
    disc(blue,0,.9,0,1.69,.09,1.69)
    for(const a of [-2,2]){
     box(steel,a,2.37,-1.45,.32,4,.32)
     box(gold,a,4.5,-1.45,.52,.45,.54)
    }
    return
   }
   if(t==='storage'){
    disc(white,0,2.58,0,1.98,3.98,1.98)
    for(const y of [.8,4.52])disc(steel,0,y,0,2.1,.35,2.1)
    disc(metal,0,4.92,0,1.74,.47,1.74);disc(steel,0,5.23,0,.81,.24,.81)
    for(let i=0;i<3;i++)for(const a of [-1,1])box(gold,a*.35,1.83+i*.67,1.98,.41,.81,.18,0,-.8*a)
    return
   }
   const accent=paint[t]
   box(white,0,1.91,0,4,2.72,3.57)
   box(accent,0,2.88,0,4.19,.67,3.76)
   box(steel,0,3.33,0,4.32,.27,3.86)
   box(accent,0,3.58,0,4,.34,3.53)
   box(steel,0,1.51,1.82,2.05,1.88,.2)
   box(shade,0,1.35,1.97,1.64,1.59,.18)
   box(t==='oven'?0xff8a21:cyan,0,1.4,2.1,1.18,.68,.12)
   for(const sign of [-1,1]){
    box(accent,1.64*sign,1.65,1.85,.41,2.08,.38)
    box(steel,2*sign,1.85,0,.12,1.26,2.38)
    for(let i=-1;i<=1;i++)box(0x74d9db,2.09*sign,1.91,i*.73,.07,.87,.53)
   }
   if(t==='grill'){
    for(let i=-3;i<=3;i++){
     box(i%2?gold:white,i*.66,3,2.26,.66,.23,1.59,0,0,.32)
     box(i%2?gold:white,i*.66,2.59,2.98,.66,.45,.16)
    }
    for(const a of [-2,2])box(steel,a,1.42,2.78,.13,2.6,.13)
    box(0xb6743a,0,1.15,2.5,4.5,.19,.95)
    ;[0xde7921,0x68ad33,0x803416,0xf13913,0xffac20].forEach((col,i)=>disc(col,0,3.92+.31*i,0,1.56,.33,1.56))
    disc(gold,0,5.45,0,1.23,.37,1.23)
    for(let i=0;i<9;i++)box(white,Math.sin(i*7),5.66,Math.cos(i*7),.12,.07,.29,i)
   }else if(t==='mill'){
    disc(white,0,4.45,0,1.37,1.65,1.37)
    disc(accent,0,5.33,0,1.58,.42,1.58)
    disc(gold,0,5.67,0,.9,.42,.9)
    box(steel,0,4.84,1.28,.6,.58,2.36)
   }else if(t==='oven'){
    for(const a of [-1.21,.96]){
     box(steel,a,4.4,-.78,.76,1.58,.78)
     box(white,a,4.76,-.78,.83,.31,.85)
     box(orange,a,5.28,-.78,1,.42,1)
    }
    box(gold,0,3.98,.86,2.3,.46,1.14)
    for(let i=-1;i<=1;i++)box(white,i*.6,4.23,.86,.21,.08,.82,.22)
   }else for(let i=-1;i<=1;i++)box(steel,i*1.03,3.93,0,.74,.34,2.84)
}
