const room=location.hash.match(/^#join=([a-f0-9-]{36})$/)?.[1], player=crypto.randomUUID()
let busy=false,polling=false,seq=0,ready=false,online=0
window.onhashchange=()=>location.reload()
async function api(data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000)
 try{
 const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:room,player,...data}),signal:controller.signal})
 if(!res.ok)throw Error(res.status===404?'Room not found':res.status===403?'Room full':'Connection lost')
 return await res.json()
 }finally{clearTimeout(timeout)}
}
function leaveRoom(){window.history.replaceState(null,'',location.pathname);location.reload()}
function shareRoom(){
 modal('Crew • '+online+' online','Anyone with this room link can build and advance islands. Production continues while you’re away.<br><br><button id="invite">Share link</button> <button id="solo">Leave room</button><br><input readonly aria-label="Room link" style="width:100%;margin-top:12px;font-size:16px;user-select:text">')
 const input=copy.querySelector('input');input.value=location.href;input.onclick=()=>input.select()
 document.getElementById('solo').onclick=leaveRoom
 document.getElementById('invite').onclick=async e=>{
 try{if(navigator.share)await navigator.share({title:'Join my cook it game devs crew',url:location.href})
 else{await navigator.clipboard.writeText(location.href);e.target.textContent='Copied!'}}catch{input.select()}}
}
crew.onclick=()=>room?shareRoom():modal('Co-op','Start a fresh shared factory for up to 8 players. Your solo game stays saved on this device.','Create room',async()=>{
 crew.disabled=true
 try{const r=await api({op:'create'});try{sessionStorage.setItem('newRoom',r.id)}catch{};location.hash='join='+r.id}
 catch{crew.disabled=false;modal('Could not create room','Check your connection and try again.')}
})
function sendEdit(old){
 const patch=[...new Set([...Object.keys(old),...Object.keys(state.links)])].filter(k=>old[k]!==state.links[k]).map(k=>[k,old[k]??null,state.links[k]??null])
 if(patch.length)sync({op:'edit',patch})
}
async function sync(action={}){
 if(!room||busy||drag||(!action.op&&(polling||document.hidden)))return
 const id=++seq
 if(action.op)busy=true
 else polling=true
 try{
 const s=await api({...action,round:state.round})
 if(seq!==id||drag)return
 if(!action.op&&ready&&s.round===state.round&&s.n===state.n&&s.n<goal&&s.rate===rate&&s.upgrade===state.upgrade&&s.players===online&&JSON.stringify(state.links)===JSON.stringify(s.links))return
 const changed=!ready||s.round!==state.round, rebuilt=changed||JSON.stringify(s.links)!==JSON.stringify(state.links)
 if(changed){panel.hidden=true;state=s;setup()}
 else{if(rebuilt)history=[];state=s}
 ready=true;online=s.players;crew.textContent='Crew '+online
 rate=s.rate;speed.textContent=rate+'×'
 if(rebuilt||action.op==='edit'){
  items=[];stock=[0,0];cycle=0
 }
 update()
 if(s.error)modal('Sync update',s.error)
 else if(state.n>=goal&&panel.hidden)win()
 else if(changed)try{if(sessionStorage.getItem('newRoom')===room){sessionStorage.removeItem('newRoom');shareRoom()}}catch{}
 }catch(e){
 if(seq===id){crew.textContent='Retry…';ready=false;hint.textContent=e.message+' • Tap Retry… to leave or share'}
 }finally{if(action.op)busy=false;else polling=false}
}

