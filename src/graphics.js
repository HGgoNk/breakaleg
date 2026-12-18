import {makeTrack} from './track.js'
import {course} from './course.js'
import * as T from 'three'
import {makeWorld,height} from './world.js'
import {car,cockpit} from './blenderAssets.js'
import {actor} from './actors.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'

const $=id=>document.getElementById(id)
const v=new T.Vector3()
// Keep shared model materials intact when the camera passes through one car.
const faded=new WeakMap()
function setCutaway(model,on){
  if(!!model.userData.cutaway===on)return
  model.userData.cutaway=on
  model.traverse(mesh=>{
    if(!mesh.isMesh)return
    if(on){
      const mat=mesh.material
      if(!faded.has(mat)){
        const ghost=mat.clone()
        ghost.transparent=true;ghost.opacity=.08;ghost.depthWrite=false
        faded.set(mat,ghost)
      }
      mesh.userData.solid=mat
      mesh.material=faded.get(mat)
    }else if(mesh.userData.solid){
      mesh.material=mesh.userData.solid
      delete mesh.userData.solid
    }
  })
}
const sight=new T.Ray(), carBounds=new T.Box3(), intersection=new T.Vector3()
function obstructs(e,g,camera){
  const s=Math.sin(e.yaw),c=Math.cos(e.yaw)
  const dx=camera.x-e.x,dz=camera.z-e.z
  const base=height(e.x,e.z)
  sight.origin.set(dx*c-dz*s,camera.y-base,dx*s+dz*c)
  const x=g.x-camera.x,z=g.z-camera.z
  sight.direction.set(x*c-z*s,height(g.x,g.z)+1.1-camera.y,x*s+z*c)
  const length=sight.direction.length()
  sight.direction.normalize()
  carBounds.min.set(-1.19,0,-2.43)
  carBounds.max.set(1.19,[1.6,2.29,1.65,2.46][e.type],2.43)
  return carBounds.containsPoint(sight.origin)||
    !!sight.intersectBox(carBounds,intersection)&&intersection.distanceTo(sight.origin)<length
}
function radial(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [r,a] of [[0,1],[.17,.88],[.55,.36],[1,0]])gradient.addColorStop(r,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
export function graphics(quality){
  const renderer=new T.WebGLRenderer({canvas:$('view'),alpha:true,antialias:true,powerPreference:'high-performance'})
  renderer.autoClear=false
  renderer.shadowMap.type=T.PCFShadowMap
  const showroom=new T.Scene(),scene=new T.Scene(),foreground=new T.Scene()
  const camera=new T.PerspectiveCamera(70,1,.08,1100),preview=new T.PerspectiveCamera(28,1,.1,50),eye=new T.PerspectiveCamera(70,1,.025,8)
  const texture=radial()
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,color:0,transparent:true,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2;shadow.scale.set(3.8,7,1)
  function light(s,c,p,x,y,z){
    const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);s.add(l)
  }
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
  const env=pmrem.fromScene(room,.025).texture
  room.dispose();pmrem.dispose()
  for(const s of [showroom,scene,foreground]){s.environment=env;s.environmentIntensity=s===showroom?.39:s===scene?.09:.25}
  showroom.add(new T.HemisphereLight(0xcde6ff,0x765952,.85))
  light(showroom,0xfff0de,1.82,-4,6,3)
  light(showroom,0x73deff,3,2,2,-3)
  light(showroom,0xf8753c,.68,5,1,1)
  foreground.add(new T.HemisphereLight(0xe5f6ff,0x9e8792,1.55))
  light(foreground,0xfff5e1,2,-4,3,-2)
  let angle=2.25,model,world,viewItem,viewKey,steer=0
  function show(i){
    model?.removeFromParent()
    model=car(i)
    const dark=shadow.clone()
    dark.scale.set(5,9,1)
    model.add(dark,shadow.clone(),shadow.clone())
    for(let s of [-1,1]){
      const lamp=new T.Sprite(new T.SpriteMaterial({map:texture,blending:T.AdditiveBlending,depthWrite:false,color:0x9ceaff,opacity:.7}))
      lamp.scale.set(1,.24,1)
      lamp.position.set([.603,.752,.86,.78][i]*s,[.644,1.19,.67,1.28][i],[-2.27,-2.21,-2.15,-2.12][i])
      model.add(lamp)
      const pool=shadow.clone()
      pool.material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,opacity:.38,color:0xbceaff,blending:T.AdditiveBlending})
      pool.scale.set(1.45,5,1);pool.position.set(s*.64,.01,-3.84);model.add(pool)
    }
    showroom.add(model);angle=2.25
  }
  function resize(q=quality){
    quality=q
    const w=innerWidth,h=innerHeight,a=w/h
    renderer.setPixelRatio(Math.min(devicePixelRatio,q==='high'?2:q==='medium'?1.25:.73))
    renderer.setSize(w,h,false)
    for(const c of [camera,eye]){c.aspect=a;c.updateProjectionMatrix()}
    preview.position.set(0,2.05,9.5);preview.lookAt(0,.71,0)
    preview.zoom=Math.min(.98,a*.516)
    preview.setViewOffset(w,h,-.196*w,-.141*h,w,h)
    preview.updateProjectionMatrix()
  }
  resize()
  function menu(time){
    renderer.shadowMap.enabled=false
    model.rotation.y=angle+Math.sin(time*.46)*.055
    renderer.clear();renderer.render(showroom,preview)
  }
  const objects=new Map()
  const hero=actor(true)
  const groundShadow=shadow.clone()
  groundShadow.scale.set(1.15,1.15,1)
  groundShadow.position.y=.025
  hero.add(groundShadow)
  hero.visible=false
  scene.add(hero)
  const rim=new T.TorusGeometry(.162,.018,8,24)
  const spokes=new T.BoxGeometry(.306,.047,.03)
  const grip=new T.MeshStandardMaterial({color:0x171b24,roughness:.6})
  function occupied(type,player=false){
    const m=car(type,true)
    const pilot=actor(player,true)
    const scale=[.90,.96,.92,.94][type]
    const ceiling=[1.435,2.04,1.60,2.11][type]
    pilot.scale.setScalar(scale)
    pilot.position.set(-.35,ceiling-1.845*scale,[.18,-.20,.32,.03][type])
    pilot.userData.pose({dt:0,time:0,forward:0,side:0,pitch:0,})
    const wheel=new T.Mesh(rim,grip)
    wheel.add(new T.Mesh(spokes,grip))
    wheel.position.set(0,1.22,-.47)
    wheel.rotation.x=-.33
    pilot.add(wheel)
    m.userData.pilot=pilot
    m.add(pilot)
    return m
  }
  let track,vehicle,prevX,prevZ,shock=0,roll=0
  function clear(){
    hero.visible=false
    vehicle?.removeFromParent();vehicle=null
    prevX=prevZ=undefined
    for(const m of objects.values())m.removeFromParent()
    objects.clear()
    track?.dispose();track=null
    $('markers').replaceChildren()
    shock=roll=steer=0
  }
  const slope=(x,z,yaw)=>Math.atan((height(x-Math.sin(yaw),z)-height(x+Math.sin(yaw),z))/2)
  function place(m,e,dt){
    const {x,z,yaw}=e
    m.position.set(x,height(x,z),z)
    m.rotation.set(slope(x,z,yaw),yaw,-slope(x,z,yaw-Math.PI/2),'YXZ')
    for(const w of m.userData.wheels)w.rotation.x-=Math.hypot(e.vx||0,e.vz||0)*dt*2.5
  }
  function frame(g,yaw,pitch,dt,turn,chase=false,day=0){
    const {x,z,time,boosting}=g
    if(!world)world=makeWorld(scene)
    renderer.shadowMap.enabled=quality!=='low'
    world.update(x,z,day+time*(g.mode==='free'?1:.12),null,quality,g.mapSeed)
    if(g.mode!=='free'){
      track??=makeTrack(scene,course)
      track.update(g)
    }
    const angle=pitch+slope(x,z,yaw)
    camera.rotation.set(angle,yaw,0,'YXZ')
    const speed=Math.abs(g.speed)
    const shake=shock*.068*Math.sin(time*96)
    if(vehicle)vehicle.visible=false
    if(g.car){
      hero.visible=false
      if(chase){
        if(!vehicle||vehicle.userData.type!==g.car.type){
          vehicle?.removeFromParent()
          vehicle=occupied(g.car.type,true);vehicle.userData.type=g.car.type
          const shade=shadow.clone();shade.position.y=.03;vehicle.add(shade)
          scene.add(vehicle)
        }
        vehicle.visible=true
        place(vehicle,g.car,dt)
        const back=6.1+speed*.012
        const a=T.MathUtils.clamp(pitch,-.89,.33)
        const cx=x+Math.sin(yaw)*back*Math.cos(a),cz=z+Math.cos(yaw)*back*Math.cos(a)
        camera.position.set(cx,Math.max(height(cx,cz)+.85,height(x,z)+2.95+shake-back*Math.sin(a+slope(x,z,yaw))),cz)
        camera.lookAt(x-Math.sin(yaw)*3.7,height(x,z)+1.18+slope(x,z,yaw)*3.7,z-Math.cos(yaw)*3.7)
      }else{
        camera.position.set(x,height(x,z)+[1.29,1.72,1.25,1.83][g.car.type]+shake,z)
        roll+=((-.022*turn*Math.min(1,speed/18))-roll)*Math.min(1,dt*5)
        camera.rotation.z=roll
      }
    }else{
      const cam=g.camera(yaw,angle)
      camera.position.set(cam.x,cam.y,cam.z)
      camera.rotation.x=cam.pitch
      const dx=prevX==null?0:x-prevX,dz=prevZ==null?0:z-prevZ
      const rate=speed/(Math.hypot(dx,dz)||1)
      hero.visible=cam.arm>.12
      const facing=g.yaw
      hero.position.set(x,height(x,z),z);hero.rotation.y=facing
      hero.userData.pose({dt,time,forward:-(dx*Math.sin(facing)+dz*Math.cos(facing))*rate,
        side:(dx*Math.cos(facing)-dz*Math.sin(facing))*rate,pitch:angle*Math.max(0,Math.cos(yaw-facing))})
    }
    prevX=x;prevZ=z
    const fov=g.car?(chase?60:70)+Math.min(7,speed*.145)+(boosting?6:0):70
    camera.fov+=(fov-camera.fov)*(dt?Math.min(1,dt*6):1)
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const visible=new Set()
    for(const e of g.entities){
      const dist=Math.hypot(e.x-x,e.z-z)
      if(dist>225)continue
      visible.add(e.id)
      let m=objects.get(e.id)
      if(!m){
        m=e.kind==='rival'?occupied(e.type):car(e.type)
        const shade=shadow.clone();shade.position.y=.03;m.add(shade)
        objects.set(e.id,m);scene.add(m)
      }
      place(m,e,dt)
      setCutaway(m,(!g.car||chase)&&dist<10&&obstructs(e,g,camera.position))
      if(m.userData.pilot){
        m.userData.pilot.visible=dist<95
        m.userData.pilot.userData.pose({time})
      }
    }
    for(const [id,m] of objects)if(!visible.has(id)){m.removeFromParent();objects.delete(id)}
    $('damage').style.opacity=shock*.54
    shock=Math.max(0,shock-dt*3)
    renderer.clear();renderer.render(scene,camera)
    if(g.car&&!chase){
      if(viewKey!==g.car.type){
        viewItem?.removeFromParent()
        viewKey=g.car.type;viewItem=cockpit(viewKey)
        foreground.add(viewItem)
      }
      eye.rotation.set(pitch,yaw-g.yaw,0,'YXZ')
      steer+=(turn-steer)*Math.min(1,dt*8)
      if(viewItem.userData.wheel)viewItem.userData.wheel.rotation.z=-steer*.55
      viewItem.userData.setSpeed?.(Math.round(speed*3.6))
      renderer.clearDepth();renderer.render(foreground,eye)
    }
  }
  return {menu,resize,show,frame,event:e=>{if(e.kind==='crash')shock=1},clear,rotate:dx=>angle+=dx*.009}
}

