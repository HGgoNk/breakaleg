import * as T from 'three'

// Bay terraces. The flat landings are shared with the collision model.
const clamp = (x, a=0,b=1)=>Math.min(b,Math.max(a,x))
export function height(x,z) {
  return 12*(clamp((x-20)/48)+clamp((x-92)/56))
}
function random(seed) {
  return function() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
const C = hex=>new T.Color(hex)
const PI=Math.PI, cyan=0x46ffff, ivory=0xfce9cb, steel=0x324152, orange=0xff8228
const glass=0x315069, gold=0xffbf48

// Curled, toothed palm fronds. Unit length along local X.
function leaf(){
  const p=[],ix=[]
  for(let i=0;i<=16;i++){
    const t=i/16, h=t*(.88-1.1*t), w=(i%2?.12:.065)*Math.sin(t*PI)**.5
    p.push(t,h-w,-w,t,h,0,t,h-w,w)
    if(i){
      const a=i*3
      for(let j=a-3;j<a-1;j++) ix.push(j,j+1,j+3,j+1,j+4,j+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
const shape={
  box:new T.BoxGeometry(), glow:new T.BoxGeometry(), rock:new T.IcosahedronGeometry(.5,0),
  post:new T.CylinderGeometry(.38,.5,1,8), leaf:leaf(), road:new T.BoxGeometry()
}
const surfaces={}
export function registerProp(name,group){
  for(const m of group.children){
    const glow=m.material.name.startsWith('Lighting')
    const id=name+(glow?'Light':'')
    shape[id]=m.geometry
    surfaces[id]=glow?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true})
  }
}
const solid=new T.MeshLambertMaterial()
const lit=new T.MeshBasicMaterial()
const foliage=new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true})
const road=new T.MeshLambertMaterial()
road.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 pavement;\n'+s.vertexShader.replace('#include <project_vertex>',`
     pavement=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
     #include <project_vertex>`)
  s.fragmentShader='varying vec3 pavement;\n'+s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec2 uvP=pavement.xz;
     vec3 r=fract(floor(uvP.xyx*26.)*vec3(.1031,.1294,.1489));
     r+=dot(r,r.yzx+33.33);
     float grit=fract((r.x+r.y)*r.z);
     float trail=cos(uvP.x*1.32);
     diffuseColor.rgb*=.96+.22*(grit-.5)+.07*trail+.05*cos(uvP.x*2.68);
     `)
}
// Each tile shares primitive meshes and materials. Only instance buffers are recycled.
function kit(){
  const parts={}, dummy=new T.Object3D()
  function put(key,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const list=parts[key]??={m:[],c:[]}
    dummy.position.set(x,y,z)
    dummy.rotation.set(rx,ry,rz,'YXZ')
    dummy.scale.set(w,h,d)
    dummy.updateMatrix()
    list.m.push(...dummy.matrix.elements)
    const c=C(color)
    list.c.push(c.r,c.g,c.b)
  }
  const box=(...v)=>put('box',...v), glow=(...v)=>put('glow',...v)
  function beam(c,x,y,z,X,Y,Z,w,light=false){
    const a=X-x,b=Y-y,d=Z-z
    ;(light?glow:box)(c,(X+x)/2,(Y+y)/2,(Z+z)/2,w,w,Math.hypot(a,b,d),-Math.atan2(b,Math.hypot(a,d)),Math.atan2(a,d))
  }
  function finish(){
    const group=new T.Group()
    for(const [k,{m,c}] of Object.entries(parts)){
      const mesh=new T.InstancedMesh(shape[k],surfaces[k]||({road,glow:lit,leaf:foliage})[k]||solid,c.length/3)
      mesh.instanceMatrix.array.set(m)
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(c),3)
      mesh.castShadow=k!=='glow'&&k!=='road'
      mesh.receiveShadow=k!=='glow'
      group.add(mesh)
    }
    return group
  }
  function prop(name,x,y,z,angle=0,w=1,h=1,d=1,tint=0xffffff,closed=false){
    put(name,tint,x,y,z,w,h,d,0,angle)
    put(name+'Light',closed?0x171c21:0xffffff,x,y,z,w,h,d,0,angle)
  }
  return {put,box,glow,beam,finish,prop}
}
function suspension(z){
  const {box,glow,beam,finish}=kit(), red=0xd13924
  const a=-210,b=-46
  for(const x of [a,b]){
    box(0xb5afb0,x,-4,z,14,9,28)
    for(const d of [-9,9]){
      box(red,x,33,z+d,4.6,69,3.8)
      for(const u of [-1,1]) box(0xe06142,x+u*2,33,z+d,1,70,4.3)
      glow(0xff5a2b,x,68.5,z+d,.9,.9,.9)
    }
    for(const y of [5,15,24,34,44,54,64]) box(red,x,y,z,4,2.7,18)
    for(const y of [5,15]){
      for(const u of [-1,1])beam(red,x,y,z+9*u,x,y+10,z-9*u,1.4)
    }
  }
  box(steel,-145,21,z,400,2.2,17)
  box(0xb6b0aa,34,11,z,6,22,17)
  for(const d of [-8,8]){
    box(red,-145,19,z+d,400,1.8,1)
    glow(gold,-145,22.15,z+d,400,.22,.2)
    for(let x=-260;x<35;x+=8) {
      beam(red,x,18,z+d,x+4,21,z+d,.35)
      beam(red,x+4,21,z+d,x+8,18,z+d,.35)
    }
    for(const [lo,hi,dip] of [[a-164,a,20],[a,b,28],[b,b+164,20]]){
      const Y=i=>dip+(66-dip)*(i/16-1)**2
      for(let i=0;i<32;i++){
        const x=lo+(hi-lo)*i/32
        beam(red,x,Y(i),z+d,x+(hi-lo)/32,Y(i+1),z+d,.85)
        if(Y(i)>22) box(red,x,(22+Y(i))/2,z+d,.23,Y(i)-22,.23)
        glow(gold,x,Y(i)+.45,z+d,.35,.35,.35)
        if(x>=32&&lo===b)break
      }
    }
  }
  return finish()
}
function palm(k,x,y,z,s){
  k.put('post',0x805336,x,y+s*.5,z,s*.058,s,s*.058)
  for(let i=0;i<13;i++){
    k.put('leaf',[0x6c9134,0x457e44,0x90b442,0x477336][i%4],
      x,y+s,z,s*.45,s*.45,s*.45,0,i*2.4,(i%3-1)*.43)
  }
}
function coast(k,z,r,near){
  const {box,glow,put}=k
  box(0xffdb9f,-22,-3.8,z,25,1,100)
  box(0x877068,-11,-2.5,z,4,4.8,100)
  box(0xcebcab,-10.4,0,z,1,.29,100)
  for(let q=-50;q<50;q+=5){
    const s=3+r()*4
    put('rock',r()>.5?0x836352:0xa3836c,-14-r()*6,-2.7,z+q,s,s*.77,s)
    const shrub=r()
    if(!near) continue
    k.prop('Barrier',-10,.11,z+q+2.5,-PI/2,1,.86,1)
    put('rock',0x839033,-11.7,.05,z+q,1.7+shrub,1.5,3+shrub)
  }
  if(!near){
    box(steel,-10,.84,z,.27,.44,100)
    box(0xa6b4b8,-10,1.06,z,.28,.1,100)
  }
  for(const offset of [-30,9,36]){
    const p=z+offset+r()*5,h=7+r()*4
    if(near)palm(k,-12,-1,p,h)
  }
  for(let i=0;i<3;i++)put('rock',0x71787a,-266,-21,z-50+i*34,130,60+r()*70,170)
}
function pavement(k,x,z,near){
  const {box,glow,put}=k, y=height(x)
  if(!x)put('road',0x4b4e55,x-5,-.5,z,10,1,100)
  // Parallel lanes and sloping cross streets.
  const start=x===0?20:12
  for(const [l,r] of [[0,start],[start,68],[68,80]]){
    const slope=(height(x+r)-height(x+l))/(r-l)
    const a=Math.atan(slope), mx=x+(r+l)*.5,my=height(mx), w=(r-l)/Math.cos(a)
    put('road',0x4b4e55,mx+.5*Math.sin(a),my-.5*Math.cos(a),z,w,1,100,0,0,a)
    for(const s of [-1,1]) box(gold,mx,my+.016,z+s*49.75,w,.016,.14,0,0,a)
    if(near) for(let u=l+2;u<r-1;u+=6) for(const s of [-1,1]){
      box(ivory,x+u,height(x+u)+.02,z+s*45,2.8,.02,.12,0,0,a)
      if(s>0)glow(cyan,x+u,height(x+u)+.022,z+s*50,1.6,.014,.09,0,0,a)
    }
  }
  for(const s of [-1,1]){
    box(gold,x+s*.26,y+.017,z,.16,.02,80)
    box(ivory,x+s*9.45,y+.014,z,.13,.02,79)
    if(near) for(let t=-36;t<=36;t+=6){
      box(ivory,x+s*4.8,y+.017,z+t,.14,.025,2.8)
      if(s>0)glow(cyan,x,y+.022,z+t,.115,.022,2.2)
    }
  }
  if(near) for(const q of [-1,1]){
    for(let j=0;j<16;j++)box(0xc8c8c5,x+j*1.16-8.7,y+.016,z+q*39,.54,.02,2)
  }
}

function house(k,x,y,z,r,near,dir){
  const {box,glow,beam}=k
  const paint=[0x6ba79c,0xc47557,0xeeaf5b,0x7ea4b6,0xe3d290][Math.floor(r()*5)]
  const h=8+r()*3
  box(paint,x+dir*5,y+h/2-1,z,10,h+2,9.5)
  for(const s of [-1,1]){
    box(steel,x+dir*5,y+h+1.38,z+s*2.55,10.6,.45,6,-s*-.51)
    beam(ivory,x,y+h+2.9,z,x,y+h,z+5*s,.44)
  }
  box(ivory,x+dir*5,y+h,z,10.4,.4,10)
  if(!near)return
  box(steel,x,y+1.8,z+2.9,.26,3.7,1.8)
  for(let i=0;i<4;i++) box(0xbfb4a3,x-dir*(1.6-.4*i),y+.125*i,z+2.9,.48,.25*i+.4,2.3)
  for(const t of [2.5,h-2.1]){
    box(paint,x,y+t,z-1.6,1.6,3.6,4.6)
    box(ivory,x,y+t-1.84,z-1.6,2,.35,5)
    for(const q of [-3,-.55,2.9]){
      if(t===2.5 && q>0)continue
      const a=x-dir*(q>0?.18:.99)
      box(ivory,a,y+t,z+q,.43,2.8,1.94)
      box(glass,a-dir*.24,y+t,z+q,.18,2.38,1.6)
      if(r()>.53) glow(0xffcb79,a-dir*.35,y+t+.5,z+q,.08,.96,1.53)
      box(ivory,a-dir*.39,y+t+.06,z+q,.1,.14,1.64)
      box(ivory,a-dir*.39,y+t,z+q,.1,2.3,.1)
    }
  }
  for(const s of [-4.5,4.5]) box(ivory,x,y+h*.5,z+s,.4,h,.52)
  box(ivory,x,y+h*.51,z,.8,.3,10)
  box(steel,x-dir*.1,y+h+.99,z,.35,1.2,1)
  if(Math.abs(z%100)===18||Math.abs(z%100)===82){
    const face=z+(Math.abs(z%100)===18?Math.sign(z):-Math.sign(z))*-4.75
    box(ivory,x+5*dir,y+4.57,face,10,.3,.43)
    for(const off of [2,5,8])for(const a of [2.5,h-2.1]){
      box(ivory,x+off*dir,y+a,face,1.96,2.82,.33)
      box(glass,x+off*dir,y+a,face,1.6,2.46,.46)
      box(ivory,x+off*dir,y+a,face,1.68,.15,.53)
    }
  }
}
function tower(k,x,y,z,r,near,w,d,h){
  const {box,glow}=k
  const accent=[0xff735a,cyan,0xffbb37,0xc67afa][Math.floor(r()*4)]
  const body=[0x365775,0x538396,0x466182,0x6c8ea7][Math.floor(r()*4)]
  box(body,x,y+h/2-1,z,w,h+2,d)
  box(steel,x,y+h+1.4,z,w*.65,2.8,d*.66)
  box(0xa6b8c0,x,y+h,z,w+.6,.86,d+.6)
  box(steel,x+2,y+h+4,z,.31,8,.31)
  glow(0xff5646,x+2,y+h+8,z,.51,.54,.5)
  for(let j=4;j<h;j+=near?4:9){
    box(0x273345,x,y+j,z,w+.3,.94,d+.3)
    box(0x98a6ab,x,y+j+.44,z,w+.65,.33,d+.65)
    if(r()>.4)glow(r()>.5?0xffca74:0x77bbff,x,y+j-1.32,z+(r()-.5)*d*.68,w+.05,1.1,3)
    if(near)glow(r()>.5?0xffd89a:0x9bdfff,x+(r()-.5)*w*.6,y+j-1.32,z,w*.17,1.4,d+.12)
  }
  if(!near)return
  for(const s of [-1,1]){
    box(steel,x+w*s*.5,y+h*.5,z-d*.41,1,h,1.6)
    glow(accent,x+(w*.5+.52)*s,y+h*.5,z-d*.41,.15,h*.8,.32)
    for(const q of [-.3,0,.3]) box(steel,x+q*w,y+h*.5,z+s*d*.5,.28,h,.38)
    glow(accent,x-w*.43,y+h*.5,z+s*(d*.5+.12),.24,h*.91,.27)
    for(let q=-.4;q<.45;q+=.1)box(steel,x+w*q,y+1.5,z+s*d*.5,.17,3,.45)
    box(0xb6e1ed,x,y+1.57,z+s*d*.5,w*.93,2.77,.22)
    box(steel,x+w*s*.5,y+10,z+3,1.6,10,4)
    glow(accent,x+(w*.5+.85)*s,y+10,z+3,.3,9,3.7)
    for(let q=-2;q<=2;q++) box(steel,x+(w*.5+1.1)*s,y+10+q*1.65,z+3,.24,.49,3.9,-.43)
  }
  box(steel,x,y+3.6,z,w+3,.83,d+3)
  glow(accent,x,y+3.5,z,w+3.2,.17,d+3.2)
}
function station(k,z,closed){
  const {box,glow,beam}=k, led=closed?0x252936:cyan
  box(0x837f78,17,.013,z,14,.02,23)
  box(ivory,23,2,z,5.4,4,18)
  box(glass,20.26,1.82,z,.32,3.5,14)
  box(orange,23,3.9,z,6,.5,18.4)
  box(ivory,16,5.35,z,11,1,18)
  box(orange,16,5.21,z,11.3,.55,18.2)
  glow(led,16,4.88,z,11.4,.18,18.3)
  box(ivory,16,4.78,z,11.2,.09,18)
  for(const off of [-6,-4,-2,0,2,4,6]){
    box(steel,20.07,1.7,z+off,.26,3.4,.14)
    glow(led,16,4.71,z+off,7.6,.09,.17)
  }
  for(const s of [-1,1]){
    const a=z+6*s
    box(steel,19,2.5,a,.55,5,.65)
    beam(steel,19,2.7,a,15,5,a,.51)
    box(ivory,18.7,1.03,a,1.4,2.1,1.4)
    box(orange,18.7,.24,a,1.5,.48,1.5)
    glow(led,17.95,1.54,a,.1,.54,.86)
  }
}
function tile(i,j,near,st,seed){
  const k=kit(),{box,glow,put,beam}=k
  const x=i*80,z=j*100+50,r=random(51829+j*3679+i*81311+seed)
  if(i===0)coast(k,z,r,near)
  pavement(k,x,z,near)
  for(const dir of [1,-1]){
    const a=x+(dir>0?0:80), y=height(a),side=a+12*dir
    const stop=dir===1&&st
    const housing=i===0 || (i===1 && dir>0 && j%2===0)
    for(const u of [-1,1]){
      const l=stop?28:40
      box(0xb8b4aa,a+11*dir,y,z+u*(40-l*.5),2,.28,l)
      box(0xebdbbd,a+10*dir,y+.1,z+u*(40-l*.5),.21,.16,l)
      if(near){
        const x0=a+10.6*dir,z0=z+u*31
        put('post',steel,x0,y+3.25,z0,.24,6.5,.24)
        beam(steel,x0,y+6.5,z0,x0-2*dir,y+7.3,z0,.13)
        box(steel,x0-2*dir,y+7.3,z0,1.3,.21,.51)
        glow(0xffdda4,x0-2*dir,y+7.18,z0,1.21,.14,.43)
        if(i===0&&!stop)palm(k,x0,y,z+u*16,9+Math.sin(z+u))
      }
    }
    if(stop)k.prop('Station',17,0,z,PI/2,1,.87,1,0xffffff,st.closed)
    box(0x858184,a+21*dir,y-.77,z,18,1.55,76)
    if(housing){
      for(const q of [-32,-21,-11,0,11,21,32]){
        if(stop&&Math.abs(q)<12)continue
        const paint=random(seed+z*8917+side*151+q*821)
        if(near&&q!==-21&&q!==21)k.prop('Victorian',side+2*dir,y,z+q,dir*PI/2,.96,.8+.12*paint(),1,[0xffffff,0xffe3c6,0xe0f0ff,0xffbca7][Math.floor(paint()*4)])
        else house(k,side+2*dir,y,z+q,paint,near,dir)
      }
    }else{
      for(const q of [-25,0,25]){
        const h=23+Math.floor(r()*14)*4
        if(near&&q!==0)k.prop('Tower',side+dir,y,z+q,dir*PI/2,1,h/37,.92)
        else tower(k,side+10*dir,y,z+q,random(seed+z*812+side+q),near,19,21,h)
      }
    }
  }
  box(0x858586,x+40,height(x+40)-1,z,21,5,76)
  for(const t of [-25,0,25]){
    // Stepped skyline punctuates the long coastal road. Leave the bridge approach free.
    const beacon=i===0&&Math.abs(j%3)===1&&t===-25
    const h=beacon?45+r()*20:i===0?12+r()*17:40+r()*64
    tower(k,x+40,height(x+40),z+t,r,false,19,22,h)
    if(beacon){
      const roof=height(x+40)+h
      box(0x467291,x+40,roof+8,z+t,12,16,17)
      for(const u of [-1,1]){
        glow(cyan,x+33.93,roof+6,z+t+u*6,.21,19,.47)
        box(ivory,x+39,roof+6,z+t+u*7,13,20,.67)
      }
      k.put('post',0x9ab1bc,x+40,roof+18,z+t,11,6,11)
      glow(0xff6345,x+40,roof+22,z+t,.9,.9,.9)
    }
  }
  if(near)for(const s of [-1,1]){
    const angle=Math.atan2(height(x+68)-height(x+20),48)
    box(0xded8d3,x+44,height(x+44),z+s*38.9,48/Math.cos(angle),.28,2.2,0,0,angle)
    for(let offset=23;offset<68;offset+=8){
      const xx=x+offset
      glow(cyan,xx,height(xx)+.13,z+39.96*s,2,.12,.09,0,0,angle)
      put('rock',0x507236,xx,height(xx)+.4,z+37.9*s,3.5,2,1.75)
    }
  }
  if(i>1&&j%2===0){
    box(steel,x,42,z,32,5,7)
    box(glass,x,42,z,31,3.8,7.3)
    glow(cyan,x,40,z,31,.15,7.4)
  }
  return k.finish()
}

// Atmospheric gradient, high clouds, stars and moving wavelets share a time-of-day palette.
const common=`
uniform float t;
uniform float light;
uniform vec3 topColor;
uniform vec3 horizon;
uniform vec3 sun;
varying vec3 worldPoint;
float hash(vec2 p){
 vec3 x=fract(p.xyx*vec3(.1031,.11369,.13787));
 x+=dot(x,x.yzx+19.19);
 return fract((x.x+x.y)*x.z);
}
float noise(vec2 p){
 vec2 f=fract(p);f=f*f*(3.-2.*f);
 vec2 b=floor(p);
 return mix(mix(hash(b),hash(b+vec2(1.,0.)),f.x),
            mix(hash(b+vec2(0.,1.)),hash(b+vec2(1.)),f.x),f.y);
}
void main(){
 vec3 v=normalize(worldPoint-cameraPosition);
 vec3 result;
`
const end=`
 gl_FragColor=vec4(result,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
const sky=common+`
 result=mix(horizon,topColor,pow(clamp(v.y*1.5,0.,1.),.58));
 vec2 uv=v.xz/max(v.y,.02)*vec2(1.25,1.75)+t*.009;
 float cloud=noise(uv)*.58+noise(uv*2.7)*.25+noise(uv*6.)*.11+noise(uv*12.)*.06;
 vec3 clouds=mix(horizon*1.33,vec3(1.,.98,.94),light);
 result=mix(result,clouds,smoothstep(.52,.78,cloud)*smoothstep(.025,.19,v.y)*.85);
 float star=hash(floor(v.xz/(v.y+1.2)*1100.));
 result+=smoothstep(.999,1.,star)*smoothstep(.04,.3,v.y)*(1.-light)*.9;
 float s=max(0.,dot(v,sun));
 vec3 orb=mix(vec3(.8,.9,1.),vec3(1.,.8,.4),light);
 result+=orb*(smoothstep(.99955,.99979,s)*2.4+.44*pow(s,24.)+.29*pow(s,182.));
`+end
const sea=common+`
 vec2 p=worldPoint.xz;
 float dist=distance(cameraPosition,worldPoint);
 vec2 uv=p*vec2(1.4,.47);
 float rip=noise(uv+t*.64)*.55+noise(uv*2.4-t*.5)*.27+noise(uv*5.+t)*.18;
 vec3 shallows=mix(vec3(.025,.24,.4),vec3(.05,.69,.63),smoothstep(-85.,-32.,p.x));
 result=shallows*(.08+.92*light)*(.48+rip);
 result+=vec3(.45,.61,.68)*(.1+.9*light)*smoothstep(.66,.78,rip);
 result+=vec3(1.,.86,.66)*smoothstep(.58,.72,rip)*pow(max(dot(normalize(v.xz),normalize(sun.xz)),0.),35.);
 float foam=sin(p.x*1.9+noise(p*.4)*2.+t);
 result=mix(result,vec3(.12+.78*light),smoothstep(-41.,-34.,p.x)*smoothstep(.55,.95,foam));
 result=mix(result,horizon,smoothstep(65.,340.,dist));
`+end
function atmosphere(scene){
  const uniforms={ t:{value:0},light:{value:1},sun:{value:new T.Vector3()},topColor:{value:C(0)},horizon:{value:C(0)} }
  const surface=(geo,fragmentShader)=>{
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({uniforms,fragmentShader,side:T.DoubleSide,
      vertexShader:`varying vec3 worldPoint;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        worldPoint=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`}))
    scene.add(mesh)
    return mesh
  }
  const dome=surface(new T.SphereGeometry(600,32,18),sky)
  dome.material.side=T.BackSide
  const bay=surface(new T.PlaneGeometry(850,1400),sea)
  bay.rotation.x=-PI/2
  scene.fog=new T.FogExp2(0xd1e7f5,.0055)
  scene.background=C(0xe8eeff)
  const ambient=new T.HemisphereLight(0xfff6ed,0xa8aecc,1.64)
  const key=new T.DirectionalLight(0xffefcd,2.2)
  scene.add(ambient,key,key.target)
  Object.assign(key.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:1,far:220})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(1024,1024)
  key.shadow.bias=-.00035
  key.shadow.normalBias=.055
  return (x,z,time,quality)=>{
    const phase=time*PI/360,h=Math.cos(phase)
    const day=T.MathUtils.smoothstep(h,-.28,.29)
    const dusk=1-T.MathUtils.smoothstep(Math.abs(h),0,.5)
    const tint=(night,noon,evening)=>C(night).lerp(C(noon),day).lerp(C(evening),dusk)
    const haze=tint(0x284463,0xfff4dc,0xff9866)
    uniforms.topColor.value.copy(tint(0x030e27,0x398fea,0x3646ab))
    uniforms.horizon.value.copy(haze)
    uniforms.light.value=day
    uniforms.t.value=time
    uniforms.sun.value.set(-.83,.08+.47*Math.abs(h),-1).normalize()
    dome.position.set(x,height(x),z)
    bay.position.set(-437,-3.19,z)
    key.castShadow=quality!=='low'
    key.position.set(x-58,height(x)+41+42*Math.abs(h),z-52)
    key.target.position.set(x,height(x),z)
    key.intensity=.69+day*1.68
    key.color.copy(tint(0x91baff,0xfff2dd,0xff9648))
    ambient.intensity=1.32+day*.5
    ambient.color.copy(tint(0x6c8bd3,0xf5faff,0xffbcbc))
    ambient.groundColor.copy(tint(0x2c3560,0xc6bac1,0xb5768e))
    scene.fog.color.copy(haze)
    scene.background.copy(haze)
    scene.fog.density=quality==='high'?.0048:quality==='low'?.0078:.0059
  }
}
function sign(){
  const canvas=document.createElement('canvas')
  canvas.width=512;canvas.height=160
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const k=kit()
  k.prop('Sign',0,0,0,PI)
  const group=k.finish()
  const screen=new T.Mesh(new T.PlaneGeometry(5.13,1.57),new T.MeshBasicMaterial({map}))
  screen.position.set(0,4,.416)
  group.add(screen)
  const reverse=screen.clone()
  reverse.rotation.y=PI
  reverse.position.z=-.416
  group.add(reverse)
  let last=''
  return {group,set(x,z,angle,closed,text){
    group.visible=true
    reverse.visible=closed
    group.position.set(x,height(x),z)
    group.rotation.y=angle
    const label=closed?'폐장':text
    if(last===label)return
    last=label
    ctx.fillStyle='#0b1c26';ctx.fillRect(0,0,512,160)
    ctx.fillStyle=closed?'#ff9261':'#62fff5'
    ctx.textAlign='center';ctx.font='900 44px sans-serif'
    ctx.fillText('주유소  /  FUEL',256,51)
    ctx.fillStyle=closed?'#ff9261':'#fff0cb'
    ctx.font='900 86px sans-serif'
    ctx.fillText(label,256,139,480)
    map.needsUpdate=true
  }}
}
export function makeWorld(scene){
  const daylight=atmosphere(scene)
  const bridge=suspension(-150)
  scene.add(bridge)
  const signs=Array.from({length:11},()=>sign())
  signs.forEach(s=>scene.add(s.group))
  const chunks=new Map()
  let last=''
  function update(x,z,time,station,quality='medium',seed=0){
    daylight(x,z,time,quality)
    bridge.position.z=1000*Math.round((z+150)/1000)
    const a=Math.floor(x/80),b=Math.floor(z/100)
    const radius=quality==='high'?4:quality==='low'?2:3
    const stations=Array.isArray(station)?station:station?[...(station.previous||[]),station]:[]
    const key=[a,b,radius,seed,...stations.map(s=>s.z+'_'+s.closed)].join('/')
    if(key===last)return
    last=key
    const keep=new Set()
    for(let i=Math.max(0,a-radius-1);i<=a+radius;i++){
      for(let j=b-radius;j<=b+radius;j++){
        const di=Math.min(Math.abs(i-a),Math.abs(i-a+1))
        const dj=Math.abs(j-b)
        if(Math.hypot(di,dj)>radius+.48)continue
        const near=di<=(radius>2?1:0)&&dj<=2
        const st=i===0?stations.find(s=>s.z===j*100+50):null
        const id=[i,j,near,st?st.closed:'none',seed].join('/')
        keep.add(id)
        if(chunks.has(id))continue
        const group=tile(i,j,near,st,Number(seed)||0)
        chunks.set(id,group)
        scene.add(group)
      }
    }
    for(const [id,group] of chunks) if(!keep.has(id)){
      scene.remove(group)
      group.children.forEach(m=>m.dispose())
      chunks.delete(id)
    }
    signs.forEach(s=>s.group.visible=false)
    const target=stations.at(-1)
    if(!target)return
    const old=stations.slice(0,-1).filter(s=>Math.abs(s.z-z)<250).sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z))
    old.slice(0,2).forEach((s,i)=>{
      signs[7+i*2].set(8.7,s.z+12,0,true,'')
      signs[8+i*2].set(12.3,s.z-12,PI,true,'')
    })
    const {z:tz,closed}=target
    signs[0].set(8.7,tz+12,0,closed,'↗   진입')
    signs[1].set(12.3,tz-12,PI,closed,'↖   진입')
    for(let j=-1;j<=1;j++){
      const az=(b+j)*100+Math.sign(tz-(b+j)*100)*12
      const dx=tz-az
      signs[j+3].set(dx>0?12.3:8.7,az,dx>0?PI:0,closed,'↑  '+Math.abs(dx)+' m')
    }
    if(a>=1){
      for(const i of [0,1]){
        const ax=80*a-12,az=(b+i)*100+9
        signs[5+i].set(ax,az,-PI/2,closed,'←  '+Math.round(Math.abs(az-tz)+ax)+' m')
      }
    }
  }
  return {update}
}
