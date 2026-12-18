import {chromium} from 'playwright'
import {build} from 'esbuild'
import fs from 'node:fs'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1540,height:1220}})
p.on('pageerror',console.error)
p.on('console',m=>console.log(m.text().slice(0,140)))
const program=await build({stdin:{contents:`
import * as T from "three"
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js"
import {RoomEnvironment} from "three/addons/environments/RoomEnvironment.js"
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
document.body.style.margin=0
document.body.append(r.domElement)
r.setSize(1540,1220)
r.setClearColor(0xe3e2e1)
const env=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.025).texture
const light=new T.DirectionalLight(0xffede1,1.85)
light.position.set(-3,4,-3)
const s=new T.Scene()
s.environment=env;s.environmentIntensity=.42
s.add(light,new T.HemisphereLight(0xebf6ff,0xa49891,1.1))
r.setScissorTest(true)
window.view=async (data,row)=>{
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(atob(data),c=>c.charCodeAt()).buffer,'')
 s.add(scene)
 let x=0
 for(const [w,angle,elev] of [[305,Math.PI,0],[495,Math.PI/2,0],[305,0,0],[435,2.26,.28]]){
 const scale=elev?80:95
 const width=w/scale,h=152.5/scale
 const a=new T.OrthographicCamera(-width/2,width/2,h,-h,.01,100)
 a.position.set(0,1.16,12);a.lookAt(0,1.16,0)
 scene.rotation.set(elev,angle,0,'XYZ')
 r.setScissor(x,915-305*row,w,305);r.setViewport(x,915-305*row,w,305)
 r.render(s,a);x+=w
 }
 s.remove(scene)
}
`,resolveDir:process.cwd()},bundle:true,write:false})
await p.addScriptTag({content:program.outputFiles[0].text})
let j=0
for(const name of ['Coupe','Pickup','Roadster','Armored']){
 await p.evaluate(([d,i])=>window.view(d,i),[fs.readFileSync('art/models/'+name+'.glb').toString('base64'),j++])
}
await p.screenshot({path:'qa/Fleet.png'})
}finally{await b.close()}
