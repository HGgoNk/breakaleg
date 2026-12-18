import {course} from './course.js'
const $=id=>document.getElementById(id)
export function formatTime(s){
  if(!Number.isFinite(s))return '--:--.---'
  const ms=Math.round(1000*s)
  return String(Math.floor(ms/60000)).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0')
}
const ctx=$('route').getContext('2d')
const X=p=>98-p.z*.74,Y=p=>60+p.x*.74
const circuit=new Path2D()
for(let s=0;s<course.length;s+=2){
  const p=course.at(s)
  circuit.lineTo(X(p),Y(p))
}
circuit.closePath()
function dot(p,r,color){
  ctx.beginPath();ctx.arc(X(p),Y(p),r,0,Math.PI*2)
  ctx.fillStyle=color;ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#031723';ctx.stroke()
}
function map(g){
  ctx.clearRect(0,0,430,360)
  for(const [n,c] of [[27,'#081623'],[13,'#deedf4']]){
    ctx.strokeStyle=c;ctx.lineWidth=n;ctx.stroke(circuit)
  }
  for(const gate of course.gates)dot(gate,7,'#658a9b')
  dot(course.gates[g.nextGate],12,'#5cf9ff')
  for(const e of g.entities)dot(e,11,'#ff7128')
  ctx.save()
  ctx.translate(X(g),Y(g));ctx.rotate(-g.yaw)
  ctx.beginPath();ctx.moveTo(23,0);ctx.lineTo(-14,15);ctx.lineTo(-7,0);ctx.lineTo(-14,-15);ctx.closePath()
  ctx.lineWidth=9;ctx.strokeStyle='#03121e';ctx.lineJoin='round';ctx.stroke()
  ctx.fillStyle='#65ffff';ctx.fill();ctx.restore()
}
const cache={}
function html(id,value){
  if(cache[id]!==value){$(id).innerHTML=value;cache[id]=value}
}
function upcoming(g){
  if(g.wrongWay)return '<span>코스 이탈　[ T ] 복구</span>'
  const s=g.progress
  const c=course.corners.find(c=>s<=c.end)
  if(!c&&g.lap===2)return 'FINISH　'+Math.ceil(course.length-s)+' m'
  const d=c?Math.max(0,c.start-s):course.length+course.corners[0].start-s
  const sign=(c||course.corners[0]).turn
  return '<b class="'+(d<80?'soon':'')+'">'+(sign>0?'↱':'↰')+'</b> '+(d<1?(sign>0?'우회전':'좌회전'):Math.ceil(d)+' m')
}
export function renderHUD(g,records){
  const free=g.mode==='free',race=g.mode==='race'
  $('route').hidden=free
  if(!free)map(g)
  html('score',free?'FREE DRIVE':(race?'<div>POS <strong>'+g.rank+'</strong> / 4</div>':'TIME TRIAL')+
    '<div>LAP <strong>'+g.lap+'</strong> / 2</div>')
  html('distance',free?'BAY CITY':'<strong>'+formatTime(g.time)+'</strong><div>BEST　'+formatTime(records[g.mode])+'</div>')
  html('direction',free?'':upcoming(g))
  html('countdown',free?'':g.countdown?String(Math.ceil(g.countdown)):g.time<.95?'GO!':'')
  $('boostFx').style.opacity=g.boosting?1:0
  $('prompt').textContent=g.prompt
  html('tip',g.time>8?'':!g.car?'WASD 이동　← → 둘러보기':free?'F 하차　C 시점　ESC 메뉴':'W 가속　A D 조향　SHIFT 부스트　SPACE 드리프트　C 시점')
  const a=g.car
  if(!a){html('status','');return}
  if(!$('speed')){
    html('status','<div><strong id="speed"></strong> KM/H</div><div id="nitro"><b></b></div><small>BOOST</small>')
  }
  $('speed').textContent=(g.speed<-.5?'R ':'')+Math.round(Math.abs(g.speed)*3.6)
  $('nitro').firstChild.style.width=a.boost+'%'
}
