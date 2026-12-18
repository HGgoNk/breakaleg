import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import R from '@dimforge/rapier3d-compat'
import {createSim} from '../src/sim.js'
await R.init()
const g=createSim()
while(!g.station&&g.time<20)g.step({w:true,fire:g.time<1})
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',console.error)
await p.goto(pathToFileURL('BreakALeg.html').href)
for(const [name,x,z,yaw,time] of [['station',1,g.station.z+21,-.68,12],['downtown',160,0,-.45,340]]){
 Object.assign(g,{x,z,yaw,time,speed:0})
 Object.assign(g.car,{x,z,yaw,vx:0,vz:0})
 await p.evaluate(data=>localStorage.setItem('breakaleg.run',JSON.stringify(data)),g.save())
 await p.reload()
 await p.locator('button[data-do="continue"]').click()
 await p.waitForSelector('#score:not(:empty)')
 await p.waitForTimeout(500)
 await p.screenshot({path:'qa/'+name+'.jpg',quality:90})
}
}finally{g.dispose();await browser.close()}
