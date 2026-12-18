// Pursuit and gunnery run independently: a moving interceptor can line up a shot
// without changing lanes, while losing sight immediately cancels the shot.
const {abs,min,max,hypot,cos,sin,atan2,round,floor,sqrt,PI}=Math
const dt=1/60
const clamp=(x,a,b)=>min(b,max(a,x))
const delta=(a,b)=>atan2(sin(a-b),cos(a-b))
const speed=o=>hypot(o.vx,o.vz)
const distance=(p,q)=>hypot(p.x-q.x,p.z-q.z)
const bearing=(p,q)=>atan2(p.x-q.x,p.z-q.z)
const street=(n,w)=>round(n/w)*w
const vertical=p=>street(p.x,80),horizontal=p=>street(p.z,100)
const shared=(p,q)=>{
  if(abs(p.x-vertical(p))<=12&&abs(q.x-vertical(p))<=12)return 'z'
  if(abs(p.z-horizontal(p))<=12&&abs(q.z-horizontal(p))<=12)return 'x'
  return null
}
function junctions(p){
  const x=vertical(p),z=horizontal(p),points=[]
  if(abs(p.x-x)<=12){
    const lo=floor(p.z/100)*100
    points.push({x,z:lo},{x,z:lo+100})
  }
  if(abs(p.z-z)<=12){
    const lo=max(0,floor(p.x/80)*80)
    points.push({x:lo,z},{x:lo+80,z})
  }
  return points.length?points:[{x,z}]
}

// Every junction on this grid connects to all others in its row and column.
// Enumerate the two shortest orthogonal routes for each entry/exit pair,
// penalising U-turns. Persist the chosen turn instead of re-planning every tick.
function plan(o,p){
  let path=[],cost=Infinity
  for(const a of junctions(o))for(const b of junctions(p)){
    for(const turn of [{x:a.x,z:b.z},{x:b.x,z:a.z}]){
      const route=[a,turn,b,p].filter((v,i,r)=>i===0||distance(v,r[i-1])>.01)
      for(let i=route.length-2;i>=0;i--){
        if(shared(i?route[i-1]:o,route[i+1]))route.splice(i,1)
      }
      let total=0,prev=o,heading=o.yaw
      for(const pt of route){
        const len=distance(prev,pt)
        if(len<.5)continue
        const next=bearing(prev,pt)
        total+=len+abs(delta(next,heading))*3
        heading=next;prev=pt
      }
      if(total<cost){cost=total;path=route.slice(0,-1)}
    }
  }
  return path
}
function navigate(o,g){
  const ai=o.ai
  if(shared(o,g)){ai.path=[];return g}
  if(!ai.path.length||g.time>=ai.repath){
    ai.path=plan(o,g)
    ai.repath=g.time+(o.kind==='driver'?1.5:.8)
  }
  while(ai.path.length&&distance(o,ai.path[0])<(o.kind==='driver'?3:6))ai.path.shift()
  return ai.path[0]||g
}
function enter(o,g,state){
  if(o.state===state)return
  o.state=state
  o.ai.since=g.time
  o.ai.stuck=0
}
function drive(o,heading,want,driver=false){
  const v=-sin(o.yaw)*o.vx-cos(o.yaw)*o.vz
  const turn=delta(heading,o.yaw)
  // Preserve the chosen U-turn direction across the ±π discontinuity.
  if(abs(turn)<2.45)o.ai.arc=0
  if(abs(turn)>2.95&&!o.ai.arc)o.ai.arc=o.x>vertical(o)?1:-1
  const angle=o.ai.arc&&abs(turn)>2.45?o.ai.arc*PI:turn
  const rate=driver?5.6:min(1.85,(abs(v)+.15)*.37,24/(abs(v)+.1))
  const step=clamp(angle,-rate*dt,rate*dt)
  o.yaw+=step
  if(want>0&&!driver&&abs(angle)>.45)want=min(want,5+5*max(0,cos(angle)))
  const next=v+clamp(want-v,-(driver?14:25)*dt,(driver?12:15)*dt)
  o.vx=-sin(o.yaw)*next;o.vz=-cos(o.yaw)*next
}

function avoid(o,g,heading,want){
  let ahead=5+speed(o)*.52,blocking
  for(const a of g.entities){
    if(a===o||a.dead||a.kind!=='car'&&a.kind!=='enemy')continue
    const dx=a.x-o.x,dz=a.z-o.z
    const along=-sin(o.yaw)*dx-cos(o.yaw)*dz
    if(along<=0||along>ahead||abs(dx*cos(o.yaw)-dz*sin(o.yaw))>2.65)continue
    if(a.kind==='enemy'&&along<3&&a.id>o.id)continue
    blocking=a;ahead=along
  }
  if(!blocking)return [heading,want]
  const a=blocking
  const side=(a.x-o.x)*cos(o.yaw)-(a.z-o.z)*sin(o.yaw)
  const sideSpace=(vertical(o)-o.x)*cos(o.yaw)-(horizontal(o)-o.z)*sin(o.yaw)
  if(g.time>=(o.ai.passUntil||0)){
    o.ai.pass=abs(sideSpace)>3?-Math.sign(sideSpace):side<0?-1:1
    o.ai.passUntil=g.time+.95
  }
  const follow=max(0,speed(a)*cos(o.yaw-a.yaw))
  if(ahead<7||follow+4<want){
    heading+=o.ai.pass*clamp(4/ahead,.1,.66)
    want=min(want,follow+max(0,(ahead-4.8)*1.3))
  }
  return [heading,want]
}
function intercept(o,g,axis){
  const lateral=axis==='z'?'x':'z',lane=axis==='z'?vertical(g):horizontal(g)
  const dir=Math.sign(g.car['v'+axis])
  const lead=(o[axis]-g[axis])*dir
  if(o.ai.axis!==axis||dir!==o.ai.dir){
    o.ai.axis=axis;o.ai.dir=dir
    o.ai.passLane=lane+(g[lateral]>lane?-4:4)
  }
  const aim={x:o.x,z:o.z}
  aim[axis]+=dir*max(10,speed(o)*.44)
  const offset=o.intercept?22:-16
  const inLine=o.intercept?lead>12:lead<-9
  aim[lateral]=inLine?clamp(g[lateral],lane-5,lane+5):o.ai.passLane
  const want=clamp(speed(g.car)+(offset-lead)*.85,0,54)
  return [bearing(o,aim),want]
}
export function pursue(o,g){
  const ai=o.ai??={path:[],repath:0,since:g.time,stuck:0}
  const d=distance(o,g),driver=o.kind==='driver'
  const v=speed(o),playerSpeed=g.car?speed(g.car):0
  const axis=shared(o,g)
  const direct=axis||d<12
  const elapsed=g.time-ai.since
  const moving=axis&&playerSpeed>(o.state==='intercept'?7:12)&&abs(g.car['v'+axis])>.9*playerSpeed
  if(!o.state)enter(o,g,'approach')

  if(!driver&&g.time<o.leadUntil&&d>16){
    drive(o,o.yaw,6)
    return
  }
  if(o.state==='unstuck'){
    if(elapsed<.9){
      drive(o,o.yaw+ai.escape*.7,elapsed<.65?-5:0)
      return
    }
    ai.path=[]
    enter(o,g,'approach')
  }
  if(o.state==='disengage'){
    if(elapsed<1.3&&axis){
      drive(o,ai.escape,14)
      return
    }
    enter(o,g,'approach')
  }
  const stop=driver?8:g.car?13+(o.id%3)*2:7
  const settled=direct&&playerSpeed<6
  if(o.state==='hold'&&(!settled||d>stop+6||ai.blind>1.4)){
    enter(o,g,'approach')
  }
  if(o.state!=='hold'){
    if(settled&&d<=stop+1&&!(ai.blind>1.4&&d>4)){
      enter(o,g,'hold')
    }else if(!driver&&moving){
      const headOn=(o.vx*g.car.vx+o.vz*g.car.vz)<-v*playerSpeed*.6
      if(d<20&&headOn){
        ai.escape=o.yaw+(o.x>vertical(o)?.2:-.2)
        enter(o,g,'disengage')
        drive(o,ai.escape,14)
        return
      }
      enter(o,g,'intercept')
    }else enter(o,g,'approach')
  }
  if(o.state==='hold'){
    drive(o,driver?bearing(o,g):o.yaw,0,driver)
    return
  }
  const destination=navigate(o,g)
  const remaining=distance(o,destination)
  let heading=bearing(o,destination)
  let want=driver?4.3:min(49,sqrt(40*max(1,remaining-(destination===g&&settled?stop:0)))+ (destination===g?0:1))
  if(o.state==='intercept')[heading,want]=intercept(o,g,axis)
  if(!driver){
    ai.stuck=v<.9&&want>3?ai.stuck+dt:0
    if(ai.stuck>.85){
      ai.escape=ai.pass||((o.id%2)?1:-1)
      enter(o,g,'unstuck')
      return
    }
    ;[heading,want]=avoid(o,g,heading,want)
  }
  drive(o,heading,want,driver)
}

export function gunner(o,g,visible){
  const ai=o.ai
  const range=o.kind==='driver'?36:55
  const angle=bearing(o,g)
  o.aimYaw=angle
  const canAim=distance(o,g)<range&&o.state!=='unstuck'&&o.state!=='disengage'&&
    (o.kind!=='driver'||abs(delta(angle,o.yaw))<.6)&&visible()
  if(!canAim){
    ai.blind=(ai.blind||0)+dt
    o.weaponState='scan'
    return false
  }
  ai.blind=0
  if(g.time<o.fireAt-.55){
    o.weaponState='cooldown'
    return false
  }
  if(o.weaponState!=='aim'){
    o.weaponState='aim'
    ai.aimAt=g.time+.5
  }
  if(g.time<o.fireAt||g.time<ai.aimAt)return false
  o.weaponState='attack'
  return true
}
