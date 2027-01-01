'use strict';
// A single local scene. Agent state and focus events are handled below.
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)]
const host = window.orca
const canvas = $('#room'), ctx = canvas.getContext('2d')
const W = 320, H = 218, floor = 200
const lengthX = 848 * H / 313, limit = lengthX - W
const clamp = (x,l,h) => Math.min(h,Math.max(l,x))
const ease = t => {t=clamp(t,0,1);return t*t*(3-2*t)}
const choose = a => a[Math.floor(Math.random()*a.length)]
const defaults = {agent0:'codex',agent1:'antigravity',sleep:5,frequency:1,size:100,bed:[false,false],camera:.5,
  language:/^zh/i.test(host?.locale||navigator.language)?'zh':'en'}
let cfg = {...defaults,bed:[...defaults.bed]}
try {Object.assign(cfg,JSON.parse(localStorage.getItem('lantern-v1')||'{}'))}catch{}
const t = s => s.split('|')[cfg.language==='zh'?0:1]
const save = () => {try{localStorage.setItem('lantern-v1',JSON.stringify(cfg))}catch{}}
const agents = {codex:'Codex',antigravity:'Antigravity',gemini:'Gemini CLI',claude:'Claude Code',opencode:'OpenCode',cursor:'Cursor',all:'任意助手|Any agent',off:'不绑定|Unbound'}
let camera=cfg.camera*limit, scale=.78*cfg.size/100, paused=false, loaded=false, selected=-1, selectEnd=0
let now=0, activity=0, nextEvent=17500, event=null, pointer=null, noticeUntil=0, connected=false
const companions = all('article').map((el,i)=>({i,el,id:i?'gemini':'lumi',x:lengthX/2+(i?47:-47),goal:null,
  rest:cfg.bed[i],work:false,ask:false,party:0,wave:0,velocity:0,dist:0,dir:1,step:0,bob:0,tilt:0,depth:0,
  next:2000+i*860,skin:null,dx:0,dy:0,heading:0,turn:0,custom:false}))
const atlas={}, names=['lumi','gemini','nap','rest','play','duel','hand','room']
const defaultHint='点头像选中伙伴，再点地面让她走过去。|Pick a portrait, then tap the floor to walk.'
function note(s,ms=3500){$('#info').textContent=t(s);noticeUntil=now+ms}
function wake(){activity=now}
function busy(p){return p.work||p.ask||p.party>now}
function sleeping(p){return !p.rest&&!busy(p)&&cfg.sleep>0&&now-activity>cfg.sleep*60000}
function locked(p){return p.rest||busy(p)||sleeping(p)}
function home(i){return camera+W/2+(i?60:-60)*scale}
function position(value){return clamp(value,60*scale,lengthX-60*scale)}
function schedule(){
  const sick=companions.filter(p=>p.rest).length
  nextEvent=now+(sick===1?34000:(22000+Math.random()*10000)/Math.max(.5,cfg.frequency))
}
function cancel(){
  if(event){for(const p of companions)p.goal=null;event=null}
  schedule()
}
function adjustCamera(v){
  camera=clamp(v,0,limit);cfg.camera=camera/limit
  $('#camera').value=Math.round(cfg.camera*1000)
  $('.rail span').style.left=(100*camera/lengthX)+'%'
  $('.rail span').style.width=(100*W/lengthX)+'%'
}
function face(p){
  const c=p.el.querySelector('canvas'),g=c.getContext('2d')
  g.clearRect(0,0,96,96)
  g.drawImage(p.skin,19,0,154,154,0,0,96,96)
}
function inspect(p){
  let key='idle'
  if(p.rest)key='bed'
  else if(pointer?.pet===p&&pointer.moved)key='drag'
  else if(event?.started&&event.kind==='care')key='care'
  else if(p.ask)key='waiting'
  else if(p.party>now)key='finished'
  else if(p.work)key='thinking'
  else if(sleeping(p))key='sleep'
  else if(event?.started)key='play'
  else if(p.wave>now)key='wave'
  else if(p.velocity>0)key='walk'
  return key
}
const labels={waiting:'等你确认|Needs input',finished:'完成啦|Done!',idle:'悠闲|Idle',walk:'散步|Walking',wave:'挥手|Waving',bed:'卧床|In bed',thinking:'思考中|Thinking',sleep:'午睡|Asleep',drag:'拎起|Held',play:'玩耍|Playing',care:'探望|Visiting'}
function status(){
  for(const p of companions){
    const state=p.el.querySelector('.state'),key=inspect(p)
    state.dataset.state=key;state.textContent=t(labels[key])
    const rest=p.el.querySelector('.rest')
    rest.textContent=t(p.rest?'恢复|Wake':'休息|Rest')
    rest.setAttribute('aria-pressed',String(p.rest))
    const button=p.el.querySelector('.select')
    button.setAttribute('aria-pressed',String(selected===p.i))
    const name=agents[cfg['agent'+p.i]]||agents.off
    p.el.querySelector('small').textContent=name.includes('|')?t(name):name
    const pin=all('.rail i')[p.i];pin.style.left=(100*p.x/lengthX)+'%'
  }
  const inBed=companions.filter(p=>p.rest).length
  $('#play').disabled=paused||inBed===2||companions.some(p=>!p.rest&&busy(p))
  $('#play').textContent=t(inBed?'探望|Visit':companions.some(p=>p.custom)?'挥手|Wave':'打闹|Play')
  $('#hop').disabled=paused||!!inBed||companions.some(busy)
  $('#call').disabled=paused
  $('#connection').textContent=t(connected?'已连接当前工作区|Workspace connected':'离线陪伴模式|Companion mode')
  $('#connection').classList.toggle('live',connected)
  if(now>noticeUntil)$('#info').textContent=t(defaultHint)
}
function localize(){
  document.documentElement.lang=cfg.language
  all('[data-t]').forEach(x=>x.textContent=t(x.dataset.t))
  const opts={agent0:agents,agent1:agents,sleep:{0:'从不|Never',1:'1 分钟|1 min',5:'5 分钟|5 min',15:'15 分钟|15 min',30:'30 分钟|30 min'},
    frequency:{0:'关闭|Off',.5:'偶尔|Sometimes',1:'标准|Normal',2:'频繁|Often'}}
  for(const [id,d] of Object.entries(opts)){
    const input=$('#'+id);input.replaceChildren()
    for(const [k,v] of Object.entries(d))input.add(new Option(v.includes('|')?t(v):v,k))
    input.value=cfg[id]
  }
  $('#language').value=cfg.language;$('#size').value=cfg.size
  for(const [id,label] of [['pause',paused?'继续|Resume':'暂停|Pause'],['options','设置|Settings'],['camera','平移房间|Pan room'],['room','拖拽房间或宠物|Drag the room or a pet']]){
    const x=$('#'+id);x.title=t(label);x.setAttribute('aria-label',x.title)
  }
  note(defaultHint,0);status()
}
function setRest(p){
  cancel();selected=-1;p.party=0;p.rest=!p.rest;cfg.bed[p.i]=p.rest;save()
  for(const q of companions){q.goal=null;q.velocity=0;q.wave=0;q.next=now+2400}
  if(p.rest){
    p.x=home(p.i)
    if(companions.every(q=>q.rest))companions.forEach(q=>q.x=home(q.i))
  }
  nextEvent=now+1600;note(p.rest?'已手动休息，点「恢复」即可起床。|Resting manually. Choose Wake to get up.':'睡饱了，又可以散步了。|Back on her feet.')
  status();paint()
}
function select(p){
  if(locked(p)||paused)return
  cancel();selected=p.i;selectEnd=now+7500;p.goal=null;p.wave=now+700;p.next=now+2500
  note('点房间地面，带她去那里。|Tap the floor to guide her.',7500)
}
function send(x){
  const free=companions.filter(p=>!locked(p)).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))
  const p=free.find(q=>q.i===selected)||free[0]
  if(!p||paused)return
  cancel();selected=-1;p.goal=position(x);p.next=now+2600;noticeUntil=0
}
function start(kind){
  if(!loaded||paused||pointer)return
  const patients=companions.filter(p=>p.rest)
  if(patients.length===2||companions.some(p=>!p.rest&&busy(p))||(!patients.length&&companions.some(locked))||companions.some(sleeping)){schedule();return}
  cancel();selected=-1
  const patient=patients[0]
  if(patient)kind='care'
  else if(kind==='play'&&companions.some(p=>p.custom)){companions.forEach(p=>p.wave=now+700);return}
  const center=patient?patient.x+(patient.i?-60:60)*scale:camera+W/2
  event={kind,center,patient,started:0,clip:choose([0,1])}
  for(const p of companions)if(!p.rest){p.goal=center+(p.i?60:-60)*scale;p.wave=0}
}
function roam(p){
  let x
  for(let tries=0;tries<24;tries++){
    x=position(Math.random()*lengthX)
    const other=companions[1-p.i]
    if(Math.abs(x-p.x)>95&&Math.abs(x-(other.goal??other.x))>78)break
  }
  p.goal=x
}
function move(p,dt){
  p.bob=p.tilt=0
  if(p.rest||pointer?.pet===p||(!event&&locked(p))||p.wave>now){
    if(locked(p)&&!event)p.goal=null
    p.velocity=0;return
  }
  if(p.goal==null&&!event&&now>p.next&&selected!==p.i)roam(p)
  if(p.goal==null){p.velocity=p.dist=0;return}
  const gap=p.goal-p.x,dir=Math.sign(gap)
  if(Math.abs(gap)<.01){
    p.x=p.goal;p.goal=null;p.velocity=p.dist=0;p.next=now+1800+Math.random()*3500;return
  }
  if(p.velocity&&p.dir!==dir){p.turn=now+95;p.velocity=p.dist=0}
  p.dir=dir
  if(now<p.turn)return
  p.velocity=Math.min(event?88:53,p.velocity+420*dt,Math.sqrt(740*Math.abs(gap)))
  const step=Math.min(Math.abs(gap),p.velocity*dt);p.x+=step*dir;p.dist+=step
  const phase=Math.PI*p.dist/((p.i?13.6:15.5)*(event?1.32:1))
  const weight=ease(p.dist/7)*ease(Math.abs(p.goal-p.x)/8),s=Math.sin(phase),b=Math.abs(s)
  p.bob=weight*b*(1.55-.55*b)*(p.i?5.1:4.4)
  p.tilt=dir*weight*((p.i?4.2:3.7)*s+.8)
}
function update(dt){
  now+=dt*1000
  if(now>selectEnd)selected=-1
  if(!event&&cfg.frequency&&now>=nextEvent&&!pointer&&selected<0)start(Math.random()<.66?'play':'jump')
  if(event&&companions.some(sleeping))cancel()
  for(const p of companions)move(p,dt)
  if(event){
    if(!event.started&&companions.every(p=>p.goal==null))event.started=now
    const duration=event.kind==='care'?4550:event.kind==='play'?clipEnds[event.clip].at(-1)+560:2100
    if(event.started&&now-event.started>=duration){
      cancel();for(const p of companions)p.next=now+1700+p.i*600
    }
  }
  const close=ease((109*scale-Math.abs(companions[0].x-companions[1].x))/(83*scale))
  for(const p of companions)p.depth=event?.started||p.rest?0:close*(companions[1-p.i].rest?-21:p.i?4:-23)
}

const rows=[[280,110,110,140,140,320],[120,120,120,120,120,120,120,220],[120,120,120,120,120,120,120,220],[140,140,140,280],[],[],[],[120,120,120,120,120,220]]
function frame(row,time){
  const ds=rows[row];let v=time%ds.reduce((a,b)=>a+b,0)
  return Math.max(0,ds.findIndex(n=>(v-=n)<0))
}
function tile(image,index,cols,sw,sh,x,y,w,h){
  ctx.drawImage(image,(index%cols)*sw,Math.floor(index/cols)*sh,sw,sh,x,y,w,h)
}
function ellipse(x,y,rx,ry,c){
  ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,2*Math.PI);ctx.fill()
}
function shadow(x,y,alpha){
  ctx.save();ctx.globalAlpha*=alpha
  ellipse(x,y,23*scale,4*scale,'#2c162e70')
  ellipse(x,y,14*scale,2.4*scale,'#210f2548');ctx.restore()
}
const arc=x=>x>=1||x<=0?0:4*x*(1-x)
// Pixel speech placard and two short bursts of confetti, in pet-local coordinates.
function signal(p){
  if(p.ask){
    const y=-148+Math.round(2*Math.sin(now/290))
    const rect=(x,dy,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y+dy,w,h)}
    const rim='#563343',paper='#ffe8ae'
    rect(-4,20,8,7,rim);rect(-2,21,4,4,paper)
    rect(-19,3,38,16,rim);rect(-16,0,32,22,rim)
    rect(-16,4,32,14,paper);rect(-14,2,28,18,paper)
    rect(-13,3,26,2,'#fff9dc')
    rect(-2,5,4,8,'#9b4134');rect(-2,15,4,3,'#9b4134')
    for(const side of [-1,1]){
      rect(side*24-1,4,3,6,paper);rect(side*27-1,12,4,3,paper)
    }
  }else if(p.party>now){
    const u=(2100-p.party+now)/2100
    ctx.save();ctx.globalAlpha*=Math.min(1,(1-u)*5)
    for(let i=0;i<14;i++){
      const v=clamp((u-(i%3)*.06)*1.24,0,1)
      if(!v||v===1)continue
      const x=(i%2?1:-1)*(17+v*(21+(i*19)%36)),y=-87-(37+i%4*7)*arc(v)+30*v
      ctx.fillStyle=['#fff2a5','#ff9dbc','#b4fff2','#e1b4ff'][i%4]
      ctx.fillRect(Math.round(x)-2,Math.round(y)-2,5,5)
      if(i%3===0){ctx.fillRect(x-5,y-1,11,2);ctx.fillRect(x-1,y-5,2,11)}
    }
    ctx.restore()
  }
}

function drawPet(p,elapsed){
  let x=p.x-camera,y=floor+p.depth,tilt=p.tilt,bob=p.bob,zoom=scale
  const rest=p.rest,nap=sleeping(p)
  let row=0,col=frame(0,now+470*p.i)
  const drag=pointer?.pet===p&&pointer.moved
  if(drag){x=pointer.x+pointer.dx;y=pointer.y+pointer.dy;row=pointer.dir;col=frame(row,now-pointer.start)}
  else if(p.wave>now){row=3;col=frame(3,700-p.wave+now)}
  else if(p.velocity>0){row=p.dir>0?9:10;col=4}
  else if(p.ask){row=3;col=frame(3,now*.6)}
  else if(p.party>now){
    const ms=2100-p.party+now
    bob=18*arc(ms/540)+11*arc((ms-560)/480)
    row=bob>0?4:3;col=bob>0?2:frame(3,ms)
  }
  else if(p.work){row=7;col=frame(7,now)}
  if(event?.started&&event.kind==='jump'){
    const one=arc((elapsed-(p.i?670:100))/540),two=arc((elapsed-1370)/560)
    x+=(p.i?-1:1)*zoom*(9*one+12*two);bob=20*one+16*two
    if(one+two>0){row=4;col=2}
  }
  if(event?.started&&event.kind==='care'&&!rest){
    const tr=ease(elapsed/1100)*ease((4550-elapsed)/1100),d=p.i?-1:1
    const walking=Math.min(elapsed,4550-elapsed)/1100
    const bounce=walking<1?Math.abs(Math.sin(Math.PI*3*walking)):0
    x+=zoom*(p.i?-25:33)*tr;bob=5*bounce;tilt=d*(3*tr+2*bounce)
    const f=tr<.2?0:tr<.65?1:tr<.95?2:3
    row=p.i?10:9;col=p.i?5-f:3+f
  }
  p.sx=x;p.sy=y
  if(!rest&&!drag)shadow(x,y,1-.045*bob)
  ctx.save();ctx.translate(x,y-bob*zoom);ctx.scale(zoom,zoom);ctx.rotate(tilt*Math.PI/180)
  if(selected===p.i&&!locked(p)){
    ctx.fillStyle='#ffdd9c';ctx.beginPath();ctx.moveTo(-5,-130);ctx.lineTo(5,-130);ctx.lineTo(0,-124);ctx.fill()
  }
  if(rest&&!p.custom){
    const lift=Math.round(8-8*Math.cos(now*.00245+p.i*1.6))
    tile(atlas.rest,p.i*17+lift,6,240,180,-60,-84,120,90)
  }else if(nap||rest){
    const b=1+.025*Math.sin(now/620+p.i*2)
    ctx.fillStyle='#fff5cb';ctx.font='bold 15px system-ui';ctx.shadowColor='#252035';ctx.shadowBlur=3
    ctx.fillText('z Z',0,-64+3*Math.sin(now/620));ctx.shadowBlur=0
    ctx.scale(1,b)
    if(p.custom)tile(p.skin,2,8,192,208,-60,-119,120,130)
    else tile(atlas.nap,p.i,2,120,130,-60,-122,120,130)
  }else{
    const index=row*8+col
    tile(p.skin,p.custom?index:tiles[p.id][index],8,192,208,-60,-122,120,130)
    if(!drag)signal(p)
  }
  ctx.restore()
}
function paint(){
  if(!loaded)return
  ctx.setTransform(2,0,0,2,0,0)
  ctx.fillStyle='#231a27';ctx.fillRect(0,0,W,H)
  const img=atlas.customRoom||atlas.room
  const ratio=Math.max(lengthX/img.width,H/img.height)
  ctx.drawImage(img,(lengthX-img.width*ratio)/2-camera,(H-img.height*ratio)/2,img.width*ratio,img.height*ratio)
  const g=ctx.createLinearGradient(0,145,0,H);g.addColorStop(0,'#1c112300');g.addColorStop(1,'#1c112359')
  ctx.fillStyle=g;ctx.fillRect(0,145,W,H-145)
  const ms=event?.started?now-event.started:0
  let mix=0
  if(event?.started&&event.kind==='play')mix=ease(Math.min(ms,clipEnds[event.clip].at(-1)+560-ms)/280)
  ctx.globalAlpha=1-mix
  const order=[...companions].sort((a,b)=>(a===pointer?.pet?100:a.depth)-(b===pointer?.pet?100:b.depth))
  for(const p of order)drawPet(p,ms)
  ctx.globalAlpha=1
  if(mix){
    const ends=clipEnds[event.clip],index=ends.findIndex(end=>end>ms-280)
    ctx.save();ctx.globalAlpha=mix;ctx.translate(event.center-camera,floor);ctx.scale(-scale,scale)
    const key=event.clip?'duel':'play'
    tile(atlas[key],tiles[key][index<0?ends.length-1:index],10,240,120,-120,-97,240,120)
    ctx.restore()
  }
  if(event?.kind==='care'&&ms>1100&&ms<3450){
    ctx.save();ctx.translate(event.center-camera,floor);ctx.scale(scale,scale)
    if(!event.patient.i){ctx.translate(-4,0);ctx.scale(-1,1)}
    if(event.patient.custom)ctx.translate(0,-43)
    tile(atlas.hand,Math.round((ms-1100)/2350*60),8,108,112,13,-112,54,56)
    ctx.restore()
  }
}
function coords(e){
  const r=canvas.getBoundingClientRect()
  return {x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}
}
function hit(x,y){
  return companions.filter(p=>Math.abs(p.sx-x)<45*scale&&p.sy-y<scale*(p.rest?83:120)&&p.sy-y>=-4)
    .sort((a,b)=>Math.abs(a.sx-x)-Math.abs(b.sx-x))[0]
}
canvas.onpointerdown=e=>{
  if(paused||pointer||e.button!==0||!loaded)return
  const {x,y}=coords(e),pet=hit(x,y)
  if(pet&&!pet.rest){cancel();pet.velocity=0;pet.goal=null}
  pointer={id:e.pointerId,x,y,x0:x,y0:y,pet:pet&&!pet.rest?pet:null,start:now,cam:camera,
    dx:(pet?.sx||0)-x,dy:(pet?.sy||0)-y,dir:1,moved:false}
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  const {x,y}=coords(e)
  if(!pointer){canvas.style.cursor=hit(x,y)?'pointer':'grab';return}
  if(pointer.id!==e.pointerId)return
  canvas.style.cursor='grabbing'
  if(Math.abs(x-pointer.x)>1)pointer.dir=x>pointer.x?1:2
  pointer.x=x;pointer.y=y
  if(Math.hypot(x-pointer.x0,y-pointer.y0)>4)pointer.moved=true
  if(pointer.moved&&!pointer.pet)adjustCamera(pointer.cam+pointer.x0-x)
}
function release(e){
  if(!pointer||pointer.id!==e.pointerId)return
  const q=pointer;pointer=null;canvas.style.cursor='grab'
  if(e.type==='pointerup'){
    if(q.pet&&q.moved){q.pet.x=position(camera+q.x+q.dx);q.pet.next=now+2000}
    else if(q.pet){if(q.pet.work){q.pet.wave=now+700}else select(q.pet)}
    else if(!q.moved&&q.y>H*.51)send(q.x+camera)
    else save()
  }
}
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release
canvas.onwheel=e=>{e.preventDefault();adjustCamera(camera+Math.sign(e.deltaY||e.deltaX)*38);save()}
canvas.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();adjustCamera(camera+(e.key==='ArrowRight'?25:-25));save()}}
$('#camera').oninput=e=>{adjustCamera(e.target.value*limit/1000);save();paint()}
for(const type of ['pointerdown','pointermove','keydown','wheel'])document.addEventListener(type,wake,{passive:true,capture:true})

for(const p of companions){
  p.el.querySelector('.rest').onclick=()=>setRest(p)
  p.el.querySelector('.select').onclick=()=>select(p)
}
$('#call').onclick=()=>{
  cancel();selected=-1
  for(const p of companions)if(!locked(p))p.goal=home(p.i)
  note('空闲的伙伴会走到眼前。|Idle pets will walk into view.')
}
$('#play').onclick=()=>start('play')
$('#hop').onclick=()=>start('jump')
$('#pause').onclick=()=>{
  paused=!paused;pointer=null;if(!paused){last=performance.now();resume()}
  $('#pause').setAttribute('aria-pressed',String(paused))
  $('#pause path').setAttribute('d',paused?'M7 5L19 12 7 19Z':'M8 5v14M16 5v14')
  localize();if(paused)note('动画已暂停。|Animation paused.')
}
$('#options').onclick=()=>{
  const section=$('#prefs');section.hidden=!section.hidden
  $('#options').setAttribute('aria-expanded',String(!section.hidden))
  if(!section.hidden)section.scrollIntoView({block:'nearest'})
}
for(const id of ['sleep','frequency','agent0','agent1','language','size']){
  $('#'+id).onchange=e=>{
    cfg[id]=['sleep','frequency','size'].includes(id)?Number(e.target.value):e.target.value
    if(id.startsWith('agent'))resetTracking()
    if(id==='language')localize()
    if(id==='size'){scale=.78*cfg.size/100;companions.forEach(p=>{p.x=position(p.x);if(p.goal!=null)p.goal=position(p.goal)})}
    cancel();save();refresh();paint()
  }
}
// Optional replacement images are stored only in this plugin's own isolated origin.
function openShelf(){
  return new Promise((ok,no)=>{
    const req=indexedDB.open('pocket-shelf',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('pictures')
    req.onerror=()=>no(req.error);req.onsuccess=()=>ok(req.result)
  })
}
async function shelf(id,value){
  const db=await openShelf()
  try{return await new Promise((ok,no)=>{
    const tx=db.transaction('pictures',value===undefined?'readonly':'readwrite'), store=tx.objectStore('pictures')
    const r=value===undefined?store.get(id):value===null?store.delete(id):store.put(value,id)
    tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error)
  })}finally{db.close()}
}
function image(src){
  return new Promise((ok,no)=>{
    const img=new Image()
    img.onload=()=>ok(img);img.onerror=()=>no(new Error('Cannot open '+src));img.src=src
  })
}
async function replaceArt(id,blob,persist){
  let pic
  if(blob){
    if(blob.size>12*1024*1024||!['image/png','image/webp','image/jpeg'].includes(blob.type))throw new Error('format')
    const url=URL.createObjectURL(blob)
    try{pic=await image(url)}finally{URL.revokeObjectURL(url)}
    if(id!=='room'&&(pic.width!==1536||pic.height!==2288))throw new Error('sheet')
    if(pic.width*pic.height>16000000)throw new Error('size')
  }
  if(persist)await shelf(id,blob)
  if(id==='room')atlas.customRoom=pic
  else{
    const p=companions.find(v=>v.id===id);p.skin=pic||atlas[id];p.custom=!!pic;face(p)
  }
  if(persist){cancel();paint()}
}
for(const input of all('input[type=file]')){
  input.onchange=async()=>{
    const blob=input.files[0];if(!blob||!loaded)return
    try{
      await replaceArt(input.dataset.art,blob,true)
      note('图片已保存在本机。|Image saved locally.')
    }catch{note('无法载入。请核对图片尺寸和格式。|Check the image dimensions and format.')}
    input.value=''
  }
}
$('#reset').onclick=async()=>{
  if(!loaded)return
  cfg={...defaults,bed:[false,false]};scale=.78;resetTracking();cancel();adjustCamera(limit/2)
  for(const p of companions){p.rest=false;p.x=home(p.i)}
  for(const k of ['lumi','gemini','room']){
    await replaceArt(k,null,false);try{await shelf(k,null)}catch{}
  }
  save();localize();refresh();paint()
}
// Keep only transient ids and states from the focused workspace.
let generation=0, workspace, timer, poll, previous=new Map()
const failed=new Set()
let anonymous=new Map(),skipAnonymous=false
// Some native chat agents expose neither a session nor a terminal id.
// Compare counts by kind so a reordered list cannot create a celebration.
function anonymousCompletions(list,completed){
  const next=new Map()
  for(const a of list){
    if(a.id||!a.agent)continue
    const counts=next.get(a.agent)||{total:0,done:0}
    counts.total++
    if(a.state==='done')counts.done++
    next.set(a.agent,counts)
  }
  for(const [agent,value] of next){
    const old=anonymous.get(agent)
    if(!skipAnonymous&&old?.total===value.total&&value.done>old.done)completed.push({agent})
  }
  anonymous=next;skipAnonymous=false
}
function matches(who,agent){
  return who!=='off'&&(who==='all'||agent===who||agent.startsWith(who+'-')||(who==='antigravity'&&agent==='agy'))
}
function resetTracking(){
  generation++;previous.clear();failed.clear();anonymous.clear();skipAnonymous=false
  for(const p of companions){p.work=false;p.ask=false;p.party=0}
}
function keyFor(a){return a.terminalId||a.sessionId||null}
async function refresh(){
  if(document.hidden)return
  const rev=++generation
  let list=[]
  try{
    if(host?.host?.has('agents.list')){
      const result=await host.host.call('agents.list',{})
      if(rev!==generation)return
      list=result.agents.map(a=>({id:keyFor(a),session:a.sessionId,agent:String(a.agent||'').toLowerCase(),state:a.state}))
      connected=true
    }
  }catch{if(rev!==generation)return;connected=false}
  const completed=list.filter(a=>{
    const before=previous.get(a.id)
    return a.id&&a.state==='done'&&before&&before.agent===a.agent&&
      (!a.session||!before.session||before.session===a.session)&&
      ['working','waiting','blocked'].includes(before.state)&&!failed.has(a.id)
  })
  anonymousCompletions(list,completed)
  previous=new Map(list.filter(a=>a.id).map(a=>[a.id,a]))
  for(const a of list)if(a.state==='done')failed.delete(a.id)
  for(const p of companions){
    const who=cfg['agent'+p.i],bound=a=>matches(who,a.agent)
    p.ask=list.some(a=>bound(a)&&(a.state==='waiting'||a.state==='blocked'))
    p.work=list.some(a=>bound(a)&&a.state==='working')
    if(p.ask||p.work||p.rest)p.party=0
    else if(!paused&&completed.some(bound))p.party=now+2100
    if(busy(p)){p.next=Math.max(now+1600,p.party+1800);p.wave=0;p.goal=null;p.velocity=p.bob=p.tilt=0}
  }
  if(event&&companions.some(p=>!p.rest&&busy(p)))cancel()
  status()
}
function changed(data){
  if(document.hidden)return
  if(data?.workspaceId&&workspace&&data.workspaceId!==workspace)return
  const key=keyFor(data||{})
  if(data?.mainAgent?.outcome&&data.mainAgent.outcome!=='success')skipAnonymous=true
  if(data?.state==='working')skipAnonymous=false
  if(key&&data.mainAgent?.outcome&&data.mainAgent.outcome!=='success'&&previous.has(key))failed.add(key)
  else if(key&&(data.state==='working'||data.mainAgent?.outcome==='success'))failed.delete(key)
  clearTimeout(timer);timer=setTimeout(refresh,100)
}
function focusChanged({context}){
  const next=context?.workspaceId??null
  if(!next||workspace!==next){
    workspace=next;resetTracking()
    if(!document.hidden){status();paint()}
  }
  clearTimeout(timer)
  if(!document.hidden)refresh()
}
let last=0,lastUI=0,raf=0
function animate(ts){
  raf=0
  if(document.hidden||paused)return
  const slow=!event&&!pointer&&companions.every(p=>sleeping(p)||p.rest)
  if(ts-last>=(slow?95:31)){
    update(Math.min((ts-last)/1000,slow ? .14 : .065));paint();last=ts
    if(ts-lastUI>240){status();lastUI=ts}
  }
  raf=requestAnimationFrame(animate)
}
function resume(){
  if(!paused&&!document.hidden&&!raf)raf=requestAnimationFrame(animate)
}
function visible(){
  clearInterval(poll);clearTimeout(timer)
  if(document.hidden){
    cancelAnimationFrame(raf);raf=0;pointer=null;resetTracking()
    return
  }
  last=performance.now();resume();refresh()
  if(host)poll=setInterval(refresh,15000)
}

async function boot(){
  localize();adjustCamera(camera)
  try{host?.on('theme',v=>document.documentElement.classList.toggle('light',v.colorScheme==='light'))}catch{}
  await Promise.all(names.map(async n=>{atlas[n]=await image('art/'+n+(n==='room'?'.png':'.webp'))}))
  for(const p of companions){p.skin=atlas[p.id];face(p)}
  for(const k of ['lumi','gemini','room']){
    try{const item=await shelf(k);if(item)await replaceArt(k,item,false)}catch{}
  }
  loaded=true;$('#loading').hidden=true
  if(cfg.bed.some(Boolean))nextEvent=1600
  paint()
  try{host?.on('agent.status.changed',changed)}catch{}
  try{host?.on('workspace.changed',focusChanged)}catch{}
  document.addEventListener('visibilitychange',visible)
  visible()
}
boot().catch(err=>{$('#loading').textContent=t('素材加载失败，请检查插件目录。|Check the plugin assets.');console.error(err)})
