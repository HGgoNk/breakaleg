import R from '@dimforge/rapier3d-compat'
import {course} from './course.js'
import {height} from './world.js'

export const cars=['스포츠 쿠페','픽업트럭','고속 로드스터','장갑차']
const top=[49,45,53,43], power=[12,11,14,10], handling=[1,.92,1.06,.85]
const {sin,cos,atan2,hypot,min,max,abs,sign,sqrt,round,PI}=Math
const dt=1/60
const vec=(x,y,z)=>({x,y,z})
const clamp=(x,a,b)=>max(a,min(b,x))
const delta=(a,b)=>atan2(sin(a-b),cos(a-b))
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const speed=a=>hypot(a.vx,a.vz)
const signed=a=>-a.vx*sin(a.yaw)-a.vz*cos(a.yaw)
const mod=s=>((s%course.length)+course.length)%course.length
const gap=s=>mod(s+course.length/2)-course.length/2
const road=(s,lane)=>{
  const p=course.at(s)
  return {x:p.x+lane*cos(p.yaw),z:p.z-lane*sin(p.yaw),yaw:p.yaw}
}
function cornerDistance(s){
  let d=course.length
  for(const c of course.corners){
    if(c.start<=s&&s<=c.end)return 0
    d=min(d,mod(c.start-s))
  }
  return d
}
function racer(id,type,kind,s,lane){
  return {id,type,kind,...road(s,lane),lane,homeLane:lane,progress:s,lap:1,nextGate:0,
    boost:100,vx:0,vz:0,steer:0,grip:16,safe:s,lastGate:0,stuck:0,rank:1}
}

export function createRace(mode='race',type=0){
  const free=mode==='free',events=[],entities=[]
  const start=racer(1,type,'car',1,2)
  const g={mode,phase:free?'play':'countdown',countdown:free?0:3,time:0,
    mapSeed:712,assist:true,x:start.x,z:start.z,yaw:start.yaw,speed:0,boosting:false,
    car:start,entities,events,prompt:'',lap:1,rank:mode==='race'?4:1,lapTimes:[],
    nextGate:0,progress:1,wrongWay:false}
  const walker={id:0,kind:'walker',x:g.x,z:g.z,yaw:g.yaw,vx:0,vz:0}
  const rivals=mode==='race'?[racer(2,(type+1)%4,'rival',5,-3),
    racer(3,(type+2)%4,'rival',13,3),racer(4,(type+3)%4,'rival',18,-.5)]:[]
  entities.push(...rivals)
  if(free)for(let i=1;i<=3;i++)entities.push(racer(1+i,(type+i)%4,'car',i*11,-6))
  const pack=[start,...rivals]
  const world=new R.World(vec(0,0,0)),queue=new R.EventQueue(true)
  world.timestep=dt
  const body=new Map(),walls=[]
  let frames=0,countFrames=180,lapStart=0,lastCrash=-1,lastCar=start,block=''
  g.dispose=()=>{queue.free();world.free()}
  function wall(x,z,w,d){
    const desc=R.ColliderDesc.cuboid(w/2,45,d/2).setTranslation(x,12,z).setFriction(.02)
    walls.push(world.createCollider(desc))
  }
  function streets(){
    const a=round(g.x/80),b=round(g.z/100)
    if(block===a+','+b)return
    for(const c of walls)world.removeCollider(c,false)
    walls.length=0;block=a+','+b
    const l=free?max(0,a-3):0,r=free?a+3:5,t=free?b-3:-5,u=free?b+3:2
    wall(-12,(t+u+1)*50,4,(u-t+1)*100)
    for(let i=l;i<=r;i++)for(let j=t;j<=u;j++)wall(i*80+40,j*100+50,56,76)
    if(!free)block='course'
  }
  function bind(a){
    const desc=R.RigidBodyDesc.dynamic().enabledTranslations(true,false,true).lockRotations().setCcdEnabled(true)
    const b=world.createRigidBody(desc)
    const shape=a===walker?R.ColliderDesc.capsule(.55,.37):R.ColliderDesc.cuboid(1,.81,2.13)
    world.createCollider(shape.setMass(a===walker?80:[1200,1450,1080,1800][a.type])
      .setRestitution(.09).setFriction(.08).setActiveEvents(R.ActiveEvents.COLLISION_EVENTS),b)
    body.set(a,b)
    return b
  }
  streets()
  const cameraHull=new R.Ball(.22),identity={x:0,y:0,z:0,w:1}
  g.camera=(yaw,pitch)=>{
    const base=height(g.x,g.z)+1.53
    const offset=vec(.68*cos(yaw)+3.32*sin(yaw)*cos(pitch),-3.32*sin(pitch),-.68*sin(yaw)+3.32*cos(yaw)*cos(pitch))
    const hit=world.castShape(vec(g.x,base,g.z),identity,offset,cameraHull,0,1,true,R.QueryFilterFlags.ONLY_FIXED)
    const arm=hit?clamp(hit.time_of_impact-.035,0,1):1
    const x=g.x+offset.x*arm,z=g.z+offset.z*arm
    return {x,y:max(height(x,z)+.23,base+offset.y*arm),z,arm,pitch,
      ahead:vec(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))}
  }

  // Recover on the last verified piece of track. Never reset across a gate.
  function recover(a){
    const s=free?1:clamp(a.safe,a.lastGate,course.gates[a.nextGate].s-.25)
    let lane=a.homeLane
    for(const candidate of [lane,-3.8,3.8,0]){
      const p=road(s,candidate)
      if(!pack.some(b=>b!==a&&dist(b,p)<4.8)){lane=candidate;break}
    }
    const pose=road(s,lane)
    pose.yaw=a.yaw+delta(pose.yaw,a.yaw)
    Object.assign(a,pose,{progress:s,vx:0,vz:0,steer:0,lane,stuck:0,grip:16})
    if(a===g.car){
      g.boosting=false;g.wrongWay=false
      events.push({kind:'reset',text:'차량 위치 복구'})
    }
  }

  // All four vehicles drive through the same rigid-body integrator. Rivals
  // change lanes only after checking side clearance; overtakes are physical.
  function rivalLane(a,p){
    let target=a.homeLane,limit=Infinity
    if(a.done)return {target,limit:35}
    for(const b of pack){
      if(b===a||b.done)continue
      const d=gap(b.progress-a.progress)
      if(d<.5||d>24)continue
      const side=course.project(b.x,b.z).offset
      if(abs(side-p.offset)>2.9&&abs(target-side)>2.9)continue
      const alt=side>=0?-3.8:3.8
      const clear=pack.every(c=>c===a||c===b||abs(gap(c.progress-a.progress))>9||
        abs(course.project(c.x,c.z).offset-alt)>2.9)
      if(clear)target=alt
      if(d<12&&abs(side-p.offset)<2.75)limit=min(limit,max(0,speed(b)+2*(d-6)))
    }
    return {target,limit}
  }
  function drive(a,k){
    const ai=a.kind==='rival',assist=ai||(!free&&g.assist)
    const p=course.project(a.x,a.z)
    let v=signed(a)
    const input=ai?0:+!!k.d-+!!k.a
    const throttle=ai?1:+!!k.w-+!!k.s
    a.steer+=(input-a.steer)*dt*10
    const drift=!ai&&k.space&&abs(v)>6
    let yawRate=-a.steer*handling[a.type]*(drift?2.45:2.05)*clamp(v/5,-1,1)/(1+.023*abs(v))
    let limit=Infinity
    if(assist&&v>=0&&abs(p.offset)<12&&abs(delta(p.yaw,a.yaw))<1.9){
      const d=cornerDistance(p.s)
      const curveSpeed=ai?[0,0,18,20,22][a.id]:drift?23:input?20:16
      const cornerCap=sqrt(curveSpeed**2+39*max(0,d-4))
      if(ai){
        const line=rivalLane(a,p)
        a.lane+=clamp(line.target-a.lane,-dt*5,dt*5)
        limit=min(cornerCap,line.limit)
      }else{
        // A/D adjust the racing line; holding a direction cuts an apex.
        a.lane=clamp(a.lane+a.steer*dt*9,-4.8,4.8)
        limit=cornerCap
      }
      const look=clamp(6+v*.33,7,19)
      const q=road(p.s+look,a.lane)
      const aim=atan2(a.x-q.x,a.z-q.z)
      const error=delta(aim,a.yaw)
      const correction=2*v*sin(error)/max(4,dist(q,a))
      yawRate=clamp(correction,-2.4,2.4)
    }
    const boost=!ai&&k.shift&&v>=0&&!k.s&&a.boost>0&&!a.empty&&limit>v+1
    if(!ai){
      g.boosting=!!boost
      a.boost=clamp(a.boost+dt*(boost?-20:10),0,100)
      if(a.boost===0)a.empty=true
      if(!k.shift||a.boost>30)a.empty=false
    }
    const maxV=ai?[0,0,42,46,49][a.id]:top[a.type]+(boost?19:0)
    const accel=boost?23:throttle*v<0?26:ai?[0,0,10.6,11.4,12.6][a.id]:power[a.type]
    const cap=min(maxV,limit)
    if(v>cap)v=max(cap,v-24*dt)
    else v=min(cap,v+dt*((boost?1:throttle)*accel-(throttle||boost?.045:.19)*v))
    v=max(-14,v)
    if(!throttle&&!boost)v=sign(v)*max(0,abs(v)-dt*4)
    a.yaw+=dt*yawRate
    const s=sin(a.yaw),c=cos(a.yaw)
    a.grip=drift?(assist?6:2):min(18,a.grip+dt*30)
    const lateral=(a.vx*c-a.vz*s)*(1-a.grip*dt)
    a.vx=-v*s+lateral*c;a.vz=-v*c-lateral*s
    if(abs(v)>1)a.vx-=4.9*(height(a.x+1,a.z)-height(a.x-1,a.z))*dt
  }
  function walk(k){
    const side=+!!k.d-+!!k.a,forward=+!!k.w-+!!k.s
    const scale=(k.shift?8:5.5)/max(1,hypot(side,forward))
    const yaw=k.yaw??g.yaw
    walker.vx=(side*cos(yaw)-forward*sin(yaw))*scale
    walker.vz=(-side*sin(yaw)-forward*cos(yaw))*scale
    if(side||forward)walker.yaw+=clamp(delta(atan2(-walker.vx,-walker.vz),walker.yaw),-.2,.2)
  }
  function physics(k){
    const player=g.car||walker
    if(free)streets()
    for(const a of [player,...entities]){
      if(a===walker)walk(k)
      else if(a.kind==='rival'||a===g.car)drive(a,k)
      else{
        const friction=max(0,1-8*dt/max(speed(a),.01))
        a.vx*=friction;a.vz*=friction
      }
      const b=body.get(a)||bind(a)
      b.setTranslation(vec(a.x,height(a.x,a.z)+(a===walker?.93:.82),a.z),true)
      b.setRotation({x:0,y:sin(a.yaw/2),z:0,w:cos(a.yaw/2)},true)
      b.setLinvel(vec(a.vx,0,a.vz),true)
    }
    world.step(queue)
    queue.drainCollisionEvents((a,b,start)=>{
      if(!start||!g.car||g.time-lastCrash<.5)return
      const handle=body.get(g.car).collider(0).handle
      if(a!==handle&&b!==handle)return
      const v=body.get(g.car).linvel()
      if(hypot(v.x-g.car.vx,v.z-g.car.vz)<2)return
      events.push({kind:'crash',x:g.car.x,z:g.car.z,y:height(g.car.x,g.car.z)+1})
      lastCrash=g.time
    })
    for(const [a,b] of body){
      const p=b.translation(),v=b.linvel()
      a.x=p.x;a.z=p.z;a.vx=v.x;a.vz=v.z
    }
  }
  function board(a){
    if(body.has(walker)){world.removeRigidBody(body.get(walker));body.delete(walker)}
    entities.splice(entities.indexOf(a),1)
    g.car=a;g.prompt=''
  }
  function interact(k){
    g.prompt=''
    if(g.car){
      if(!k.f)return
      const a=g.car
      if(speed(a)>3){events.push({kind:'message',text:'정차 후 하차하세요'});return}
      for(const side of [-2.15,2.15]){
        const x=a.x+side*cos(a.yaw),z=a.z-side*sin(a.yaw)
        if(x< -9.5||abs(x-round(x/80)*80)>11.5&&abs(z-round(z/100)*100)>11.5||
            entities.some(e=>hypot(e.x-x,e.z-z)<2.4))continue
        Object.assign(walker,{x,z,yaw:a.yaw,vx:0,vz:0})
        a.vx=a.vz=0;lastCar=a;entities.push(a);g.car=null;g.boosting=false
        break
      }
    }
    if(!g.car){
      const a=entities.filter(e=>dist(e,walker)<3.6&&speed(e)<2)
        .sort((a,b)=>dist(a,walker)-dist(b,walker))[0]
      if(a){
        g.prompt='[E] '+cars[a.type]+' 탑승'
        if(k.e&&!k.f)board(a)
      }
    }
  }
  function checkpoint(a){
    const ai=a!==g.car
    const p=course.project(a.x,a.z),change=gap(p.s-a.progress)
    const onRoad=dist(p,a)<10.8
    a.progress=p.s
    if(a.done)return
    const gate=course.gates[a.nextGate]
    const along=(a.x-gate.x)*-sin(gate.yaw)+(a.z-gate.z)*-cos(gate.yaw)
    const forward=gap(p.s-gate.s)
    if(!ai)g.wrongWay=speed(a)>2&&(!onRoad||
      -a.vx*sin(p.yaw)-a.vz*cos(p.yaw)<-1||p.s>gate.s+4&&p.s<course.length-3)
    if(onRoad&&p.s>=a.lastGate&&p.s<gate.s-.25&&abs(change)<3)a.safe=p.s
    if(ai){
      a.stuck=!onRoad||speed(a)<1.5?a.stuck+dt:0
      if(a.stuck>1.6){recover(a);return}
    }
    if(!onRoad||change<=0||change>3||abs(along)>2||forward<0||forward>=change)return
    a.lastGate=gate.s;a.safe=gate.s;a.nextGate++
    if(a.nextGate<course.gates.length){
      if(!ai)events.push({kind:'gate'})
      return
    }
    if(!ai){
      g.lapTimes.push(g.time-lapStart);lapStart=g.time
      events.push({kind:'lap'})
    }
    if(a.lap===2){
      a.done=true;a.finishedAt=g.time;a.progress=course.length;a.nextGate=course.gates.length-1
      if(!ai)g.phase='finished'
      return
    }
    a.lap++;a.lastGate=0;a.safe=0;a.nextGate=0
  }
  function standings(){
    // Gate count dominates projected distance. Reversing over the start line
    // cannot gain a lap or move a car ahead in the field.
    const score=a=>(a.lap-1)*course.length+
      (a.progress>a.safe+10&&a.safe<15?0:clamp(a.progress,a.lastGate,course.gates[a.nextGate].s))
    const order=[...pack].sort((a,b)=>a.done&&b.done?a.finishedAt-b.finishedAt:
      a.done?-1:b.done?1:score(b)-score(a))
    order.forEach((a,i)=>a.rank=i+1)
    const a=g.car
    g.lap=a.lap;g.rank=a.rank;g.progress=a.progress;g.nextGate=a.nextGate
  }
  g.step=(k={})=>{
    if(g.phase==='finished')return
    if(g.phase==='countdown'){
      g.countdown=--countFrames/60
      if(countFrames===0)g.phase='play'
      return
    }
    g.time=++frames/60
    if(k.reset){
      if(!g.car)board(lastCar)
      recover(g.car)
    }
    physics(k)
    if(free)interact(k)
    else{
      for(const a of pack)checkpoint(a)
      standings()
    }
    const a=g.car||walker
    g.x=a.x;g.z=a.z;g.yaw=a.yaw;g.speed=g.car?signed(a):speed(a)
  }
  return g
}
