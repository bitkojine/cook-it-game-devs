export const tools=['MOP','DISHES','VACUUM','MOP','DISHES','VACUUM']
export const symbols=['◆','●','▲','✚','■','★']
export const times=[150,110,85]
export function fresh(round=0){
 return {version:2,round,players:{},start:0,penalty:0,clean:{},links:{},won:0}
}
export const shape=(s,k)=>([0,2,1,3,0,4,5,0,2][k]+s.round%3)%6
export const nodes=[0,1,2,3,5,6,7,8]
export const adjacent=(a,b)=>Math.abs(a%3-b%3)+Math.abs(Math.floor(a/3)-Math.floor(b/3))===1
export const remaining=(s,now)=>times[s.round%3]-s.penalty-(s.start?(now-s.start)/1000:0)
export function apply(s,m,now){
 if(m.round!==s.round)return
 if(s.won||remaining(s,now)<=0){
  if(m.op==='next')Object.assign(s,fresh(s.round+(s.won?1:0)),{players:s.players})
  return
 }
 const k=m.k
 if(!nodes.includes(k)||s.links[k]!=null)return
 if(m.op==='scrub'&&!s.clean[k]){
  if(!s.start)s.start=now
  if(shape(s,k)!==m.head){s.penalty+=4;return}
  s.clean[k]=now
 }
 if(m.op==='link'&&s.clean[k]&&adjacent(k,m.to)&&(m.to===4||s.links[m.to]!=null)){
  if(m.to===4&&Object.values(s.links).filter(v=>v===4).length>=2)return
  s.links[k]=m.to
  if(nodes.every(i=>s.links[i]!=null))s.won=now
 }
}
export function decay(s,now){
 if(!s.won)for(const k of nodes)if(s.links[k]==null&&now-s.clean[k]>[24000,15000,9000][s.round%3])delete s.clean[k]
}
