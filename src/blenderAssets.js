import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import data from 'blender:models'
import {registerProp} from './world.js'

const templates={}
const cars=['Coupe','Pickup','Roadster','Armored']
// Collapse static submeshes into one draw per material. Retain the moving
// parts and their local pivots separately, with model-space transforms baked in.
function optimize(scene){
  scene.updateMatrixWorld(true)
  const result=new T.Group()
  const buckets=new Map()
  const pivots=new Map()
  scene.traverse(node=>{
    if(!node.isMesh)return
    let joint=node
    while(joint&&!/^(Wheel(_[LR]_[FB])?|Torso|Helmet|(Leg|Shin|Foot|Arm|Forearm)_[LR])$/.test(joint.name))joint=joint.parent
    let target=result
    if(joint){
      if(!pivots.has(joint)){
        const group=new T.Group()
        group.name=joint.name
        group.position.setFromMatrixPosition(joint.matrixWorld)
        pivots.set(joint,group)
        result.add(group)
      }
      target=pivots.get(joint)
    }
    const mat=node.material
    const key=target.uuid+mat.uuid
    if(!buckets.has(key))buckets.set(key,{target,mat,batch:[]})
    const geo=node.geometry.clone().applyMatrix4(node.matrixWorld)
    geo.translate(-target.position.x,-target.position.y,-target.position.z)
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
    buckets.get(key).batch.push(geo)
  })
  for(const {target,mat,batch} of buckets.values()){
    const geometry=batch.length===1?batch[0]:mergeGeometries(batch)
    if(!geometry)throw Error('Invalid geometry: '+mat.name)
    const mesh=new T.Mesh(geometry,mat)
    mesh.castShadow=true
    target.add(mesh)
  }
  return result
}
export async function loadModels(){
  const loader=new GLTFLoader()
  for(const [name,str] of Object.entries(data)){
    const bin=Uint8Array.from(atob(str),c=>c.charCodeAt(0))
    const {scene}=await loader.parseAsync(bin.buffer,'')
    templates[name]=optimize(scene)
    if(['Tower','Victorian','Station','Barrier','Sign'].includes(name))registerProp(name,templates[name])
    delete data[name]
  }
}
const windscreen=new T.MeshPhysicalMaterial({color:0x547e95,metalness:.1,roughness:.27,
  transparent:true,opacity:.135,depthWrite:false,side:T.FrontSide})
export function car(i,occupied=false){
  const model=templates[cars[i]].clone()
  if(occupied)model.traverse(m=>{
    if(m.isMesh&&m.material.name==='Smoked Glass'){
      m.material=windscreen
      m.castShadow=false
    }
  })
  model.userData.wheels=model.children.filter(n=>n.name.startsWith('Wheel_'))
  return model
}
export function driver(){return templates.Pursuer.clone()}
const LED=new T.MeshBasicMaterial({color:0xbffff8})
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const digits=segments.map(s=>mergeGeometries([...s].map(k=>{
  const [x,y,v]={a:[0,1],b:[1,.5,1],c:[1,-.5,1],d:[0,-1],e:[-1,-.5,1],f:[-1,.5,1],g:[0,0]}[k]
  return new T.BoxGeometry(v?.004:.019,v?.017:.004,.001).translate(x*.011,y*.02,0)
})))
export function cockpit(i){
  const model=templates[cars[i]+'_Dashboard'].clone()
  model.userData.wheel=model.getObjectByName('Wheel')
  const meters=[-1,0,1].map(i=>{
    const mesh=new T.Mesh(digits[0],LED)
    mesh.position.set(i*.031,-.286,-.694)
    model.add(mesh)
    return mesh
  })
  model.userData.setSpeed=speed=>{
    const text=String(speed).padStart(3,'0')
    meters.forEach((m,j)=>m.geometry=digits[text[j]])
  }
  return model
}

