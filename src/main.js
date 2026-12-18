import RAPIER from '@dimforge/rapier3d-compat'
import {graphics} from './graphics.js'
import {loadModels} from './blenderAssets.js'
import {createRace,cars} from './race.js'
import {renderHUD,formatTime} from './hud.js'
import {sound,drive,fx} from './sound.js'

const $=id=>document.getElementById(id)
const paths={
 play:'M6 3L21 12 6 21Z',resume:'M4 11a8 8 0 1 1 2 7M4 4v7h7M12 7v5l3 2',
 gear:'M9 3h6l1 3 3 1 2 5-2 4-3 2-1 3H9l-1-3-3-2-2-4 2-5 3-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 keys:'M2 5h20v14H2zM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 full:'M4 9V4h5M15 4h5v5M4 15v5h5M15 20h5v-5',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19L19 5',
 timer:'M12 7v5l4 2M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
 road:'M8 3L2 21M16 3L22 21M12 3v4m0 3v4m0 3v4'
}
const icon=k=>'<svg viewBox="0 0 24 24" fill="'+(k==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const button=(key,label,primary=false,i='',extra='',disabled=false)=>'<button class="btn '+(primary?'primary':'')+'" data-do="'+key+'" '+(disabled?'disabled':'')+'>'+(i?icon(i):'')+label+extra+(primary?'<span class="end">'+icon('right')+'</span>':'')+'</button>'
let notification
function notify(msg){
  $('notice').textContent=msg;$('notice').hidden=false
  clearTimeout(notification);notification=setTimeout(()=>$('notice').hidden=true,3800)
}
function read(k){
  try{return JSON.parse(localStorage.getItem('breakaleg.'+k))}catch{notify('저장 데이터를 읽지 못했습니다.');return null}
}
function write(k,value){
  try{
    if(value)localStorage.setItem('breakaleg.'+k,JSON.stringify(value))
    else localStorage.removeItem('breakaleg.'+k)
    return true
  }catch{notify('저장소에 기록하지 못했습니다. 브라우저의 저장 권한을 확인하세요.');return false}
}
const cfg={graphics:'medium',sound:true,sensitivity:100,day:0,assist:true,...read('settings'),...read('raceSettings')}
const records=read('circuit')||{wins:0}
const home=$('home'),overlay=$('overlay'),hud=$('hud'),view=$('view')
const labels={race:'서킷 레이스',trial:'타임 트라이얼',free:'자유 주행'}
let gfx,g,page='boot',showing=0,yaw=0,pitch=0,keys={},once={},last=0,acc=0,chase=false
let dragging=false,edge=0
function carView(n){
  showing=(n+4)%4;gfx.show(showing)
  $('showcase').innerHTML='<button data-do="prev" aria-label="이전 차량">'+icon('left')+'</button><div><span>0'+(showing+1)+' / 04</span><b>'+cars[showing]+'</b></div><button data-do="next" aria-label="다음 차량">'+icon('right')+'</button>'
}
const options=()=>button('controls','조작법',false,'keys')+button('settings','설정',false,'gear')
function clearInput(){
  keys={};once={};edge=0;dragging=false;acc=0
}
function clearGame(){
  clearInput();drive(null)
  if(g){g.dispose();gfx.clear();g=null}
  overlay.hidden=hud.hidden=true
  overlay.replaceChildren()
}
function menu(){
  clearGame();page='home';home.hidden=false
  $('actions').innerHTML=button('race','레이스 시작',true,'play','<small>2 LAPS</small>')+
    button('trial',labels.trial,false,'timer','<small>SOLO</small>')+
    button('free',labels.free,false,'road')+'<div class="pair">'+options()+'</div>'
  $('career').innerHTML='<div>최고 랩 <strong>'+formatTime(records.lap)+'</strong><span class="next">우승</span><strong>'+records.wins+'</strong> 회</div>'
  carView(showing);audioIcon()
  document.querySelector('[data-do=full]').innerHTML=icon('full')
}
function panel(name,title,body,close=true){
  clearInput();drive(null);page=name;overlay.hidden=false
  overlay.innerHTML='<section class="panel"><div class="row"><i class="stripes"></i><h2>'+title+'</h2>'+
    (close?'<button class="close" data-do="back" aria-label="닫기">'+icon('close')+'</button>':'')+'</div>'+body+'</section>'
}
function pause(){
  panel('pause','일시 정지','<p>'+labels[g.mode]+'　/　'+cars[showing]+'　/　'+formatTime(g.time)+'</p>'+
    button('resume','계속 주행',true,'play')+button('retry','다시 시작',false,'resume')+options()+button('home','메인 메뉴',false,'left'))
}
function controls(){
  const lines=[['W / S','가속 / 제동 · 후진'],['A / D','좌우 조향'],['SHIFT','부스트 · 놓으면 충전'],['SPACE','드리프트'],['C / Q','시점 변경 / 후방 확인'],['← → / DRAG','둘러보기'],['R / T','시점 정렬 / 차량 복구'],['F / E','자유 주행에서 정차 후 하차 / 탑승'],['ESC','일시 정지']]
  panel('controls','조작법',lines.map(([k,v])=>'<div class="option"><kbd>'+k+'</kbd>'+v+'</div>').join('')+
   '<p>체크포인트를 순서대로 통과해 두 바퀴를 완주하세요. 조향 보조를 켜면 코너를 자동으로 따라갑니다. A와 D로 추월할 위치를 고르세요.</p>')
}
function settings(){
  const select=(key,title,items)=>'<label class="option">'+title+'<select data-cfg="'+key+'">'+items.map(([v,s])=>'<option value="'+v+'" '+(cfg[key]===v?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'
  const toggle=[[true,'켜기'],[false,'끄기']]
  panel('settings','설정',select('assist','레이스 조향 보조',toggle)+select('day','출발 시간',[[0,'낮'],[170,'노을'],[350,'밤']])+
    select('graphics','그래픽',[['low','낮음'],['medium','보통'],['high','높음']])+select('sound','소리',toggle)+
    '<label class="option">시점 감도<input data-cfg="sensitivity" type="range" min="30" max="200" value="'+cfg.sensitivity+'"></label>'+button('back','완료',true))
}
function audioIcon(){document.querySelector('[data-do=sound]').innerHTML=icon(cfg.sound?'sound':'mute')}
overlay.addEventListener('change',({target:t})=>{
  const k=t.dataset.cfg
  if(!k)return
  cfg[k]=k==='graphics'?t.value:JSON.parse(t.value)
  if(g)g.assist=cfg.assist
  if(k==='graphics')gfx.resize(cfg.graphics)
  if(k==='sound'){sound(cfg.sound);audioIcon()}
  write('raceSettings',cfg)
})
function finish(){
  const record=!records[g.mode]||g.time<records[g.mode]
  if(record)records[g.mode]=g.time
  records.lap=Math.min(records.lap||Infinity,...g.lapTimes)
  if(g.mode==='race'&&g.rank===1)records.wins++
  write('circuit',records);fx('finish')
  const title=g.mode==='race'?g.rank+'위 완주':'타임 트라이얼 완주'
  panel('finish',title,'<p>베이 시티 서킷　/　'+cars[showing]+'</p><div class="result">'+formatTime(g.time)+
    (record?'<em>개인 신기록</em>':'')+'</div>'+
    g.lapTimes.map((t,i)=>'<div class="option">LAP 0'+(i+1)+'<b>'+formatTime(t)+'</b></div>').join('')+
    '<div class="option">모드 최고 기록<b>'+formatTime(records[g.mode])+'</b></div>'+
    button('retry','다시 도전',true,'resume')+button('home','메인 메뉴',false,'left'),false)
}
function resume(){
  overlay.hidden=true;overlay.replaceChildren();page='play';last=performance.now()
}
function start(mode){
  clearGame();home.hidden=true;hud.hidden=false
  g=createRace(mode,showing);g.assist=cfg.assist
  yaw=g.yaw;pitch=0;chase=false
  $('feed').textContent=''
  draw(0);resume()
  if(g.countdown)fx('tick')
}
function back(){
  if(page==='play')pause()
  else if(page==='pause')resume()
  else if(page==='controls'||page==='settings')g?pause():menu()
  else if(page==='finish')menu()
}
document.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.do
  if(!action||!gfx)return
  if(action==='sound'){
    cfg.sound=!cfg.sound;audioIcon();write('raceSettings',cfg)
  }
  sound(cfg.sound);fx('click')
  switch(action){
    case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('전체 화면을 사용할 수 없습니다.'));break
    case 'prev':carView(showing-1);break
    case 'next':carView(showing+1);break
    case 'home':menu();break
    case 'settings':settings();break
    case 'controls':controls();break
    case 'race':case 'trial':case 'free':start(action);break
    case 'retry':start(g.mode);break
    case 'back':back();break
    case 'resume':resume();break
  }
})
const key=e=>e.code.toLowerCase().replace(/^key/,'').replace(/^shift(left|right)$/,'shift')
addEventListener('keydown',e=>{
  if(!gfx||e.altKey||e.ctrlKey||e.metaKey)return
  const k=key(e)
  if(k==='escape'&&!e.repeat)return back()
  if(page==='home'&&k.startsWith('arrow')){if(!e.repeat)carView(showing+(k==='arrowleft'?-1:1));return}
  if(page!=='play')return
  e.preventDefault()
  if(e.repeat)return
  if(k==='c'&&g.car)chase=!chase
  if(k==='r'){yaw=g.yaw;pitch=edge=0}
  if(k==='t'||k==='backspace')once.reset=true
  if(k==='f'||k==='e')once[k]=true
  keys[k]=true
})
addEventListener('keyup',e=>delete keys[key(e)])
addEventListener('blur',()=>{if(page==='play')pause()})
addEventListener('resize',()=>{if(gfx){gfx.resize();if(g)draw(0)}})
for(const el of [view,$('turn')]){
  el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);dragging=true})
  el.addEventListener('lostpointercapture',()=>dragging=false)
  el.addEventListener('pointerleave',()=>edge=0)
  el.addEventListener('pointermove',e=>{
    if(page==='home'&&dragging)gfx.rotate(e.movementX)
    if(page!=='play'||(g.car&&!dragging))return
    const speed=.0032*cfg.sensitivity/100
    yaw-=e.movementX*speed
    pitch=Math.max(-1,Math.min(.75,pitch-e.movementY*speed))
    edge=!g.car&&e.clientX<25?1:!g.car&&e.clientX>innerWidth-25?-1:0
  })
}
function draw(dt){
  const rear=keys.q&&g.car
  gfx.frame(g,rear?g.yaw+Math.PI:yaw,rear?0:pitch,dt,g.car?.steer||0,chase,cfg.day)
  renderHUD(g,records)
}
let feedUntil=0
function events(){
  for(const e of g.events){
    gfx.event(e);fx(e.kind)
    if(e.kind==='lap'||e.text){
      $('feed').textContent=e.text||'마지막 랩　'+formatTime(g.lapTimes[0])
      feedUntil=g.time+2.3
    }
    if(e.kind==='reset'){yaw=g.yaw;pitch=edge=0}
  }
  g.events.length=0
  if(g.time>feedUntil)$('feed').textContent=''
}
function loop(t){
  const dt=Math.max(0,Math.min((t-last)/1000,.15));last=t
  if(!g)gfx.menu(t/1000)
  if(page==='play'){
    const pan=Number(!!keys.arrowleft)-Number(!!keys.arrowright)
    yaw+=dt*Math.PI*(pan||edge*cfg.sensitivity/100)
    if(g.car&&!pan&&!dragging){
      const d=yaw-g.yaw,decay=Math.exp(-10*dt)
      yaw=g.yaw+Math.atan2(Math.sin(d),Math.cos(d))*decay
      pitch*=decay
    }
    const tick=Math.ceil(g.countdown)
    acc+=dt
    while(acc>=1/60&&g.phase!=='finished'){
      const y=g.yaw,c=g.car
      g.step({...keys,...once,yaw,pitch})
      if(g.car)yaw=c?yaw+g.yaw-y:g.yaw
      if(!!c!==!!g.car)pitch=edge=0
      once={};acc-=1/60;events()
    }
    if(Math.ceil(g.countdown)!==tick)fx(g.countdown?'tick':'go')
    drive(g);draw(dt)
    if(g.phase==='finished')finish()
  }
  requestAnimationFrame(loop)
}
async function init(){
  try{
    await Promise.all([RAPIER.init(),loadModels()])
    gfx=graphics(cfg.graphics);menu();gfx.menu(0)
    $('boot').hidden=true;requestAnimationFrame(loop)
  }catch(e){
    console.error(e)
    $('boot').innerHTML='<small>3D 화면 또는 물리 엔진을 준비하지 못했습니다. WebGL 2 지원과 하드웨어 가속을 확인하세요.</small><button onclick="location.reload()">다시 시도</button>'
  }
}
init()



