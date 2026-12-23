import {createView} from './scene.js'
import {tools,symbols,shape,apply,decay,fresh,remaining,nodes,adjacent} from './rules.js'
const $=id=>document.getElementById(id)
const [c,crew,copy,help,panel,heading,next,hint,dial,tool,clock,score,night,sound]=['c','crew','copy','help','panel','heading','next','hint','dial','tool','clock','score','night','sound'].map($)
function modal(title,msg,label='Back',fn=()=>{}){
 panel.hidden=false;heading.textContent=title;copy.innerHTML=msg;next.textContent=label;next.onclick=()=>{panel.hidden=true;fn()}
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
 modal('Crew • '+online+' online','Anyone with the link can clean, connect stations and advance the shift.<br><br><button id="invite">Share link</button> <button id="solo">Leave room</button><br><input readonly aria-label="Room link" style="width:100%;margin-top:12px;font-size:16px;user-select:text">')
 const input=copy.querySelector('input');input.value=location.href;input.onclick=()=>input.select()
 document.getElementById('solo').onclick=leaveRoom
 document.getElementById('invite').onclick=async e=>{
 try{if(navigator.share)await navigator.share({title:'Join my cook it game devs crew',url:location.href})
 else{await navigator.clipboard.writeText(location.href);e.target.textContent='Copied!'}}catch{input.select()}}
}
crew.onclick=()=>room?shareRoom():modal('Co-op','Enter a shared house for up to 8 players. Your solo shift stays on this device.','Create room',async()=>{
 crew.disabled=true
 try{const r=await api({op:'create'});try{sessionStorage.setItem('newRoom',r.id)}catch{};location.hash='join='+r.id}
 catch{crew.disabled=false;modal('Could not create room','Check your connection and try again.')}
})
let s=fresh(),selected=0,drag=null,offset=0,notice='',until=0,pending=[],ended=false
const key='cook.house.v2'
if(!room)try{s=JSON.parse(localStorage.getItem(key))||s}catch{}
function save(){if(!room)try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
function now(){return Date.now()+offset}
function say(text,ms=1900){notice=text;until=now()+ms}
async function sync(){
 if(!room||busy||document.hidden)return
 busy=true
 const msg=pending[0]
 try{
  const a=await api(msg||{})
  if(msg)pending.shift()
  offset=a.now-Date.now()
  if(a.round!==s.round||a.start===0&&s.start&&!pending.length){ended=false;panel.hidden=true;drag=null}
  s=a
  for(const p of pending)apply(s,p,now())
  online=a.players;ready=true;crew.textContent='Crew '+online
  try{if(sessionStorage.getItem('newRoom')===room){sessionStorage.removeItem('newRoom');shareRoom()}}catch{}
 }catch(e){ready=false;crew.textContent='Retry';say(e.message+' • reconnecting')}
 finally{busy=false;if(ready&&pending.length)sync()}
}
function act(m){
 m.round=s.round
 if(room){pending.push(m);if(m.op!=='next')apply(s,m,now());sync()}
 else{apply(s,m,now());save()}
}
let audio
sound.onclick=()=>{
 if(!audio){
  audio=new AudioContext()
  for(const f of [49,49.8,73.4]){
   const o=audio.createOscillator(),gain=audio.createGain()
   o.frequency.value=f;gain.gain.value=.042;o.connect(gain).connect(audio.destination);o.start()
  }
 }else if(audio.state==='running'){audio.suspend();sound.textContent='Audio off';return}
 audio.resume();sound.textContent='Audio on'
}
function tone(hz){
 if(!audio||audio.state!=='running')return
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type='triangle';o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(hz*.51,t+.2)
 g.gain.value=.16;g.gain.exponentialRampToValueAtTime(.001,t+.25)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.26)
}
const buttons=symbols.map((symbol,i)=>{
 const b=document.createElement('button'),a=i*Math.PI/3
 b.style.left=50+35*Math.sin(a)+'%';b.style.top=50-35*Math.cos(a)+'%'
 b.textContent=symbol;b.setAttribute('aria-label',tools[i]+' '+symbol);dial.append(b)
 b.onclick=()=>select(i);return b
})
function select(i){
 selected=i;buttons.forEach((b,j)=>b.className=i===j?'on':'')
 tool.textContent=tools[i];tone(290+i*60);until=0
}
select(0)
function turn(e){
 const r=dial.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
 if(Math.hypot(x,y)<22)return
 const i=(Math.round(Math.atan2(x,-y)*3/Math.PI)+6)%6
 if(selected!==i)select(i)
}
dial.onpointerdown=e=>{dial.setPointerCapture(e.pointerId);turn(e)}
dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId))turn(e)}
help.onclick=()=>modal('House rules','The clock starts on your first scrub. Match the mark on the dial, then rub the mess back and forth. Red stains need a mop, gold dishes need washing, blue dust needs a vacuum.<br><br>Drag a clean green socket to the spinning drain or to a connected neighbor. Belts run horizontally or vertically. Only two lines can enter the drain directly.<br><br>Loose stations get dirty again. Connected stations clean themselves. Wire all eight before the clock runs out. Wrong tools cost four seconds. The clock keeps running in menus.')
let view
try{view=createView(c)}catch(e){console.error(e);modal('WebGL 2 required','Enable WebGL 2 and reload the house.','Reload',()=>location.reload());throw e}
c.onpointerdown=e=>{
 if(drag||!panel.hidden||room&&!ready||ended)return
 const p=view.pick(e.clientX,e.clientY),k=p.k
 if(!nodes.includes(k)||s.links[k]!=null)return
 c.setPointerCapture(e.pointerId)
 drag={...p,id:e.pointerId,from:k,head:selected,link:!!s.clean[k],work:0}
 if(!drag.link&&shape(s,k)!==selected){
  act({op:'scrub',k,head:selected});tone(90);say('Wrong head. Four seconds gone.');drag=null
 }
}
c.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const p=view.pick(e.clientX,e.clientY),d=drag
 if(!d.link&&p.k===d.from&&d.k===d.from){
  d.work+=Math.min(.9,Math.hypot(p.x-d.x,p.z-d.z))/(4+s.round%3)
  if(d.work>=1){
   act({op:'scrub',k:d.from,head:d.head});tone(570);drag=null
   say('Drag the green socket to the drain or a live belt.');return
  }
 }
 Object.assign(d,p)
}
c.onpointercancel=()=>drag=null
c.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return
 const d=drag,k=d.from,to=view.pick(e.clientX,e.clientY).k
 drag=null
 if(!d.link){say('Keep rubbing back and forth over the mark.');return}
 if(!s.clean[k]){say('It grew back. Scrub again.');return}
 if(!adjacent(k,to)||to!==4&&s.links[to]==null){say('Connect to a live neighbor. No diagonals.');return}
 if(to===4&&Object.values(s.links).filter(v=>v===4).length>=2){say('Intake full. Branch off a live belt.');return}
 act({op:'link',k,to});tone(380);until=0
}
if(room){sync();setInterval(sync,300)}
let lastHint=''
function frame(ms){
 const time=now();decay(s,time)
 const count=Object.keys(s.links).length,seconds=Math.max(0,Math.ceil(remaining(s,s.won||time)))
 const end=!!s.won||seconds===0
 if(end&&!ended&&(!room||ready)&&panel.hidden){
  ended=true;drag=null
  modal(s.won?s.round%3===2?'The house is empty':'Shift complete':'You live here now',
  s.won?('All eight stations online. '+seconds+' seconds left. '+['The dishes are breathing again.','The floor grew another layer.','The eye knows your name.'][s.round%3]):count+' of 8 stations online. Start beside the drain and branch outward.',
  s.won?'Next shift':'Retry shift',()=>{act({op:'next'});if(!room)ended=false})
 }
 if(room&&ended&&!end){ended=false;panel.hidden=true}
 const n='SHIFT 0'+(s.round%3+1),text=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
 if(clock.textContent!==text){clock.textContent=text;clock.style.color=seconds<20?'#ff6746':''}
 if(night.textContent!==n)night.textContent=n
 const scoreText=count+' / 8 LIVE'
 if(score.textContent!==scoreText)score.textContent=scoreText
 const msg=time<until?notice:drag?drag.link?'Route to an adjacent live station.':'Scrub '+Math.min(100,Math.floor(drag.work*100))+'%':nodes.some(k=>s.clean[k]&&!s.links.hasOwnProperty(k))?'Wire green sockets to the drain or a live neighbor.':count?'Match the dial. Scrub. Extend the line.':'Match the dial. Scrub a mark beside the drain.'
 if(lastHint!==msg){hint.textContent=lastHint=msg}
 view.draw(s,ms/1000,drag,selected)
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
