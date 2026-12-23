import {createView} from './scene.js'
import {tiles,hub,labels,items,plans,advance,apply,fresh,power,adjacent,valid,recipe,status,capacity,period,migrate,beltError,previewBelt,priceLabel,stage,milestones} from './rules.js'
const $=id=>document.getElementById(id)
const [c,crew,copy,panel,heading,next,hint]=['c','crew','copy','panel','heading','next','hint'].map($)

function modal(title,msg,label='Close',fn=()=>{}){
 heading.textContent=title;copy.innerHTML=msg;next.textContent=label
 next.onclick=()=>{panel.close();fn()}
 if(!panel.open)panel.showModal()
}
const room=location.hash.match(/^#join=([a-f0-9-]{36})$/)?.[1], player=crypto.randomUUID()
let busy=false,ready=false,online=0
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
 modal('Co-op','<strong id="presence">Loading crew</strong>Anyone with the link can build and dismantle machines.<br><br><button id="invite">Share link</button> <button id="solo">Leave room</button><br><input readonly aria-label="Room link" style="width:100%;margin-top:12px;font-size:16px;user-select:text">')
 const input=copy.querySelector('input');input.value=location.href;input.onclick=()=>input.select()
 document.getElementById('solo').onclick=leaveRoom
 document.getElementById('invite').onclick=async e=>{
 try{if(navigator.share)await navigator.share({title:'Join my cook it game devs crew',url:location.href})
 else{await navigator.clipboard.writeText(location.href);e.target.textContent='Copied!'}}catch{input.select()}}
}
crew.onclick=()=>room?shareRoom():modal('Co-op','Enter a shared factory for up to 8 players. Your solo factory stays on this device.','Create room',async()=>{
 crew.disabled=true
 try{const r=await api({op:'create'});try{sessionStorage.setItem('newRoom',r.id)}catch{};location.hash='join='+r.id}
 catch{crew.disabled=false;modal('Could not create room','Check your connection and try again.')}
})
let s=fresh(),selected='hand',drag,offset=0,notice='',until=0,pending=[],inspected,proposal,target=hub
const key='cook.works.v4'
let saveEnabled=!room
function save(){if(saveEnabled)try{localStorage.setItem(key,JSON.stringify(s))}catch{say('Save unavailable · storage full')}}
function now(){return Date.now()+offset}
function say(text,ms=2600){notice=text;until=now()+ms}
if(!room)try{
 const data=localStorage.getItem(key)||localStorage.getItem('cook.works.v3')
 if(data){
  const old=JSON.parse(data)
  s=migrate(old)
  if(old.version===3)say('Factory imported. Existing washers still take soap.',6500)
 }
}catch{saveEnabled=false;say('Save unreadable. Original retained. This session will not save.',10000)}
async function sync(){
 if(!room||busy||document.hidden)return
 busy=true
 const msg=pending[0]
 try{
  const a=await api(msg||{})
  if(msg)pending.shift()
  offset=a.now-Date.now()
  if(a.error)say(a.error)
  s=a
  for(const p of pending)apply(s,p,now())
  if(proposal?.op==='belt'){
   const error=beltError(s,proposal.path)
   if(error){clear();selectBeltError(error)}
  }
  online=a.players;ready=true
  try{if(sessionStorage.getItem('newRoom')===room){sessionStorage.removeItem('newRoom');shareRoom()}}catch{}
 }catch(e){ready=false;say(e.message+' · retrying')}
 finally{busy=false;if(ready&&pending.length)sync()}
}
function act(m){
 if(room&&!ready){say('Waiting for crew connection');return false}
 const error=apply(s,m,now())
 if(error){say(error);tone(170);return false}
 if(room){pending.push({...m,actionId:crypto.randomUUID()});sync()}else save()
 tone(500);return true
}
let audio
async function toggleSound(){
 if(!audio)audio=new AudioContext()
 if(audio.state==='running'&&$('sound').textContent==='Audio on')await audio.suspend()
 else{await audio.resume();tone(500)}
 $('sound').textContent=audio.state==='running'?'Audio on':'Audio off'
}
function tone(hz){
 if(!audio||audio.state!=='running')return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='sine';o.frequency.value=hz
 g.gain.value=.16;g.gain.exponentialRampToValueAtTime(.001,t+.25)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.26)
}
const icons={
 hand:'M6 13V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v9l-3 5H9l-7-8q0-3 4-1',
 belt:'M4 5h16M4 19h16M6 9l3 3-3 3m7-6 3 3-3 3',
 inspect:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 remove:'M3 9l5-5 3 3 4-3 6 6-4 4-3-3L5 21l-3-3 9-10',
 undo:'M3 11l5-6M3 11l5 5M3 11h12q7 0 5 9',
 dust:'M3 16h18v4H3zM6 16l2-9h8l2 9M12 7V3h7',
 press:'M3 3h18v4H3zM12 7v5M7 12h10M4 8v12h16V8M9 17h6',
 water:'M12 2Q5 11 5 15a7 7 0 0 0 14 0Q19 11 12 2M9 15l2 3',
 power:'M14 2L4 14h7l-1 8 10-13h-7z',
 soap:'M16 2l-5 12M6 13h11l3 8H3zM9 17l-1 4M13 17l1 4',
 plate:'M2 7h20l-4 4H6zM3 13l3 3h12l3-3M3 18l3 3h12l3-3',
 mix:'M4 9h16l-3 11H7zM12 14V3h6M9 13h6',
 wash:'M4 3h16v18H4zM5 7h14M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 veg:'M12 8Q0 3 5 17Q7 23 12 20Q20 24 20 12Q20 6 12 8M12 8Q11 2 17 2Q16 7 12 8',
 cook:'M3 10h18l-3 10H6zM1 12h3m16 0h3M8 7Q5 5 8 2M15 7Q12 5 15 2',
 serve:'M2 18h20M4 15a8 8 0 0 1 16 0zM12 7V4h1'
}
const groups={Basics:['dust','press','power'],Cleaning:['water','soap','mix','plate','wash'],Kitchen:['veg','cook','serve']}
const names={...labels,hand:'Hand',belt:'Belt',inspect:'Inspect',remove:'Remove',undo:'Cancel'}
const desc={dust:'Tap copper scrap',power:'Place on open floor for +8 power',press:'Place directly on a scrap belt',water:'Tap a blue well',soap:'Tap cyan bubbles',plate:'Tap stacked dishes',mix:'Place near water and soap',wash:'Connect detergent and dirty plates',veg:'Tap a vegetable patch',cook:'Feed water and produce',serve:'Feed meals and clean plates',belt:'Drag from a machine to its destination',remove:'Tap a machine or belt to review removal',inspect:'Tap a machine or belt for live details'}
const text=(el,v)=>{if(el.textContent!==String(v))el.textContent=v}

let category='Basics'
function makeSlot(id,t){
 const b=document.createElement('button')
 b.id=t;b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[t]+'"/></svg>'+names[t]+(plans[t]?'<small></small>':'')
 b.onclick=()=>{
  if(t==='undo')return clear()
  if(plans[t]?.stage>stage(s))return showProgress()
  clear();selected=t
 }
 $(id).append(b)
}
for(const t of ['hand','belt','inspect','remove','undo'])makeSlot('tools',t)
function change(cat){
 category=cat;clear();$('slots').replaceChildren()
 for(const t of groups[category])makeSlot('slots',t)
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.textContent===cat))
}
for(const cat in groups){
 const b=document.createElement('button');b.textContent=cat;b.onclick=()=>change(cat);$('tabs').append(b)
}
function clear(){
 selected='hand';proposal=null;drag=null;inspected=null;until=0
 $('pending').hidden=$('info').hidden=true
}
change(category)
function showProgress(){
 modal('Factory milestones','<div id="milestones"></div>Upgrades unlock automatically. Tap a machine with Inspect to check its recipe.')
 updateProgress()
}
function updateProgress(){
 if(!$('milestones'))return
 const html=milestones.map(([field,n,name,reward],i)=>'<article><b>'+(stage(s)>i||i===4&&s.express?'✓ ':s[field]+' / '+n+' · ')+name+'</b><br>'+reward+'</article>').join('')
 if($('milestones').innerHTML!==html)$('milestones').innerHTML=html
}
$('goal').onclick=showProgress
$('menu').onclick=()=>{
 modal('Dinner Rush','<button id="center">Center view</button><button id="sound">Audio '+(audio?.state==='running'?'on':'off')+'</button><button id="help">How to play</button>')
 $('center').onclick=()=>{view.home();panel.close()}
 $('sound').onclick=toggleSound
 $('help').onclick=()=>modal('How to play',`Tap orange scrap three times. Build a vacuum there. Drag a belt to the red depot and confirm. Place a press directly on that line for parts.<br><br>One dynamo adds 8 power. Overload stops the factory. You can always gather scrap by hand.<br><br>Cleaning · Pump water and mop soap into a mixer. Feed detergent and dirty plates to a washer. Ship clean plates to the depot.<br><br>Kitchen · Cook produce with water. Route meals and clean plates to a plater. Deliver orders to the depot.<br><br>Drag to pan. Pinch or scroll to zoom. Two fingers pan in belt mode. Belts set direction. Remove refunds construction costs and clears contents. Open the goal strip for unlocks.`)
}
let view
try{view=createView(c)}catch(e){modal('WebGL 2 required','Use a WebGL 2 browser.','Reload',()=>location.reload());throw e}
function inspect(k){
 clear();inspected=k;$('info').hidden=false
}
function updateInspector(){
 const k=inspected,t=s.machines[k],r=recipe(s,k),out=s.cargo[k]
 const title=labels[t]||(s.links[k]||out?'Belt':items[tiles[k].kind]||'Floor')
 let html='<strong>'+title+' · '+k+'</strong><b>'+status(s,k)+'</b>'
 if(r){
  const ticks=r.ticks*period/1000
  html+='<br>'+(r.needs.map(i=>items[i]+' '+(s.bins[k]?.[i]||0)+'/'+capacity).join(' + ')||'Extract')+' → '+items[r.out]+' '+(out?1:0)+'/1'
  html+='<br>'+Math.round(60/ticks)+'/min max · '+r.draw+' power · '+Math.floor((s.progress[k]||0)*100/r.ticks)+'%'
  if(s.legacy[k])html+='<br>Original washer · soap recipe retained'
 }else if(t==='hub')html+='<br>'+s.shipped+' plates · '+s.orders+' orders · '+s.rate+'/min'
 else if(out)html+='<br>'+items[out]+' 1/1'
 if(s.links[k])html+='<br>Output → '+s.links[k].join(' / ')
 if($('details').innerHTML!==html)$('details').innerHTML=html
}
function selectBeltError(error){
 selected='belt'
 say(error,4000)
}
function review(m,detour=false){
 proposal=m;inspected=null;$('info').hidden=true;$('pending').hidden=false
 if(m.op==='belt'){
  const n=m.path.length-1,end=m.path.at(-1)
  const dest=(labels[s.machines[end]]||'tile')+' ('+end+')'
  $('review').textContent=(detour?'Detour · ':'')+'Build '+n+' belt segment'+(n===1?'':'s')+' to '+dest+'?'
 }else $('review').textContent='Remove '+(labels[m.expected]||'belt')+' and clear its contents? Full build refund.'
}
$('close').onclick=$('cancel').onclick=clear
$('confirm').onclick=()=>{const m=proposal;clear();if(m&&act(m))say(m.op==='belt'?'Route built':'Removed',800)}
window.onkeydown=e=>{if(e.key==='Escape')clear()}
function tap(k){
 if(!valid(k))return say('Choose an accessible tile')
 target=k
 if(selected==='remove'){
  if(k===hub)return say('The depot stays here')
  return review({op:'remove',k,expected:s.machines[k]})
 }
 if(selected==='hand'&&tiles[k].kind==='dust')return act({op:'gather',k})
 if(selected==='inspect'||selected==='hand'||s.machines[k])return inspect(k)
 if(selected==='belt')return say(desc.belt)
 const type=selected
 if(act({op:'build',k,type})){clear();say(labels[type]+' built',700)}
}
const fingers=new Map()
function measure(){
 const [a,b]=[...fingers.values()]
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}
}
let pinch
c.onpointerdown=e=>{
 if(panel.open||proposal||room&&!ready)return
 const x=e.clientX,y=e.clientY,k=view.pick(x,y)
 c.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x,y})
 if(fingers.size>1){drag=null;pinch=measure();return}
 drag={x,y,k,id:e.pointerId,path:selected==='belt'&&valid(k)?[k]:[],moved:false,startX:x,startY:y}
}
c.onpointermove=e=>{
 const x=e.clientX,y=e.clientY
 if(!fingers.has(e.pointerId))return
 fingers.set(e.pointerId,{x,y})
 if(fingers.size>1){
  const m=measure();view.pan(m.x-pinch.x,m.y-pinch.y,m.d/Math.max(1,pinch.d));pinch=m;return
 }
 if(!drag||drag.id!==e.pointerId)return
 const dx=x-drag.x,dy=y-drag.y
 if(Math.hypot(x-drag.startX,y-drag.startY)>7)drag.moved=true
 if(drag.moved&&selected!=='belt')view.pan(dx,dy)
 if(selected==='belt'&&drag.path.length){
  const n=Math.ceil(Math.hypot(dx,dy)/5)
  for(let i=1;i<=n;i++){
   const k=view.pick(drag.x+dx*i/n,drag.y+dy*i/n),p=drag.path
   if(!adjacent(p[p.length-1],k))continue
   if(p.includes(k))p.length=p.indexOf(k)+1
   else p.push(k)
  }
 }
 drag.x=x;drag.y=y
}
c.onpointercancel=e=>{fingers.delete(e.pointerId);drag=null}
c.onpointerup=e=>{
 c.onpointermove(e);fingers.delete(e.pointerId)
 if(!drag||e.pointerId!==drag.id)return
 const {path,moved,k}=drag;drag=null
 if(selected==='belt'&&moved){
  const plan=previewBelt(s,path,view.pick(e.clientX,e.clientY))
  if(plan.error)return selectBeltError(plan.error)
  review({op:'belt',path:plan.path},plan.detour)
 }else if(!moved)tap(k)
}
c.onwheel=e=>{e.preventDefault();view.pan(0,0,Math.exp(-e.deltaY*.001)) }
if(room){sync();setInterval(sync,450);document.addEventListener('visibilitychange',sync)}
function guidance(load,cap){
 const find=t=>Object.keys(s.machines).find(k=>s.machines[k]===t)
 if(selected!=='hand')return [desc[selected],Object.keys(tiles).find(k=>tiles[k].kind===selected&&!s.machines[k])]
 if(load>cap)return ['Overload · build a dynamo in Basics (+8 power)']
 const vac=find('dust')
 if(!vac)return [s.parts<3?'Tap orange scrap '+(3-s.parts)+(s.parts===2?' more time':' more times'):'Select Vacuum and tap orange scrap','-3,1']
 if(!s.recovered)return ['Drag a belt from the vacuum to the red depot',hub]
 if(!find('press'))return ['Place a press on your scrap belt · 3 scrap']
 if(!s.made)return ['Route components from the press to the depot']
 if(stage(s)<2)return ['Gather scrap by hand for a dynamo']
 if(!find('power'))return ['Build a dynamo for 4 scrap · tap scrap to collect']
 if(!find('mix'))return ['Cleaning · supply a mixer with water and soap']
 if(!find('wash')||!s.shipped)return ['Feed detergent and dirty plates to a washer']
 if(stage(s)<3)return ['Deliver clean plates to unlock Kitchen']
 if(!find('cook'))return ['Kitchen · cook produce with water']
 if(s.express)return ['Express dispatch active · '+s.rate+' orders/min']
 if(s.orders>=10)return ['Reach 30 orders/min · current rate '+s.rate+'/min']
 if(!s.orders)return ['Feed meals and clean plates to a plater']
 return ['Deliver orders to the depot · '+s.rate+'/min']
}
let saved=0,painted=-1000,focus
function frame(ms){
 const time=now();advance(s,time)
 if(ms-saved>2000){save();saved=ms}
 if(ms-painted>85){
  painted=ms
  const [load,cap]=power(s),step=stage(s),[field,total,title]=milestones[step]
  const [message,arrow]=guidance(load,cap);focus=arrow
  for(const id of ['parts','components','orders'])text($(id),s[id])
  text($('grid'),load+'/'+cap);$('grid').style.color=load>cap?'#ffa88b':''
  text($('goal'),(s.express?'Express dispatch':title+' · '+s[field]+'/'+total)+'   ›')
  text(crew,room?(ready?'Crew '+online:'Retry'):'Co-op')
  if($('presence'))text($('presence'),online+' online')
  if(panel.open)updateProgress()
  if(inspected)updateInspector()
  hint.hidden=!!(inspected||proposal)
  text(hint,time<until?notice:message)
  for(const b of document.querySelectorAll('#tools button,#slots button')){
   const p=plans[b.id],locked=p&&p.stage>step
   b.setAttribute('aria-pressed',String(selected===b.id))
   if(p){
    b.setAttribute('data-locked',String(locked))
    text(b.querySelector('small'),locked?'Locked':priceLabel(b.id))
   }
  }
 }
 view.draw(s,time,proposal?.path||drag?.path||[],target,proposal?.path?.at(-1)||inspected||focus)
 requestAnimationFrame(frame)
}
window.addEventListener('pagehide',save)
requestAnimationFrame(frame)
