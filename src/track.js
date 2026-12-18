import * as T from 'three'
import {height} from './world.js'

const cyan=0x25ffef, ice=0xc9fff9, vermilion=0xff5320, yellow=0xffce34
const white=0xfffcf1, ink=0x0e1928, steel=0x314358, red=0xe73522
const right=(p,d,f=0,h=0)=>{
  const x=p.x+d*Math.cos(p.yaw)-f*Math.sin(p.yaw)
  const z=p.z-d*Math.sin(p.yaw)-f*Math.cos(p.yaw)
  return new T.Vector3(x,height(x,z)+h,z)
}

// The graphics atlas is shared across all gates, feather flags and warning signs.
function graphics(){
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=1024
  const c=canvas.getContext('2d')
  const fill=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  const dark='#0c1626', orange='#ff5725', aqua='#21fae8',cream='#fffdf1'
  const tile=(x,y,nx,ny,s)=>{
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)fill(x+i*s,y+j*s,s,s,(i+j)%2?cream:dark)
  }
  function type(word,x,y,color,size,max){
    c.save();c.translate(x,y);c.transform(1,0,-.18,1,0,0)
    c.font='900 '+size+'px Anton, Impact, sans-serif';c.textBaseline='middle';c.textAlign='center'
    c.fillStyle=color;c.fillText(word,0,0,max);c.restore()
  }
  for(let row=0;row<4;row++){
    const y=row*256
    fill(0,y,2048,256,dark)
    if(row===0||row===1){
      const accent=row===0?orange:aqua
      tile(0,y,7,4,64);tile(1600,y,7,4,64)
      type(row?'START':'FINISH',1024,y+130,cream,210,812)
      for(let k=0;k<2;k++)for(const x of [485,1450]){
        c.save();c.translate(x+k*60,y+16);c.transform(1,0,-.18,1,0,0)
        fill(20,0,38,224,accent);c.restore()
      }
    }else if(row===2){
      type('BREAK',708,y+133,cream,215,665)
      type('A LEG',1346,y+133,orange,215,531)
      for(let k=0;k<3;k++)for(const x of [89,1680]){
        c.save();c.translate(x+86*k,y+17);c.transform(1,0,-.18,1,0,0)
        fill(20,0,59,222,k===2?aqua:orange);c.restore()
      }
    }else{
      fill(0,y,1024,256,orange);fill(1024,y,1024,256,aqua)
      type('BREAK A LEG',512,y+133,dark,180,876)
      type('BREAK A LEG',1536,y+133,dark,180,876)
    }
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

export function makeTrack(scene,course){
  const root=new T.Group();root.name='Break a Leg • street circuit';scene.add(root)
  const atlas=graphics()
  const cube=new T.BoxGeometry(1,1,1)
  const solid=new T.MeshLambertMaterial()
  const neon=new T.MeshBasicMaterial()
  const signage=new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide})
  const paint=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true})
  const batches=new Map()
  const out={road:{p:[],c:[],ix:[]},sign:{p:[],uv:[],ix:[]}}
  const q=new T.Quaternion(),v=new T.Vector3(),zAxis=new T.Vector3(0,0,1)
  function block(pos,size,rotation,color,material=solid){
    if(!batches.has(material))batches.set(material,[])
    batches.get(material).push([new T.Matrix4().compose(pos,rotation,new T.Vector3(...size)),new T.Color(color)])
  }
  function box(p,d,f,h,w,l,t,color,mat){
    q.setFromAxisAngle(v.set(0,1,0),p.yaw)
    block(right(p,d,f,h),[w,l,t],q,color,mat)
  }
  function link(a,b,w,h,color,mat){
    v.subVectors(b,a)
    const length=v.length()
    q.setFromUnitVectors(zAxis,v.normalize())
    block(a.clone().lerp(b,.5),[w,h,length],q,color,mat)
  }
  function quad(points,color,uv){
    const target=uv?out.sign:out.road,n=target.p.length/3
    target.ix.push(n,n+1,n+2,n,n+2,n+3)
    const tint=new T.Color(color)
    for(const p of points){target.p.push(p.x,p.y,p.z);if(!uv)target.c.push(...tint.toArray())}
    if(uv)for(const [x,y] of uv)target.uv.push(x,1-y)
  }
  function decal(p,d,f,w,t,color,h=.057){
    quad([[1,-1],[1,1],[-1,1],[-1,-1]].map(([i,j])=>right(p,d+w*.5*i,f+t*.5*j,h)),color)
  }
  function banner(p,y,width,ht,row){
    const top=.25*row+.003,bottom=top+.244
    quad([[-1,1],[1,1],[1,-1],[-1,-1]].map(([s,t])=>right(p,width*s/2,-.43,y+ht*t/2)),white,[[0,top],[1,top],[1,bottom],[0,bottom]])
  }
  function flag(p,s,orange){
    const edge=orange?vermilion:cyan
    const uv0=orange?.002:.502
    const pole=9.68*s
    box(p,pole,0,3.5,.085,7,.085,steel)
    box(p,pole,0,.5,.28,1,.28,ink)
    box(p,pole,0,6.96,.14,.18,.14,edge,neon)
    // Tapered vertical pennants face the approaching cars and twist away at their tips.
    const pos=(w,h)=>right(p,pole-w*s,.32*w+.055*Math.sin(h*2),h)
    const rows=6
    for(let k=0;k<rows;k++){
      const a=k/rows,b=(k+1)/rows,x0=uv0+.495*a,x1=uv0+.495*b
      const left=t=>pos(.035,1.45+5.44*t)
      const wide=t=>pos(1.12+.18*Math.sin(t*3),1.93+4.92*t)
      quad([left(a),wide(a),wide(b),left(b)],white,s===1?[[x0,.997],[x0,.753],[x1,.753],[x1,.997]]:[[x0,.753],[x0,.997],[x1,.997],[x1,.753]])
    }
  }
  function arrow(p,lane,w,shade){
    for(const s of [-1,1]){
      const backing=[[0,1.77],[s*w*1.12,-.74],[s*w*1.12,-1.97],[0,.42]]
      quad(backing.map(([x,z])=>right(p,lane+x,z,.068)),ink)
      const a=[[0,1.54],[s*w,-.76],[s*w,-1.59],[0,.61]]
      quad(a.map(([x,z])=>right(p,lane+x,z,.088)),shade)
    }
  }

  // Fixed world-space decorations are batched once. Sections follow the sampled
  // ground elevation, including both transitions on the graded cross streets.
  const count=Math.ceil(course.length/2.35)
  const step=course.length/count
  const toCorner=s=>Math.min(...course.corners.map(c=>(c.start-s+course.length)%course.length))
  for(let i=0;i<count;i++){
    const s=step*i,p=course.at(s),b=course.at(s+step)
    for(const side of [-1,1]){
      const inside=(p.turn||b.turn)===side
      // Pull the apex kerb onto the asphalt at the inner corner of each city block.
      const radius=(d)=>{
        for(const turn of course.corners)if(turn.turn===side&&d>=turn.start&&d<=turn.end){
          const t=(d-turn.start)/(turn.end-turn.start)
          return 9.78-5.78*Math.pow(Math.sin(t*Math.PI),2)
        }
        return 9.78
      }
      const r=radius(s)*side,R=radius(s+step)*side
      const stripe=i%2===0?white:red
      quad([right(p,r,0,.054),right(p,r-.68*side,0,.054),right(b,R-.68*side,0,.054),right(b,R,0,.054)],stripe)
      if(inside||p.turn||toCorner(s)<55||s<63||s>course.length-28){
        quad([right(p,r-.72*side,0,.056),right(p,r-.85*side,0,.056),right(b,R-.85*side,0,.056),right(b,R-.72*side,0,.056)],ink)
      }
    }
  }
  for(let s=7;s<course.length-4;){
    const p=course.at(s),dist=toCorner(s)
    const tint=p.turn?yellow:dist<23?vermilion:dist<52?yellow:cyan
    arrow(p,0,p.turn?.86:1.03,tint)
    s+=p.turn||dist<28?5.8:dist<58?8:14
  }
  for(let s=95;s<course.length;s+=39){
    const p=course.at(s)
    if(p.turn||toCorner(s)<25||Math.abs(s-53)<7||course.gates.some(g=>Math.abs(g.s-s)<13))continue
    for(const side of [-1,1])flag(p,side,side===1)
  }
  for(const s of [10,25,40,64,-12,-25]){
    for(const side of [-1,1])flag(course.at(s),side,side===1)
  }

  const origin=course.at(0)
  for(const [s,lane] of [[1,2],[5,-3],[13,3],[18,-.5]]){
    decal(origin,lane,s+2.6,3.5,.21,white,.086)
    for(const side of [-1,1])decal(origin,lane+1.68*side,s+1.98,.14,1.15,white,.086)
  }
  for(let j=0;j<3;j++)for(let i=0;i<32;i++){
    decal(origin,(i-15.5)*.58,(j-1)*.58,.581,.581,(i+j)%2?ink:white,.078)
  }
  for(const s of [-1,1])decal(origin,0,s*.94,18.58,.12,vermilion,.079)

  // Rigid corner fences sit on the far edge of the junction. Their luminous
  // chevrons face the arriving driver, so the turn is visible before its apex.
  for(const c of course.corners){
    const p={...course.at(c.start-1),x:c.x,z:c.z}
    for(const i of [-2,-1,0,1,2]){
      const x=i*3.72
      box(p,x,9.77,.49,3.7,.98,.77,i%2?white:red)
      box(p,x,9.77,2.23,3.69,2.6,.38,ink)
      box(p,x,9.53,3.46,3.68,.105,.1,yellow,neon)
      box(p,x,9.53,1.08,3.68,.085,.1,vermilion,neon)
      for(const dx of [-.85,.85]){
        const t=c.turn
        for(const side of [-1,1]){
          quad([[-.74,.99],[.08,.99],[.8,0],[-.04,0]].map(([a,b])=>
            right(p,x+dx+t*a,9.54,2.27+side*b)),yellow)
        }
      }
    }
    for(const gap of [55,32,11]){
      const at=course.at(c.start-gap),k=-c.turn
      box(at,k*9.63,0,1.9,.14,3.8,.14,steel)
      box(at,k*9.26,0,3.44,1.8,2.34,.15,ink)
      for(const side of [-1,1]){
        quad([[-.76,.97],[.03,.97],[.72,0],[-.03,0]].map(([a,b])=>
          right(at,k*9.26+c.turn*a,-.097,3.44+side*b)),gap===11?vermilion:yellow)
      }
    }
  }
  const lights=[]
  const launch=new T.MeshBasicMaterial({color:vermilion})
  function portal(p,title){
    const race=title!==undefined
    const bulb=race?neon:new T.MeshBasicMaterial({color:cyan})
    if(!race)lights.push(bulb)
    const edge=race?vermilion:white
    for(const s of [-1,1]){
      const a=s*9.63
      box(p,a,0,.65,1.05,1.3,1.4,ink)
      box(p,a,0,3.5,.7,6.9,.73,steel)
      box(p,a,0,1.24,1.07,.19,1.43,edge,bulb)
      box(p,a,-.392,3.1,.41,5.82,.075,ink)
      box(p,a,-.45,3.15,.19,5.93,.06,edge,bulb)
      box(p,s*9.25,0,3.17,.11,5.88,.38,edge,bulb)
      box(p,a,0,6.84,.92,.35,.92,edge,bulb)
      for(let i=0;i<4;i++)box(p,a,-.715,.22+i*.216,.56,.095,.05,white,neon)
      const strut=(d,col,w,mat)=>link(right(p,9.36*s,-.04,4+d),right(p,6.97*s,-.04,6.12+d),w,.42,col,mat)
      strut(0,steel,.6)
      // Bevelled, inset support stripes on the two inner corners.
      quad([[9.32,3.70],[9.32,4.02],[7.05,6.03],[6.71,6.03]].map(([x,y])=>right(p,x*s,-.45,y)),race?vermilion:cyan)
    }
    box(p,0,0,6.39,19.6,.77,.75,ink)
    box(p,0,-.401,6.37,18.97,.18,.05,edge,bulb)
    box(p,0,0,6,14.3,.1,.86,edge,bulb)
    if(race){
      box(p,0,0,7.29,17.4,2.39,.83,ink)
      banner(p,7.29,17.09,2.16,title)
      box(p,0,0,8.5,17.55,.12,.87,cyan,neon)
      box(p,0,0,5.82,4.64,.64,.59,ink)
      for(let i=-2;i<=2;i++)box(p,i*.86,-.311,5.79,.63,.36,.096,white,launch)
    }else{
      for(const x of [-6,6])for(let j=0;j<4;j++)box(p,x+.45*j-.66,-.457,6.38,.18,.39,.035,ice,neon)
      for(let j=0;j<9;j++)decal(p,j*2-8,0,1.55,.34,cyan,.08)
    }
  }
  portal(origin,0)
  portal(course.at(53),2)
  course.gates.slice(0,-1).forEach(p=>portal(p))
  for(const [mat,list] of batches){
    const mesh=new T.InstancedMesh(cube,mat,list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)})
    root.add(mesh)
  }
  for(const {p,c,uv,ix} of Object.values(out)){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    if(uv)geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(c)geometry.setAttribute('color',new T.Float32BufferAttribute(c,3))
    geometry.setIndex(ix)
    root.add(new T.Mesh(geometry,uv?signage:paint))
  }
  function update(g){
    launch.color.set(g.phase==='countdown'?vermilion:0x5aff75)
    lights.forEach((mat,i)=>{
      const current=g.nextGate===i&&g.phase!=='finished'
      mat.color.set(current?cyan:g.nextGate>i?0x496773:0x2bb3cb)
      if(current)mat.color.multiplyScalar(1.05+.27*Math.sin((g.time||0)*6))
    })
  }
  function dispose(){
    scene.remove(root)
    for(const child of root.children){
      if(child.isInstancedMesh)child.dispose()
      else child.geometry.dispose()
    }
    for(const resource of [atlas,cube,paint,signage,...batches.keys()])resource.dispose()
  }
  return {update,dispose}
}

