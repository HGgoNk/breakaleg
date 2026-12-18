import {spawnSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Vector3} from 'three'
const exe=process.env.BLENDER_PATH||'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
if(!process.argv.includes('--check')){
  if(!existsSync(exe))throw Error('Set BLENDER_PATH to the Blender 5.3 executable')
  for(const script of ['vehicles','dash','arms','rider','city']){
    const p=spawnSync(exe,['-b','-t','3','--factory-startup','--python-exit-code','1','--python','scripts/'+script+'.py'],{stdio:'inherit'})
    if(p.status!==0)throw p.error||Error(script+' failed')
  }
}
const cars=['Coupe','Roadster','Pickup','Armored']
const props=['Tower','Victorian','Station','Barrier','Sign']
const names=[...cars,...cars.map(c=>c+'_Dashboard'),'Pursuer','Vector','Scatter','Launcher','Rail','Ammo0','Ammo1','Ammo2','Ammo3',...props]
const loader=new GLTFLoader()
for(const name of names){
  const file=readFileSync('art/models/'+name+'.glb')
  const {scene,parser}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
  if(!parser.json.asset.generator.includes('Blender'))throw Error('Expected Blender file '+name)
  const required=cars.includes(name)?['Wheel_L_F','Wheel_R_F','Wheel_L_B','Wheel_R_B']:name.endsWith('Dashboard')?['Wheel']:name==='Pursuer'?['Leg_L','Leg_R']:[]
  for(const n of required)if(!scene.getObjectByName(n))throw Error(name+' missing '+n)
  const size=new Box3().setFromObject(scene,true).getSize(new Vector3()).toArray()
  if(size.some(v=>!Number.isFinite(v)||v<=0||v>(props.includes(name)?40:6)))throw Error('Invalid bounds '+name)
  let tris=0
  scene.traverse(m=>{if(m.isMesh)tris+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3})
  console.log(name, size.map(v=>v.toFixed(2)).join(' x '),'m',tris,'triangles')
}
