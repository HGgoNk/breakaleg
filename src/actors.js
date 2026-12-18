import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {driver} from './blenderAssets.js'

const {sin,cos,PI,hypot,sqrt,min,max,exp}=Math
const vec=(...xyz)=>new T.Vector3(...xyz)
const X=vec(1,0,0)
const clamp=(v,a=0,b=1)=>min(b,max(a,v))
const replacements={
  'Signal shell':0x086a88, Seam:0x042939, Reflector:0x94ffff, Horizon:0x00dfff
}

// A driver behind glass holds the wheel. Re-use the posed body across cars,
// keeping upper and lower geometry separate for the breathing motion.
const seatedBodies=[]
function seatedBody(obj,torso){
  obj.updateWorldMatrix(true,true)
  const inv=new T.Matrix4().copy(obj.matrixWorld).invert()
  const skins=[[],[]]
  obj.traverse(n=>{
    if(!n.isMesh)return
    let p=n
    while(p!==obj && p!==torso)p=p.parent
    if(p!==obj)return
    const bright=n.material.emissiveIntensity>0 && n.material.emissive.getHex()!==0
    const g=n.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,n.matrixWorld))
    const c=bright?n.material.emissive:n.material.color
    const color=new T.BufferAttribute(new Float32Array(g.attributes.position.count*3),3)
    for(let i=0;i<color.count;i++)color.setXYZ(i,c.r,c.g,c.b)
    g.setAttribute('color',color)
    skins[+bright].push(g)
  })
  const root=new T.Group()
  root.position.copy(obj.position)
  root.name=obj.name
  skins.forEach((list,i)=>{
    if(!list.length)return
    const mat=i?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshStandardMaterial({vertexColors:true,roughness:.54})
    root.add(new T.Mesh(mergeGeometries(list),mat))
  })
  return root
}
function seat(model){
  const out=model.clone(),chest=out.getObjectByName('Torso')
  out.userData.pose=({time=0}={})=>{chest.rotation.x=.064+.007*sin(time*2.8)}
  out.userData.pose()
  return out
}
const playerMaterials=new WeakMap()
function colorPlayer(node){
  const old=node.material
  if(!old || !(old.name in replacements))return
  if(!playerMaterials.has(old)){
    const m=old.clone()
    m.color.setHex(replacements[old.name])
    if(m.emissiveIntensity>0)m.emissive.copy(m.color)
    playerMaterials.set(old,m)
  }
  node.material=playerMaterials.get(old)
}

// Rest transforms are translated only. The joint positions and lengths come
// directly from the Blender empties and are expressed in parent space.
function chain(upper,lower,end,pole){
  const a=lower.position.clone(),b=end.clone()
  const A=a.length(),B=b.length(),u=a.normalize(),v=b.normalize()
  const line=vec(),normal=vec(),elbow=vec(),toEnd=vec(),inv=new T.Quaternion()
  return (target,foot,roll=0)=>{
    line.subVectors(target,upper.position)
    const d=clamp(line.length(),Math.abs(A-B)+.001,A+B-.0001)
    line.normalize()
    normal.copy(pole).addScaledVector(line,-line.dot(pole)).normalize()
    const h=(A*A-B*B+d*d)/(2*d)
    elbow.copy(line).multiplyScalar(h).addScaledVector(normal,sqrt(max(0,A*A-h*h)))
    toEnd.copy(line).multiplyScalar(d).sub(elbow).normalize()
    upper.quaternion.setFromUnitVectors(u,elbow.normalize())
    inv.copy(upper.quaternion).invert()
    lower.quaternion.setFromUnitVectors(v,toEnd).premultiply(inv)
    if(foot){
      inv.multiplyQuaternions(upper.quaternion,lower.quaternion).invert()
      foot.quaternion.setFromAxisAngle(X,roll).premultiply(inv)
    }
  }
}

export function actor(player=false,seated=false){
  if(seated&&seatedBodies[+player])return seat(seatedBodies[+player])
  const out=new T.Group(),rig=driver()
  rig.name='Rig'
  if(player)rig.traverse(colorPlayer)
  out.add(rig)
  function attach(name,parent=rig){
    const joint=rig.getObjectByName(name)
    if(!joint)throw Error('Missing Pursuer joint '+name)
    if(parent!==rig)parent.attach(joint)
    return joint
  }
  const torso=attach('Torso'),helmet=attach('Helmet',torso)



  const limbs=[-1,1].map(sign=>{
    const id=sign<0?'_R':'_L'
    const thigh=attach('Leg'+id),shin=attach('Shin'+id,thigh),foot=attach('Foot'+id,shin)
    const arm=attach('Arm'+id,torso),forearm=attach('Forearm'+id,arm)
    const grip=sign<0?vec(-.056,1.347,-.418):vec(0,1.375,-.576)
    const hand=grip.sub(torso.position).sub(arm.position).sub(forearm.position)
    return {
      sign,foot,handPos:vec(),ankle:vec(),reach:shin.position.length()+foot.position.length(),
      leg:chain(thigh,shin,foot.position,vec(.22*sign,0,-1)),
      arm:chain(arm,forearm,hand,vec(.38*sign,-1,0))
    }
  })
  let cycle=0,fwd=0,lateral=0
  function pose({dt=0,time=0,forward=0,side=0,pitch=0}={}){
    const breath=sin(time*2.8)
    if(seated){
      torso.rotation.x=.064+.007*breath
      helmet.rotation.x=-.075
      for(const {sign,leg,arm,foot,ankle,handPos} of limbs){
        leg(ankle.set(sign*.142,.575,-.485),foot,.27)
        arm(handPos.set(sign*.151,.258,-.469))
      }
      return
    }

    const blend=1-exp(-16*dt)
    fwd+=(forward-fwd)*blend;lateral+=(side-lateral)*blend
    const speed=hypot(fwd,lateral),k=clamp(speed/2.1),run=clamp((speed-2.8)/4.4)
    const cadence=1.12+run*.98
    cycle=(cycle+dt*cadence*k)%1
    const phase=cycle*PI*2
    const stance=clamp(.71*cadence/max(.01,speed),.19,.56)
    const stride=min(.71,speed*stance/(cadence*max(.25,k)))*clamp(speed/.48)
    const lift=.078+.24*run
    const bob=-.015+.0035*breath-k*(.03+.035*run+.024*cos(2*phase-2.2))
    rig.position.set(.026*k*sin(phase),bob,0)
    for(const limb of limbs){
      const {sign,ankle,reach}=limb
      const phaseLeg=(cycle+(sign<0?.5:0))%1
      const swing=max(0,(phaseLeg-stance)/(1-stance))
      const travel=stride*(phaseLeg<stance?.5-phaseLeg/stance:-.5*cos(PI*swing))
      const along=travel/max(.001,speed)
      const heel=k*lift*sin(PI*swing)**1.4
      ankle.set(sign*(.183-k*.066)+lateral*along-rig.position.x,.23+heel,-fwd*along+sign*.026*(1-k))
      limb.roll=-k*(.34+.42*run)*sin(PI*swing)**2*(1.35-swing)
      // Lower the pelvis to keep planted feet on the road at full reach.
      const dx=ankle.x-sign*.093
      const yRoom=sqrt(max(0,reach**2-dx*dx-ankle.z*ankle.z))
      rig.position.y=min(rig.position.y,ankle.y+yRoom-.966)
    }
    for(const {leg,ankle,foot,roll} of limbs){
      ankle.y-=rig.position.y
      leg(ankle,foot,roll)
    }
    const lean=-k*(.047+.12*run)*fwd/max(.1,speed)
    const sway=clamp(lateral/6,-1,1)*-.115+.026*k*sin(phase)
    const upper=lean+.01*breath
    torso.rotation.set(upper,-.17*k*sin(phase),sway,'YXZ')
    helmet.rotation.set(.3*pitch-upper,-torso.rotation.y*.8,-sway*.85)
    for(const {sign,arm,handPos} of limbs){
      const swing=sign*Math.sin(phase+.65)*k
      arm(handPos.set(sign*(.255+.046*k),-.155+.21*run+.1*Math.abs(swing),-.065+.29*swing-.13*run))
    }
  }
  out.userData.pose=pose
  pose()
  if(seated){
    const body=seatedBody(rig,torso)
    body.add(seatedBody(torso,torso))
    const model=new T.Group()
    model.add(body)
    seatedBodies[+player]=model
    return seat(model)
  }
  return out
}

