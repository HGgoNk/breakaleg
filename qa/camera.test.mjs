import R from '@dimforge/rapier3d-compat'
import {createSim} from '../src/sim.js'
import assert from 'node:assert/strict'
await R.init()
const g=createSim()
try{
  const vehicle=g.car.id
  g.step({f:true})
  g.step()
  const shoulder=g.camera(0,0)
  assert(shoulder.z>g.z+3&&shoulder.x>g.x)
  const facing=g.yaw
  for(let i=0;i<=144;i++){
    const yaw=i*Math.PI/36
    g.step({yaw})
    const camera=g.camera(yaw,0)
    assert.equal(g.yaw,facing)
    assert.equal(camera.arm,1)
    assert(Math.abs(Math.hypot(camera.x-g.x,camera.z-g.z)-Math.hypot(.68,3.32))<1e-5)
  }
  g.step({aim:true,yaw:Math.PI})
  assert.equal(g.yaw,Math.PI)
  g.step({aim:true,yaw:0})
  const enemy=g.entities.find(e=>e.kind==='enemy')
  Object.assign(enemy,{x:shoulder.x,z:-9,yaw:Math.PI,leadUntil:0})
  const hp=enemy.hp
  g.step({fire:true})
  assert.equal(enemy.hp,hp-12)
  const shot=g.events.find(e=>e.kind==='shot')
  assert(Math.abs(shot.tx-shoulder.x)<.03)
  g.step({e:true})
  assert.equal(g.car?.id,vehicle)
  console.log('PASS foot camera, nearby car, reticle alignment and re-entry')
}finally{g.dispose()}
