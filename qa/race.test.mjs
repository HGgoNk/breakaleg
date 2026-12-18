import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {createRace} from '../src/race.js'
import {course} from '../src/course.js'
await R.init()
function test(name,mode,type,fn){
  const g=createRace(mode,type)
  try{fn(g);console.log('PASS',name)}
  finally{g.dispose()}
}
function tick(g,n,k={}){
  for(let i=0;i<n;i++)g.step(k)
}
test('countdown, 3 rivals, gates in sequence and two timed laps','race',0,g=>{
  assert.equal(g.entities.length,3)
  tick(g,179,{w:true})
  assert.equal(g.time,0)
  assert.equal(g.phase,'countdown')
  tick(g,1)
  assert.equal(g.phase,'play')
  tick(g,7800,{w:true})
  assert.equal(g.phase,'finished')
  assert.equal(g.lapTimes.length,2)
  assert.equal(g.events.filter(e=>e.kind==='gate').length,2*(course.gates.length-1))
  assert.equal(g.events.filter(e=>e.kind==='lap').length,2)
  assert.equal(new Set([g.rank,...g.entities.map(a=>a.rank)]).size,4)
  assert(g.entities.every(e=>e.lap===2))
  const time=g.time
  tick(g,60,{reset:true})
  assert.equal(g.time,time)
})
test('free camera, walk, return to car and swap cars','free',2,g=>{
  assert.equal(g.phase,'play')
  g.step({f:true})
  assert.equal(g.car,null)
  const facing=g.yaw
  for(const yaw of [0,2,4,6,Math.PI*2]){
    g.step({yaw})
    assert.equal(g.yaw,facing)
    const cam=g.camera(yaw,.1)
    assert(Number.isFinite(cam.x+cam.y+cam.z))
  }
  g.step({e:true})
  assert.equal(g.car.type,2)
  g.step({f:true})
  tick(g,66,{a:true,yaw:0})
  tick(g,110,{w:true,yaw:0})
  g.step({e:true})
  assert.equal(g.car.type,3)
  g.step({f:true})
  g.step({reset:true})
  assert.equal(g.car.type,3)
  assert.equal(g.events.at(-1).kind,'reset')
})
test('manual steering and impacts in free mode','free',3,g=>{
  tick(g,55,{w:true,shift:true})
  assert(g.boosting&&g.car.boost<100)
  tick(g,80,{w:true,a:true})
  assert(g.events.some(e=>e.kind==='crash'))
  assert(g.x>=-10)
})
test('time trial reverse, no lap shortcut and recovery','trial',1,g=>{
  tick(g,180)
  tick(g,150,{s:true})
  assert.equal(g.wrongWay,true)
  assert.equal(g.lap,1)
  assert.equal(g.nextGate,0)
  g.step({reset:true})
  assert.equal(g.wrongWay,false)
  assert(g.progress<2)
  assert.equal(g.entities.length,0)
  tick(g,8200,{w:true})
  assert.equal(g.phase,'finished')
  assert.equal(g.rank,1)
})
test('boost and drift through two laps','trial',2,g=>{
  tick(g,180)
  for(let i=0;i<8000&&g.phase==='play';i++){
    const turn=course.at(g.progress+6).turn
    g.step({w:true,space:!!turn,shift:!turn})
  }
  assert.equal(g.phase,'finished')
  assert(g.time<100)
})
