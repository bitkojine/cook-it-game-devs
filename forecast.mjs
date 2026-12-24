import {create,command,advance} from './sim.mjs'
import {terrain} from './world.mjs'
let ok=0,n=0
for(let delay of [5,15,25,35,45])for(let t of Object.values(terrain)){
 if(Math.hypot(t.x,t.z)>19)continue
 let s=create(0);command(s,{action:'pledge'},'a');advance(s,delay*1000)
 if(command(s,{action:'build',type:'grill',cells:[t.k]}))continue
 advance(s,180000);if(s.sent>=12)ok++;n++
}
console.log(ok,n)
