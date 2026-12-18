import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {createSim,validSave} from '../src/sim.js'

await R.init()
const fresh = (total=0)=>{
  const g=createSim(total)
  const s=g.save()
  assert(validSave(s))
  assert(!validSave({...s,hp:-1}))
  assert(!validSave({...s,ammo:[]}))
  return g
}
function test(name,fn,total=0){
  const g=fresh(total)
  try{fn(g); console.log('PASS',name)}
  finally{g.dispose()}
}
function tick(g,n,k={}){
  for(let i=0;i<n;i++)g.step(k)
}
for(const total of [19,49])test('combat + unlock '+(total+1),g=>{
  tick(g,60,{fire:true,w:true})
  assert.equal(g.kills,1)
  assert.equal(g.totalKills,total+1)
  assert.equal(g.newUnlocks.length,2)
  assert.equal(g.credits,100)
  assert(validSave(g.save()))
},total)

test('exit + re-enter',g=>{
  const id=g.car.id, w=g.slots[0].id
  g.step({f:true})
  assert.equal(g.car,null)
  assert.equal(g.hand.id,w)
  assert(validSave(g.save()))
  g.step({e:true})
  assert.equal(g.car.id,id)
  assert.equal(g.slots[0].id,w)
  assert(validSave(g.save()))
})
test('pickup + partial ammo',g=>{
  const box=g.entities.find(o=>o.kind==='ammo')
  Object.assign(box,{type:0,x:g.x,z:g.z,count:10})
  g.ammo[0]=297
  g.step({e:true})
  assert.equal(box.count,7)
  assert.equal(g.ammo[0],300)
  g.step({e:true})
  assert.equal(box.count,7)
})
test('road travel + station + shopping + restore',g=>{
  while(!g.station&&g.time<20)g.step({w:true,fire:g.time<1})
  assert.equal(g.station.no,1)
  assert(g.explored>=500&&g.explored<501)
  g.car.x=14;g.car.z=g.station.z;g.car.vx=g.car.vz=0
  g.step({e:true})
  assert.equal(g.mode,'shop')
  const time=g.time
  tick(g,60,{w:true})
  assert.equal(g.time,time)
  g.credits=2000
  g.buy(0);g.buy(0);g.buy(0);g.buy(0)
  assert.equal(g.medkits,3)
  g.buy(9);g.buy(9)
  assert.equal(g.credits,1550)
  g.buy(11)
  assert.equal(g.credits,1400)
  const s=g.save()
  assert(validSave(s))
  const next=createSim(g.totalKills,s)
  assert.equal(next.mode,'shop')
  assert(next.offers()[9].sold)
  next.leave()
  assert(next.station.closed)
  assert.equal(next.mode,'play')
  next.step({e:true})
  assert.equal(next.mode,'play')
  next.dispose()
})
test('high speed exit + death',g=>{
  tick(g,180,{w:true})
  g.hp=10;g.medkits=2
  g.step({f:true,h:true})
  assert.equal(g.mode,'dead')
  assert.equal(g.hp,0)
  assert.equal(g.medkits,2)
})
test('stationary defeat',g=>{
  tick(g,6000)
  assert.equal(g.mode,'dead')
  assert.equal(g.hp,0)
})
test('impact + forced escape',g=>{
  const c=g.entities.find(o=>o.kind==='car')
  c.x=2;c.z=-15
  g.car.hp=20
  tick(g,100,{w:true})
  assert.equal(g.car,null)
  assert.equal(g.hp,80)
  assert.equal(c.hp,c.maxHp-20)
  assert(validSave(g.save()))
})
test('occupied vehicle theft',g=>{
  g.step({f:true})
  const enemy=g.entities.find(o=>o.kind==='enemy')
  Object.assign(enemy,{x:g.x-1.6,z:g.z,vx:0,vz:0,leadUntil:0})
  g.step({e:true,yaw:Math.PI/2})
  assert.equal(g.car?.id,enemy.id)
  assert(g.entities.some(o=>o.kind==='driver'))
  assert.equal(g.kills,0)
  assert(validSave(g.save()))
})
test('road overlap and reverse',g=>{
  tick(g,60,{w:true})
  const initial=g.explored
  tick(g,65,{s:true})
  const before=g.explored
  tick(g,5,{s:true})
  assert(before>initial)
  assert.equal(before,g.explored)
})


