// An entry attempt owns one deadline, including every 202 and body read.
// Only GET is repeated. A timed-out command must never be replayed.
export async function connect(operator,progress,{request=fetch,timeout=15000}={}){
 const controller=new AbortController()
 let timer,remaining
 const deadline=new Promise((_,reject)=>{
  timer=setTimeout(()=>{
   reject(Error(remaining===undefined?'Connection timed out. Check your network.':'Production is still catching up. Retry to continue.'))
   controller.abort()
  },timeout)
 })
 async function load(){
  while(!controller.signal.aborted){
   const res=await request('/world',{headers:{'X-Player':operator},cache:'no-store',signal:controller.signal})
   if(res.status===202){
    const data=await res.json()
    if(controller.signal.aborted)return
    if(data.catching!==true||!Number.isSafeInteger(data.remaining)||data.remaining<=0)throw Error('Invalid catch-up response. Reload the game.')
    if(remaining!==undefined&&data.remaining>=remaining)throw Error('Production stopped advancing. Please retry.')
    remaining=data.remaining
    progress(remaining)
    // Let the server checkpoint independently before asking for the snapshot.
    if(data.background)await new Promise(resolve=>setTimeout(resolve,250))
    continue
   }
   if(res.status!==200)throw Error('World service HTTP '+res.status+'. Please retry.')
   const s=await res.json()
   if(!Number.isFinite(s?.serverTime)||!Number.isSafeInteger(s.now)||s.now<Math.floor(s.serverTime/1000)||
      !s.structures||!Array.isArray(s.workers)||!Array.isArray(s.belts)||!Array.isArray(s.plans)||
      !Array.isArray(s.log)||!s.me||!Number.isSafeInteger(s.due)||!Number.isSafeInteger(s.fleet))
    throw Error('Invalid world snapshot. Reload the game.')
   return s
  }
 }
 try{return await Promise.race([load(),deadline])}
 finally{clearTimeout(timer)}
}
