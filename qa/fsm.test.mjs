import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {createSim} from '../src/sim.js'
import {pursue} from '../src/enemy.js'
await R.init()
const run=(name,test)=>{
  const g=createSim()
  try{
    const [a,b]=g.entities.filter(e=>e.kind==='enemy')
    Object.assign(a,{leadUntil:0,fireAt:0})
    test(g,a,b)
    console.log('PASS',name)
  }finally{g.dispose()}
}
const shots=(g,a)=>g.events.filter(e=>e.kind==='enemyShot'&&e.shooterId===a.id)
const frames=(g,n,k)=>{for(let i=0;i<n;i++)g.step(k)}
run('stationary defense and line of sight',(g,a,b)=>{
  Object.assign(a,{z:-14,x:2,yaw:Math.PI})
  const cover=g.entities.find(e=>e.kind==='car')
  Object.assign(cover,{z:-7,x:2})
  frames(g,60)
  assert.equal(a.weaponState,'scan')
  assert.equal(shots(g,a).length,0)
  cover.x=8
  frames(g,20)
  assert.equal(a.weaponState,'aim')
  frames(g,20)
  assert.equal(shots(g,a).length,1)
  assert.equal(a.state,'hold')
  frames(g,90)
  assert(Math.hypot(a.vx,a.vz)<.1)
})
run('hijack and driver engagement',(g,a)=>{
  g.step({f:true})
  Object.assign(a,{x:g.x-1.8,z:g.z,vx:0,vz:0})
  g.step({e:true,yaw:Math.PI/2})
  const driver=g.entities.find(e=>e.kind==='driver')
  assert(driver)
  frames(g,125)
  assert(shots(g,driver).length>=1)
})
run('junction navigation',(g,a,b)=>{
  Object.assign(a,{x:80,z:-46,yaw:Math.PI})
  Object.assign(g.car,{x:0,z:-39})
  Object.assign(g,{x:0,z:-39})
  const initial=a.hp
  frames(g,600)
  assert(Math.hypot(a.x-g.x,a.z-g.z)<24)
  assert.equal(a.hp,initial)
})
run('interceptor moves into view',(g,a,b)=>{
  a.dead=true
  frames(g,780,{w:true})
  assert.equal(b.state,'intercept')
  assert(b.z<g.z)
})
run('oncoming car breaks away',(g,a)=>{
  Object.assign(g.car,{vz:-20})
  Object.assign(a,{x:-3,z:-15,yaw:Math.PI,vz:20})
  g.step({w:true})
  assert.equal(a.state,'disengage')
  frames(g,105,{w:true})
  assert.notEqual(a.state,'disengage')
})
run('stuck state exits on timer',(g,a)=>{
  for(let i=0;i<60;i++){
    g.time+=1/60
    a.vx=a.vz=0
    pursue(a,g)
  }
  assert.equal(a.state,'unstuck')
  for(let i=0;i<60;i++){g.time+=1/60;pursue(a,g)}
  assert.equal(a.state,'approach')
})
