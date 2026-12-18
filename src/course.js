// Horizontal centreline in metres. s = 0 and s = length are the start line.
const route=[[0,-50],[0,-400],[160,-400],[160,-200],[320,-200],[320,100],[0,100],[0,-50]]
const radius=22
const tau=2*Math.PI
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const sections=[], corners=[]
let length=0
function direction([x,z],[a,b]){
  const d=Math.hypot(a-x,b-z)
  return [(a-x)/d,(b-z)/d]
}
function line(x,z,X,Z){
  const [dx,dz]=direction([x,z],[X,Z]),size=Math.hypot(X-x,Z-z)
  const yaw=Math.atan2(-dx,-dz)
  sections.push({s:length,size,
    sample:t=>({x:x+dx*t,z:z+dz*t,yaw,turn:0}),
    closest:(a,b)=>clamp((a-x)*dx+(b-z)*dz,0,size)})
  length+=size
}
let [u,v]=route[0]
for(let i=1;i<route.length-1;i++){
  const [x,z]=route[i], [dx,dz]=direction(route[i-1],route[i])
  const [rx,rz]=direction(route[i],route[i+1])
  const ax=x-dx*radius,az=z-dz*radius
  line(u,v,ax,az)
  const turn=dx*rz-dz*rx, size=radius*Math.PI/2
  const cx=ax+rx*radius,cz=az+rz*radius
  const angle=Math.atan2(-rz,-rx)
  corners.push({x,z,start:length,end:length+size,turn})
  sections.push({s:length,size,
    sample(t){
      const a=angle+turn*t/radius
      return {x:cx+Math.cos(a)*radius,z:cz+Math.sin(a)*radius,
        yaw:Math.atan2(turn*Math.sin(a),-turn*Math.cos(a)),turn}
    },
    closest(a,b){
      const rel=turn*(Math.atan2(b-cz,a-cx)-angle)
      const wrapped=((rel+Math.PI*.75)%tau+tau)%tau-Math.PI*.75
      return clamp(wrapped*radius,0,size)
    }})
  length+=size
  u=x+rx*radius;v=z+rz*radius
}
line(u,v,...route.at(-1))
function at(s){
  s=((s%length)+length)%length
  const seg=sections.find(a=>s<a.s+a.size)||sections[0]
  return seg.sample(s-seg.s)
}
function project(x,z){
  let best=Infinity,out
  for(const seg of sections){
    const t=seg.closest(x,z),p=seg.sample(t)
    const dx=x-p.x,dz=z-p.z,d=dx*dx+dz*dz
    if(d>=best)continue
    best=d
    out={...p,s:(seg.s+t)%length,offset:dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw)}
  }
  return out
}
const gates=[...corners.map(c=>c.end+31),length].map(s=>({...at(s),s}))
export const course={length,at,project,corners,gates,route}

