import {wrapAngle} from './map-camera.js'
// The first two captured pointers define the pinch. Membership changes rebase
// the measurement; only movement of a member can produce a camera delta.
export class MapPointers {
 #points=new Map()
 #baseline=null
 get size(){return this.#points.size}
 has(id){return this.#points.has(id)}
 #measure(){
  const [a,b]=this.#points.values()
  return b?[Math.hypot(a.x-b.x,a.y-b.y),(a.x+b.x)/2,(a.y+b.y)/2,Math.atan2(b.y-a.y,b.x-a.x)]:null
 }
 start(id,x,y){
  this.#points.set(id,{x,y})
  this.#baseline=this.#measure()
 }
 end(id){
  if(this.#points.delete(id))this.#baseline=this.#measure()
 }
 clear(){this.#points.clear();this.#baseline=null}
 move(id,x,y){
  if(!this.has(id))return null
  this.#points.set(id,{x,y})
  const next=this.#measure(),prev=this.#baseline
  this.#baseline=next
  if(!prev||!next)return null
  const dx=next[1]-prev[1],dy=next[2]-prev[2],zoom=Math.max(1,next[0])/Math.max(1,prev[0])
  const turn=prev[0]>=10&&next[0]>=10?wrapAngle(next[3]-prev[3]):0
  return dx||dy||zoom!==1||turn?[dx,dy,zoom,turn,next[1],next[2]]:null
 }
}
