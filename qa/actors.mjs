// Run the real renderer against a deterministic close-up in a disposable build.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const opts={entryPoints:['src/main.js'],write:false,bundle:true,target:'es2022',plugins:[{name:'qa',setup(ctx){
  ctx.onResolve({filter:/^blender:models$/},()=>({path:'assets',namespace:'glb'}))
  ctx.onLoad({filter:/.*/,namespace:'glb'},()=>({loader:'json',contents:JSON.stringify(Object.fromEntries(fs.readdirSync('art/models').filter(f=>f.endsWith('.glb')).map(f=>[f.slice(0,-4),fs.readFileSync('art/models/'+f).toString('base64')])))}))
  ctx.onLoad({filter:/src[\\/]main\.js$/},()=>({contents:fs.readFileSync('src/main.js','utf8').replace('init()\n','init()\n')+`
window.demo=(type,side)=>{
  g?.dispose();gfx.clear()
  g=createSim(50)
  home.hidden=overlay.hidden=true;hud.hidden=false;page='qa'
  const e=g.entities.find(o=>o.kind==='enemy')
  g.entities=[e]
  Object.assign(e,{x:2,z:-4.9,yaw:side?1.74:Math.PI+.2,type})
  yaw=0;pitch=0
  draw(.02)
}
window.walk=(seconds,shoot=false)=>{
  if(g.car)g.step({f:true})
  for(let j=0;j<seconds*60;j++){
    g.step({w:true,yaw:0,pitch:0,fire:shoot});events();draw(1/60)
  }
}
`}))
}}]}
const program=(await build(opts)).outputFiles[0].text
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.log(e.message)})
 await p.route('**/game.js',r=>r.fulfill({contentType:'text/javascript',body:program}))
 await p.goto(pathToFileURL('index.html').href)
 await p.waitForSelector('#home:visible')
 for(const [name,i,side] of [['coupe',0,false],['pickup',1,true],['armored',3,false],['roadster',2,true]]){
   await p.evaluate(([i,s])=>window.demo(i,s),[i,side])
   await p.screenshot({path:'qa/'+name+'-driver.jpg',quality:92,clip:{x:250,y:180,width:780,height:360}})
 }
 await p.evaluate(()=>{demo(0,true);walk(.21,true)})
 await p.screenshot({path:'qa/move.jpg',quality:90})
 assert.equal(errors.length,0)
}finally{await b.close()}
