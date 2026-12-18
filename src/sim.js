import {pursue,gunner} from './enemy.js'
import R from '@dimforge/rapier3d-compat'
import {height} from './world.js'

export const cars = ['스포츠 쿠페','픽업트럭','고속 로드스터','장갑차']
export const guns = ['기관단총','산탄총','전자기 소총','로켓 발사기']
export const ammoNames = ['소구경탄','산탄','전자기탄','로켓']
export const caps = [300,60,80,20]
const dt=1/60, {sin,cos,hypot,abs,min,max,round,sign,floor}=Math
const clamp=(x,a,b)=>min(b,max(x,a))
const diff=(a,b)=>Math.atan2(sin(a-b),cos(a-b))
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const mobile=o=>['enemy','driver','car','player'].includes(o.kind)
const hostile=o=>o.kind==='enemy'||o.kind==='driver'
const foot=o=>o.kind==='player'||o.kind==='driver'
const vec=(x,y,z)=>({x,y,z})
const validPos=o=>Number.isFinite(o.x)&&Number.isFinite(o.z)&&Number.isFinite(o.yaw)
export function validSave(s){
  try {
    if(s.version!==2 || !['play','shop'].includes(s.mode) || !validPos(s) ||
       !s.runId || !s.visited || !s.chunks || !Array.isArray(s.entities) || !Array.isArray(s.newUnlocks) ||
       !Number.isFinite(s.speed)||!Number.isInteger(s.next)||s.next<1||
       ![s.time,s.credits,s.kills,s.explored,s.counter,s.seed].every(n=>Number.isFinite(n)&&n>=0) ||
       !Object.values(s.visited).every(v=>Array.isArray(v)&&v.every(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a<=b))||
       ![0,1,2,3].includes(s.medkits) || !(s.hp>0&&s.hp<=s.maxHp&&s.maxHp<=130) ||
       !caps.every((c,i)=>Number.isInteger(s.ammo[i])&&s.ammo[i]>=0&&s.ammo[i]<=c))return false
    const ids=new Set()
    function item(w) {
      if(!Number.isInteger(w?.id)||w.id>s.counter||w.id<1||ids.has(w.id)||
        !Number.isInteger(w.type)||!guns[w.type]||![0,1,2,3].includes(w.level))return false
      ids.add(w.id)
      return true
    }
    function vehicle(c) {
      return validPos(c)&&item(c)&&c.kind==='car'&&c.hp>0&&c.hp<=c.maxHp&&
        Number.isFinite(c.vx)&&Number.isFinite(c.vz)&&c.boost>=0&&c.boost<=100&&
        c.slots.length===3&&c.slots.every(w=>w===null||w.kind==='gun'&&item(w))
    }
    if(!Number.isInteger(s.selected)||s.selected<0||s.selected>2)return false
    if(s.car?(!vehicle(s.car)||!s.car.slots[s.selected]||s.hand):
       (s.selected!==0||s.hand?.kind!=='gun'||!item(s.hand)))return false
    if(s.mode==='shop'&&(!s.station||s.station.closed))return false
    if(!Number.isInteger(s.seed)||!s.newUnlocks.every(n=>cars.includes(n)||guns.includes(n)))return false
    if(s.station&&(!Number.isFinite(s.station.z)||s.station.stock.length!==4||
       !Array.isArray(s.station.previous)||s.station.previous.length!==s.next-2||
       !s.station.previous.every(p=>Number.isFinite(p.z)&&p.closed)||
       !s.station.stock.every(t=>['car','gun'].includes(t.kind)&&cars[t.type])))return false
    return s.entities.every(e=>validPos(e)&&(e.kind==='gun'?item(e):e.kind==='ammo'?
      item(e)&&Number.isInteger(e.count)&&e.count>0&&e.count<=caps[e.type]:vehicle(e)))
  }catch{return false}
}

export function createSim(totalKills=0,save=null){
  if(save&&!validSave(save))throw Error('저장된 도전을 읽을 수 없습니다')
  const g=save?structuredClone(save):{
    version:2,runId:Date.now().toString(36),seed:floor(Math.random()*4294967296),counter:0,
    time:0,mode:'play',hp:100,maxHp:100,kills:0,credits:0,newUnlocks:[],medkits:0,
    ammo:[120,0,0,0],x:2,z:0,yaw:0,speed:0,selected:0,hand:null,
    station:null,next:1,explored:0,visited:{},chunks:{},entities:[],cleared:0
  }
  const rng=()=> (g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0)/4294967296
  const pool=()=>g.totalKills>=50?4:g.totalKills>=20?3:2
  const pick=()=>floor(rng()*pool())
  const make=(kind,type,x=0,z=0,yaw=0)=>({id:++g.counter,kind,type,x,z,yaw,level:0,epoch:g.explored})
  function vehicle(type,x,z,yaw=0){
    const hp=[100,140,90,180][type]
    return {...make('car',type,x,z,yaw),hp,maxHp:hp,boost:100,slots:[null,null,null],vx:0,vz:0}
  }
  if(!save){
    g.car=vehicle(0,g.x,g.z)
    g.car.slots[0]=make('gun',0)
  }
  g.totalKills=totalKills
  g.events=[]
  g.prompt=''
  g.boosting=false
  Object.defineProperty(g,'slots',{get:()=>g.car?.slots??[g.hand]})
  const emit=(kind,data={})=>g.events.push({kind,...data})
  const say=text=>emit('message',{text})
  const player=()=>g.car??walker
  const walker={kind:'player',id:0,x:g.x,z:g.z,yaw:g.yaw,vx:0,vz:0}
  const put=o=>g.entities.push(o)
  function drop(w,x,z){
    Object.assign(w,{x,z,epoch:g.explored})
    put(w)
  }
  function boxes(x,z,type=0){
    put({...make('ammo',type,x,z),count:[36,10,12,4][type]})
  }
  g.save=()=>{
    const {events,prompt,totalKills,boosting,...s}=g
    return JSON.parse(JSON.stringify({...s,entities:s.entities.filter(o=>!hostile(o))}))
  }

  // Keep physics close to the origin. Road height is a single-valued surface,
  // so constrain each chassis vertically and project gravity onto its slope.
  const world=new R.World(vec(0,0,0)), queue=new R.EventQueue(true)
  world.timestep=dt
  const bodies=new Map(), owners=new Map(), walls=[], impacts=new Map()
  let ox,oz,zone
  g.dispose=()=>{queue.free();world.free()}
  function remove(o){
    const b=bodies.get(o)
    if(!b)return
    owners.delete(b.collider(0).handle)
    world.removeRigidBody(b)
    bodies.delete(o)
  }
  function local(x,y,z){return vec(x-ox,y,z-oz)}
  // Only buildings constrain the orbit. Vehicles between the camera and
  // the avatar fade locally in the renderer, but still block shots.
  const cameraHull=new R.Ball(.14)
  const identity={x:0,y:0,z:0,w:1}
  g.camera=(yaw,pitch)=>{
    const base=height(g.x,g.z)+1.53
    const offset=vec(.68*cos(yaw)+3.32*sin(yaw)*cos(pitch),-3.32*sin(pitch),-.68*sin(yaw)+3.32*cos(yaw)*cos(pitch))
    const hit=world.castShape(local(g.x,base,g.z),identity,offset,cameraHull,0,1,true,R.QueryFilterFlags.ONLY_FIXED)
    const a=hit?clamp(hit.time_of_impact-.035,0,1):1
    const x=g.x+offset.x*a,z=g.z+offset.z*a
    const ahead=vec(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
    return {x,y:max(height(x,z)+.23,base+offset.y*a),z,ahead,arm:a,pitch}
  }
  function shoulderAim(yaw,pitch){
    const cam=g.camera(yaw,pitch)
    const back=(g.x-cam.x)*cam.ahead.x+(height(g.x,g.z)+1.47-cam.y)*cam.ahead.y+(g.z-cam.z)*cam.ahead.z
    const sight=new R.Ray(local(cam.x+back*cam.ahead.x,cam.y+back*cam.ahead.y,cam.z+back*cam.ahead.z),cam.ahead)
    const hit=world.castRay(sight,230,true,undefined,undefined,undefined,bodies.get(walker))
    const reach=back+(hit?.timeOfImpact??230)
    const dx=cam.x+cam.ahead.x*reach-g.x
    const dy=cam.y+cam.ahead.y*reach-height(g.x,g.z)-1.47
    const dz=cam.z+cam.ahead.z*reach-g.z
    // Nearby cover between the lens and the player must not make the
    // character fire backwards.
    if(dx*cam.ahead.x+dy*cam.ahead.y+dz*cam.ahead.z<.1)return cam.ahead
    const d=hypot(dx,dy,dz)
    return vec(dx/d,dy/d,dz/d)
  }
  function wall(x,z,width,length){
    walls.push(world.createCollider(R.ColliderDesc.cuboid(width/2,50,length/2)
      .setTranslation(x-ox,10,z-oz).setFriction(0)))
  }
  function refresh(){
    const a=round(g.x/80),b=round(g.z/100),key=a+','+b+','+g.next
    if(zone===key)return
    zone=key
    ox=a*80; oz=b*100
    for(const o of bodies.keys())remove(o)
    for(const w of walls)world.removeCollider(w,false)
    walls.length=0
    if(a<5)wall(-12,oz,4,1000)
    for(let i=max(0,a-4);i<=a+3;i++)for(let j=b-4;j<=b+3;j++){
      const x=i*80+40,z=j*100+50
      if(i===0&&g.station&&(g.station.z===z||g.station.previous.some(s=>s.z===z))){
        wall(44,z,48,76)
        wall(16,z-25,8,26);wall(16,z+25,8,26)
      }else wall(x,z,56,76)
    }
    for(let i=max(0,a-2);i<=a+2;i++)for(let j=b-2;j<=b+2;j++){
      const k=i+','+j
      if(g.chunks[k]!=null)continue
      g.chunks[k]=g.explored
      const x=i*80,z=j*100
      if((i+j)%2===0)put(vehicle(k==='0,0'?1:pick(),x+7,z-23))
      const type=k==='0,0'?1:pick()
      put(make('gun',type,x+5,z-18))
      boxes(x+5,z-20,type);boxes(x+2,z-73)
    }
  }
  function bind(o){
    const h=foot(o)?.9:.83
    const p=local(o.x,height(o.x,o.z)+h,o.z)
    const b=world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(p.x,p.y,p.z).enabledTranslations(true,false,true)
      .lockRotations().setCcdEnabled(true))
    const desc=foot(o)?R.ColliderDesc.capsule(.55,.37):R.ColliderDesc.cuboid(1,h,2.12)
    const c=world.createCollider(desc.setFriction(.05).setMass(foot(o)?80:1200)
      .setRestitution(.12).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),b)
    bodies.set(o,b);owners.set(c.handle,o)
    return b
  }
  const speed=o=>hypot(o.vx,o.vz)
  const signed=o=>-o.vx*sin(o.yaw)-o.vz*cos(o.yaw)
  function drive(o,k){
    let v=signed(o)
    const steer=+!!k.a-+!!k.d, throttle=+!!k.w-+!!k.s
    g.boosting=!!k.shift&&o.boost>0&&v>=0&&!k.s&&!o.exhausted
    o.boost=clamp(o.boost+dt*(g.boosting?-20:10),0,100)
    if(!o.boost)o.exhausted=true
    if(!k.shift||o.boost>30)o.exhausted=false
    const drift=k.space&&abs(v)>4
    o.yaw+=dt*steer*(drift?2.35:1.85)/(1+abs(v)*.022)*clamp(v/4,-1,1)
    const f=sin(o.yaw),d=cos(o.yaw)
    o.grip=drift?1.35:min(13,(o.grip??13)+dt*24)
    const lateral=(o.vx*d-o.vz*f)*(1-o.grip*dt)
    const accel=g.boosting?22:throttle*v<0?23:[12,10,15,9][o.type]
    const top=[45,39,55,37][o.type]+(g.boosting?18:0)
    v+=dt*((g.boosting?1:throttle)*accel-((throttle||g.boosting)?.045:.19)*v)
    if(v>top)v=max(top,v-26*dt)
    v=max(-13,v)
    if(!throttle&&!g.boosting)v=sign(v)*max(0,abs(v)-dt*4)
    if(drift)v*=.992
    o.vx=-v*f+lateral*d
    o.vz=-v*d-lateral*f
  }
  const target=()=>min(10,2+floor(g.time/60))
  let spawnAt=g.time+5,fireAt=0,pending=0
  function spawn(index,initial){
    const x=round(g.x/80)*80,z=round(g.z/100)*100
    const across=abs(g.z-z)<10&&abs(sin(g.yaw))>.73
    const dir=(across?sin(g.yaw):cos(g.yaw))>=0?-1:1
    const ahead=initial&&index===0
    let spot
    for(let i=0;i<8;i++){
      const offset=dir*(ahead?39+i*7:-56-index*11-i*4)
      const lane=ahead?2:((index+i)%2? -3:3)
      const candidate=across&&g.x+offset>0?
        {x:g.x+offset,z:z+lane,yaw:-dir*Math.PI/2}:
        {x:x+lane,z:g.z+offset,yaw:dir===-1?0:Math.PI}
      if(g.entities.some(a=>mobile(a)&&dist(a,candidate)<8))continue
      spot=candidate
      break
    }
    if(!spot)return
    const o=vehicle(ahead?0:pick(),spot.x,spot.z,spot.yaw)
    o.kind='enemy';o.fireAt=g.time+5+rng()*2
    o.leadUntil=g.time+(ahead?1.8:0)
    o.intercept=index%2===1
    put(o)
  }
  function out(force){
    const c=g.car
    g.hand=c.slots[g.selected]; c.slots[g.selected]=null
    g.selected=0;g.car=null;g.boosting=false;g.speed=0
    g.hp-=force?20:max(0,floor((speed(c)*3.6-10)/2))
    if(force){
      for(const w of c.slots)if(w)drop(w,c.x,c.z)
      say('차량 파괴  ·  근처 차량에 탑승하세요')
    }else {c.epoch=g.explored;put(c)}
    for(const offset of [-1.85,1.85]){
      const x=c.x+cos(c.yaw)*offset,z=c.z-sin(c.yaw)*offset
      if(x> -9.6&&(abs(x-round(x/80)*80)<11.5||abs(z-round(z/100)*100)<11.5)){
        g.x=x;g.z=z;break
      }
    }
    Object.assign(walker,{x:g.x,z:g.z,yaw:g.yaw,vx:0,vz:0})
  }
  const pos=o=>vec(o.x,height(o.x,o.z)+1,o.z)
  function hurt(o,damage,credit=false){
    if(!o||o.dead||g.hp<=0)return
    if(o===player())emit('damage',pos(o))
    if(o===walker){g.hp-=damage;return}
    o.hp-=damage
    if(o.hp>0)return
    o.dead=true
    if(!foot(o))emit('explosion',pos(o))
    if(o===g.car)out(true)
    else{
      for(const w of o.slots||[])if(w)drop(w,o.x,o.z)
      if(credit&&hostile(o)){
        g.kills++;g.totalKills++;g.credits+=100
        emit('kill')
        if([20,50].includes(g.totalKills)){
          const t=pool()-1
          g.newUnlocks.push(cars[t],guns[t])
          say('영구 해금  ·  '+cars[t]+' + '+guns[t])
        }
        emit('reward',{...pos(o),text:'적 처치  +100'})
        boxes(o.x,o.z,g.slots[g.selected].type)
        if(rng()<.25)put(make('gun',pick(),o.x+1,o.z))
      }
    }
  }
  function shoot(o,type,dir,damage,length=230){
    const self=o===player(),origin=pos(o)
    origin.y+=foot(o)?(self?.47:.65):.3
    const ray=new R.Ray(local(origin.x,origin.y,origin.z),dir)
    const hit=world.castRay(ray,length,true,undefined,undefined,undefined,bodies.get(o))
    const victim=hit&&owners.get(hit.collider.handle)
    const at=hit?.timeOfImpact??length
    const p=vec(origin.x+at*dir.x,origin.y+at*dir.y,origin.z+at*dir.z)
    emit(self?'shot':'enemyShot',{...origin,tx:p.x,ty:p.y,tz:p.z,type,shooterId:o.id})
    if(self){
      if(victim&&!victim.dead){emit('hit',p);hurt(victim,damage,true)}
      if(type===3){
        emit('explosion',p)
        for(const a of bodies.keys())if(victim!==a&&o!==a&&dist(a,p)<6)hurt(a,damage*.65,true)
      }
    }else if(victim===player())hurt(victim,damage)
  }
  function seesPlayer(o){
    const y=height(o.x,o.z)+(foot(o)?1.65:1.3)
    const dx=g.x-o.x,dz=g.z-o.z,dy=height(g.x,g.z)+1-y
    const steps=Math.ceil(hypot(dx,dz)/3)
    for(let i=1;i<steps;i++){
      const f=i/steps
      if(height(o.x+dx*f,o.z+dz*f)>y+dy*f)return false
    }
    const ray=new R.Ray(local(o.x,y,o.z),vec(dx,dy,dz))
    const hit=world.castRay(ray,1,true,undefined,undefined,undefined,bodies.get(o))
    return hit&&owners.get(hit.collider.handle)===player()
  }
  function combat(k){
    if(k.fire&&fireAt<=g.time){
      const w=g.slots[g.selected],t=w.type
      if(g.ammo[t]<=0){say('탄약 없음');fireAt=g.time+.65}
      else{
        fireAt=g.time+[.085,.62,.48,1][t];g.ammo[t]--
        for(let i=0;i<(t===1?8:1);i++){
          const a=k.yaw+(i?(rng()-.5)*.095:0),p=k.pitch+(i?(rng()-.5)*.085:0)
          const dir=g.car?vec(-sin(a)*cos(p),sin(p),-cos(a)*cos(p)):shoulderAim(a,p)
          shoot(player(),t,dir,[12,8,65,120][t]*(1+w.level*.2))
        }
      }
    }
    for(const o of bodies.keys()){
      if(o.dead||!hostile(o)||!gunner(o,g,()=>seesPlayer(o)))continue
      o.fireAt=g.time+3+rng()*2
      const dx=g.x-o.x, dz=g.z-o.z,dy=height(g.x,g.z)+1-height(o.x,o.z)-(foot(o)?1.65:1.3)
      const d=hypot(dx,dy,dz)||1
      const error=.035+abs(g.speed)*.0023
      shoot(o,0,vec(dx/d+(rng()-.5)*error,dy/d+(rng()-.5)*error,dz/d+(rng()-.5)*error),min(25,10+floor(g.time/60)),d+3)
    }
  }
  function move(k){
    const p=player()
    if(g.car)drive(p,k)
    else{
      const side=+!!k.d-+!!k.a, forward=+!!k.w-+!!k.s
      const scale=(k.shift?6.6:3.45)/max(1,hypot(side,forward))
      p.vx=(side*cos(k.yaw)-forward*sin(k.yaw))*scale
      p.vz=(-side*sin(k.yaw)-forward*cos(k.yaw))*scale
      if(k.fire||k.aim)p.yaw=k.yaw
      else if(forward||side){
        const heading=Math.atan2(-p.vx,-p.vz)
        p.yaw+=clamp(diff(heading,p.yaw),-dt*13,dt*13)
      }
    }
    for(const o of bodies.keys())if(o!==p&&(o.dead||o===walker||dist(o,g)>205||!g.entities.includes(o)))remove(o)
    for(const o of [p,...g.entities]){
      if(!mobile(o)||o.dead||dist(o,g)>200||o!==p&&o.kind==='car'&&speed(o)<.01&&dist(o,g)>85)continue
      if(hostile(o))pursue(o,g)
      else if(o!==p){
        const f=max(0,1-5*dt/(speed(o)||.01));o.vx*=f;o.vz*=f
      }
      const b=bodies.get(o)||bind(o)
      if(!foot(o)&&speed(o)>1)o.vx-=4.9*(height(o.x+1,o.z)-height(o.x-1,o.z))*dt
      b.setTranslation(local(o.x,height(o.x,o.z)+(foot(o)?.9:.83),o.z),true)
      b.setRotation({x:0,y:sin(o.yaw/2),z:0,w:cos(o.yaw/2)},true)
      b.setLinvel(vec(o.vx,0,o.vz),true)
    }
    world.step(queue)
    for(const [o,b] of bodies){
      const q=b.translation()
      o.x=q.x+ox;o.z=q.z+oz
    }
    g.x=p.x;g.z=p.z;g.yaw=p.yaw
    queue.drainCollisionEvents((a,b,start)=>{
      if(!start)return
      const u=owners.get(a),v=owners.get(b)
      if(!u&&!v||u&&v&&foot(u)&&foot(v))return
      const key=[u?.id??-1,v?.id??-1].sort().join(',')
      if(impacts.get(key)>g.time)return
      let impact=0
      world.contactPair(world.getCollider(a),world.getCollider(b),m=>{
        const n=m.normal()
        impact=max(impact,abs(n.x*((u?.vx||0)-(v?.vx||0))+n.z*((u?.vz||0)-(v?.vz||0))))
      })
      if(impact<5)return
      impacts.set(key,g.time+1)
      const car=g.car
      hurt(u,20,v===car);hurt(v,20,u===car)
    })
    for(const [o,b] of bodies){
      const v=b.linvel()
      o.vx=v.x;o.vz=v.z
    }
    g.speed=g.car?signed(g.car):speed(walker)
  }

  // Union of covered intervals per street, independent of lane and direction.
  function explore(old){
    const lane=round(g.x/80),cross=round(g.z/100)
    const vertical=abs(g.x-lane*80)<=10&&(abs(g.z-cross*100)>10||abs(old.z-g.z)>=abs(old.x-g.x))
    if(!vertical&&abs(g.z-cross*100)>10)return
    const name=vertical?'z':'x'
    let a=min(old[name],g[name]),b=max(old[name],g[name])
    if(a===b)return
    const key=name+(vertical?lane:cross)
    const ranges=g.visited[key]??=[]
    let gain=b-a
    for(let i=ranges.length-1;i>=0;i--){
      const [l,r]=ranges[i]
      if(l>b||r<a)continue
      gain-=min(r,b)-max(l,a)
      a=min(a,l);b=max(b,r)
      ranges.splice(i,1)
    }
    ranges.push([a,b]);g.explored+=max(0,gain)
    if(g.explored>=250*g.next*(g.next+1)){
      const direction=sign(g.z-old.z)||(cos(g.yaw)>0?-1:1)
      let z=round((g.z+direction*160-50)/100)*100+50
      const previous=g.station?[...g.station.previous,{...g.station,closed:true,previous:undefined,stock:undefined}]:[]
      while(previous.some(s=>s.z===z))z+=100*direction
      const stock=[]
      for(const kind of ['car','gun']){
        const t=pick(),other=pool()<4?pool()+floor(rng()*(4-pool())):(t+1+floor(rng()*3))%4
        for(const type of [t,other])stock.push({kind,type,sold:false})
      }
      g.station={x:15,z,direction,no:g.next++,stock,previous,closed:false,epoch:g.explored}
      say('주유소 영업 중  ·  해안도로로 이동하세요')
    }
    const s=g.station
    if(s&&!s.closed&&abs(g.x)<=10&&(g.z-s.z)*s.direction>=100){s.closed=true;say('주유소 폐장')}
  }
  function equip(w,index){
    const old=g.slots[index]
    if(g.car)g.car.slots[index]=w
    else g.hand=w
    g.selected=index
    return old
  }
  function interact(k){
    g.prompt=''
    const s=g.station
    if(s&&!s.closed&&g.x>8&&g.x<20&&abs(g.z-s.z)<11){
      g.prompt='[E] 주유소 이용'
      if(k.e){
        if(s.no>2){
          const end=s.previous[s.no-3].epoch
          g.entities=g.entities.filter(o=>hostile(o)||o.epoch>=end)
          for(const key in g.chunks)if(g.chunks[key]<end)delete g.chunks[key]
          g.cleared=end;zone=null
        }
        if(g.car){g.car.vx=0;g.car.vz=0;g.speed=0}
        g.mode='shop';emit('save')
      }
      return
    }
    let o,best=Infinity
    for(const e of g.entities){
      if(e.dead||e.kind==='driver'||mobile(e)&&(g.car||speed(e)>5/3.6))continue
      const d=dist(e,g)
      if(d>(mobile(e)?3:g.car?4:3))continue
      const score=d-(abs(diff(k.yaw,Math.atan2(g.x-e.x,g.z-e.z)))<.4?5:0)
      if(score<best){best=score;o=e}
    }
    if(!o){pending=0;return}
    const label=o.kind==='ammo'?ammoNames[o.type]+' ×'+o.count:o.kind==='gun'?guns[o.type]:
      cars[o.type]+(hostile(o)?' 탈취':' 탑승')
    g.prompt='[E] '+label
    if(o.kind==='ammo'){
      if(k.e){
        const n=min(caps[o.type]-g.ammo[o.type],o.count)
        if(!n)return say('탄약 가득 참')
        o.count-=n;g.ammo[o.type]+=n
        say(ammoNames[o.type]+' +'+n)
        if(!o.count)o.dead=true
      }
      return
    }
    const slots=mobile(o)?o.slots:g.slots
    let index=slots.indexOf(null)
    if(index<0){
      if(slots.length===1){index=0;g.prompt+=' 교체'}
      else{
        if(k.e)pending=pending===o.id?0:o.id
        if(pending!==o.id)return
        g.prompt='[1–3] 교체할 칸 선택   [E] 취소'
        if(!slots[k.slot])return
        index=k.slot
      }
    }else if(!k.e)return
    if(!k.e&&pending!==o.id)return
    pending=0
    g.entities.splice(g.entities.indexOf(o),1)
    const replaced=slots[index]
    if(replaced)drop(replaced,g.x-1,g.z)
    if(mobile(o)){
      if(hostile(o))put({...make('driver',0,g.x,g.z),hp:45,maxHp:45,vx:0,vz:0,fireAt:g.time+1.5})
      delete o.ai;delete o.state;delete o.weaponState;delete o.aimYaw
      o.kind='car';g.car=o
      g.x=o.x;g.z=o.z;g.yaw=o.yaw
      equip(g.hand,index);g.hand=null
      remove(walker)
    }else equip(o,index)
    say(label)
  }

  g.offers=()=>{
    const c=g.car,w=g.slots[g.selected],level='최대 단계입니다'
    const add=(name,price,desc,reason)=>({name,price,desc,reason:reason||'',sold:false,replace:false})
    const noCar=!c&&'차량이 필요합니다'
    return [
      add('회복 아이템',50,'체력 30 회복 · H로 사용',g.medkits>=3&&'최대 3개 보유'),
      add('차량 수리',80,'내구도 완전 복구',noCar||c.hp===c.maxHp&&'내구도 최대'),
      add('무기 강화',120,guns[w.type]+' 피해 +20%',w.level>=3&&level),
      add('차량 강화',150,'차량 내구도 +20',noCar||c.level>=3&&level),
      add('체력 강화',150,'최대 체력 +10',g.maxHp>=130&&level),
      ...ammoNames.map((name,i)=>({...add(name,[1,3,2,5][i],guns[i]+' 전용 · 1발',g.ammo[i]>=caps[i]&&'탄약 가득 참'),max:caps[i]-g.ammo[i]})),
      ...(g.station?.stock||[]).map(({kind,type,sold})=>{
        const car=kind==='car'
        return {...add((car?cars:guns)[type],car?300:150,(car?'즉시 탑승':'무기 장착')+(type>=pool()?' · 이번 도전 한정':''),sold&&'품절'),sold,replace:!car&&!g.slots.includes(null)}
      })
    ]
  }
  g.buy=(i,n=1,slot)=>{
    if(g.mode!=='shop'||g.station.closed)return '영업 종료'
    const offer=g.offers()[i]
    if(!offer||!Number.isInteger(i))return '상품 없음'
    if(offer.reason)return offer.reason
    if(!Number.isInteger(n)||n<1||n>(offer.max??1))return '수량을 확인하세요'
    if(offer.price*n>g.credits)return '잔액 부족'
    if(offer.replace&&(!Number.isInteger(slot)||!g.slots[slot]))return '교체할 칸을 선택하세요'
    const c=g.car
    if(i===0)g.medkits++
    else if(i===1)c.hp=c.maxHp
    else if(i===2)g.slots[g.selected].level++
    else if(i===3){c.maxHp+=20;c.hp+=20;c.level++}
    else if(i===4){g.maxHp+=10;g.hp+=10}
    else if(i<9)g.ammo[i-5]+=n
    else{
      const product=g.station.stock[i-9]
      product.sold=true
      if(product.kind==='car'){
        const next=vehicle(product.type,g.x,g.z,g.yaw)
        g.slots.forEach((w,j)=>next.slots[j]=w)
        remove(player())
        g.car=next;g.hand=null;g.speed=0
      }else equip(make('gun',product.type),offer.replace?slot:g.slots.indexOf(null))
    }
    g.credits-=offer.price*n
    emit('save')
    return offer.name+' 구매 완료'
  }
  g.leave=()=>{
    if(g.mode!=='shop')return
    g.station.closed=true;g.mode='play';g.prompt=''
    emit('save')
  }
  function clean(){
    g.entities=g.entities.filter(o=>{
      const keep=!o.dead&&(!hostile(o)||dist(o,g)<(foot(o)?500:195))
      if(!keep)remove(o)
      return keep
    })
  }
  g.mapSeed??=g.seed
  refresh()
  for(let i=0;i<target();i++)spawn(i,true)
  g.step=(input={})=>{
    if(g.mode!=='play')return
    const k={yaw:g.yaw,pitch:0,...input}
    g.time+=dt
    if(g.time>=spawnAt){
      spawnAt=g.time+5
      const count=g.entities.filter(o=>o.kind==='enemy').length
      if(count<target())spawn(count,false)
      for(const [key,time] of impacts)if(time<=g.time)impacts.delete(key)
    }
    if(!pending&&g.slots[k.slot])g.selected=k.slot
    const old={x:g.x,z:g.z}
    refresh()
    move(k)
    combat(k)
    clean()
    if(g.hp>0){
      explore(old)
      if(k.f&&g.car)out(false)
      else if(k.h&&g.medkits&&g.hp<g.maxHp){g.hp=min(g.hp+30,g.maxHp);g.medkits--;say('체력 회복')}
      else interact(k)
    }
    clean()
    if(g.hp<=0){g.hp=0;g.mode='dead'}
  }
  return g
}


