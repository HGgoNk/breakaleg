// The reference sheets in art/references/object inform the silhouettes, proportions,
// surface breaks and color cues. Units are meters. Forward is -Z, up is Y.
import * as T from 'three'

const ink=0x10141d, rubber=0x1d212b, graphite=0x34394a, steel=0x606c81,
      silver=0xa6b5be, orange=0xff6421, glass=0x17304c, white=0xfaf6e8,
      red=0xed3128, cyan=0x24f8ed, trim=[red,0xffac14,cyan,orange],
      paint=[0xf04128,0xffae14,white,0x435980], sides=[-1,1], pi=Math.PI
const enamel = new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.12})
const illuminated = new T.MeshBasicMaterial({vertexColors:true})
const cache=new Map()
function template(name,builder){
  if(!cache.has(name)){
    const original=new T.Group()
    original.name=name
    builder(original)
    cache.set(name,original)
  }
  return cache.get(name).clone()
}
function ring(w,b,t,r,roof=w){
  return [[r-w,b],[w-r,b],[w,b+r],[roof,t-r],[roof-r,t],[r-roof,t],[-roof,t-r],[-w,b+r]]
}
// Loft closed transverse contours to taper a hull along the wheelbase.
function loft(sections){
  const vertices=[]
  const rings=sections.map(([z,...args])=>ring(...args).map(([x,y])=>[x,y,z]))
  for(let j=0;j<rings.length-1;j++){
    const a=rings[j],b=rings[j+1]
    for(let i=0;i<8;i++){
      const k=(i+1)%8
      vertices.push(...a[i],...a[k],...b[i],...b[i],...a[k],...b[k])
    }
  }
  const a=rings[0],b=rings.at(-1)
  for(let i=1;i<7;i++)vertices.push(...a[0],...a[i+1],...a[i],...b[0],...b[i],...b[i+1])
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geom.computeVertexNormals()
  return geom
}
function box(w,h,d,b){
  if(!b)return new T.BoxGeometry(w,h,d)
  const r=Math.min(b,w*.4,h*.4,d*.4), i=r*.65
  const outer=[w/2,-h/2,h/2,r],inner=[w/2-i,-h/2+i,h/2-i,r-i]
  return loft([[-d/2,...inner],[r-d/2,...outer],[d/2-r,...outer],[d/2,...inner]])
}
// Batch by moving part and shader. Negative color codes are unlit.
function part(parent,name,x=0,y=0,z=0){
  const node=new T.Group(), arrays=[[[],[],[]],[[],[],[]]]
  node.name=name; parent.add(node); node.position.set(x,y,z)
  const add=(color,g,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
    if(g.index)g=g.toNonIndexed()
    const c=new T.Color(Math.abs(color))
    const [p,n,v]=arrays[+(color<0)]
    g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))).translate(x,y,z)
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array)
    for(let i=0;i<g.attributes.position.count;i++){
      if(color===glass){
        const sky=T.MathUtils.clamp((g.attributes.position.getY(i)-.84)*.72,0,.76)
        v.push(c.r+sky*.14,c.g+sky*.25,c.b+sky*.4)
      }else v.push(c.r,c.g,c.b)
    }
  }
  const B=(c,x,y,z,w,h,d,b=0,...rot)=>add(c,box(w,h,d,b),x,y,z,...rot)
  const C=(c,x,y,z,r,d,axis='z',k=12,r2=r)=>add(c,new T.CylinderGeometry(r,r2,d,k),x,y,z,axis==='z'?pi/2:0,0,axis==='x'?-pi/2:0)
  const L=(c,a,b,w,h,r=0)=>{
    const start=new T.Vector3(...a),end=new T.Vector3(...b)
    const delta=end.clone().sub(start)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),delta.clone().normalize())
    const mid=start.lerp(end,.5)
    add(c,box(w,h,delta.length(),r).applyQuaternion(q),mid.x,mid.y,mid.z)
  }
  const done=()=>{
    arrays.forEach(([p,n,v],i)=>{
      if(!p.length)return
      const g=new T.BufferGeometry()
      for(const [key,data] of [['position',p],['normal',n],['color',v]])g.setAttribute(key,new T.Float32BufferAttribute(data,3))
      const mesh=new T.Mesh(g,i?illuminated:enamel)
      mesh.name=name+(i?'_LED':'_Shell')
      mesh.castShadow=!i
      node.add(mesh)
    })
    return node
  }
  return {B,C,L,add,done}
}

const types=['Coupe','Pickup','Roadster','Armored']
export function car(i=0){
  const root=template(types[i],g=>{
    const tall=i%2===1,truck=i===1,open=i===2,arm=i===3
    const body=paint[i],edge=trim[i],r=tall?.425:.345,base=tall?1.46:1.39
    const {B,C,L,add,done}=part(g,'Body')
    const h=tall?1.15:open?.75:.875
    const b=tall?.37:.185
    add(body,loft([[-2.21,.82,b+.065,h-(tall?.09:.23),.09],
      [-1.91,.97,b,h-(tall?.04:.1),.08],[-1.4,.99,b,h-.035,.078],
      [-.72,.955,b,h,.075],[.6,.95,b,h,.07],[1.42,.998,b,h+.035,.085],
      [2.08,.95,b,h+.025,.08],[2.2,.865,b+.07,h-.03,.07]]))
    B(rubber,0,b+.025,0,1.74,.16,4.39,.05)
    B(ink,0,b+.155,-2.204,1.61,.204,.065,.027)
    B(steel,0,b+.098,-2.24,.76,.05,.035)
    B(ink,0,h-(tall?.25:.32),-2.218,1.61,tall?.254:.13,.032)
    B(ink,0,h-.187,2.207,1.72,.194,.056,.02)
    B(-red,0,h-.16,2.238,1.52,.027,.015)
    B(ink,0,b+.095,2.19,1.68,.17,.11,.034)
    B(silver,0,b+.174,2.252,.32,.095,.01)
    if(tall){
      B(graphite,0,b+.05,-2.232,1.95,.17,.135,.03)
      for(let j=0;j<4;j++)B(steel,0,h-.35+j*.056,-2.241,.85,.018,.01)
      B(steel,0,b-.06,-2.18,.91,.12,.17,.04)
    }
    if(arm){
      B(steel,0,.91,-2.34,1.31,.08,.085,.02)
      B(graphite,0,.68,-2.34,1.32,.065,.08)
      B(ink,0,h-.025,-1.14,.77,.105,.65,.034)
    }
    for(const s of sides){
      const yLamp=h-(tall?.245:.315)
      B(-0xd7ffff,s*.614,yLamp,-2.247,.317,tall?.084:.046,.02)
      B(-orange,s*.808,yLamp,-2.24,.034,.087,.023)
      if(tall){
        B(-white,s*.775,yLamp-.065,-2.244,.035,.14,.023)
        B(-white,s*.695,b+.051,-2.304,.16,.04,.012)
      }
      B(-red,s*.666,h-.183,2.247,.291,.082,.024)
      B(-orange,s*.842,h-.18,2.228,.031,.1,.023)
      C(steel,s*.636,b+.016,2.198,.078,.2)
      C(ink,s*.636,b+.016,2.302,.06,.009)
      B(rubber,s*.949,b+.04,0,.105,.136,1.93,.031)
      B(open?-cyan:arm?orange:steel,s*1.003,b+.063,0,.016,.038,1.71)
      B(ink,s*.958,h-.116,truck?.026:.45,.042,.042,.192,.01)
      B(graphite,s*.97,h+.047,-.513,.235,.05,.063,.015)
      B(body,s*1.082,h+.09,-.53,.177,.108,.19,.03)
      B(silver,s*1.082,h+.092,-.432,.139,.067,.01)
      if(arm){
        B(graphite,s*.58,.664,-2.331,.087,.736,.125,.024)
        B(steel,s*.97,.723,-.04,.062,.42,1.666,.022)
        B(body,s*.992,.745,-.04,.04,.347,1.57)
        B(orange,s*1.015,.567,.544,.02,.062,.431)
      }
      if(!tall){
        // Paired ducts on the hood follow the rising body line.
        L(rubber,[s*.53,h-.061,-1.626],[s*.602,h-.02,-1.14],.099,.018,.006)
        for(let j=0;j<3;j++)B(steel,s*(.534+j*.006),h-.05+j*.005,-1.596+j*.049,.093,.012,.018)
        B(open?-cyan:-orange,s*.624,b+.123,-2.239,.294,.022,.011)
        B(steel,s*.28,h-.325,-2.237,.192,.015,.009)
        B(rubber,s*.656,b+.116,-2.227,.282,.067,.02)
      }
      if(i===0){
        // Coupe door seams, rising black rocker, and inset sill lamp.
        L(0x731f1b,[s*.961,.783,-.796],[s*.959,.285,-.693],.011,.01)
        L(0x731f1b,[s*.964,.789,.731],[s*.959,.294,.537],.011,.01)
        L(ink,[s*.954,.281,.874],[s*.954,.316,-.69],.055,.08,.015)
        B(-orange,s*.987,.301,-.38,.011,.015,.292)
        for(let j=0;j<3;j++)B(ink,s*.972,.518,.799+j*.048,.017,.116,.025,0,.291)
        B(ink,s*.264,.331,-2.242,.188,.073,.026)
        B(silver,s*.092,.544,-2.239,.068,.016,.013,0,0,0,-s*.25)
        B(steel,s*.82,.372,-2.228,.044,.124,.041,.014)
      }
      if(truck)B(-red,s*.849,h+.032,2.157,.084,.151,.015)
      if(open) {
        B(ink,s*.97,.42,.555,.075,.241,.374,.034,-.3)
        B(-cyan,s*.983,.292,.174,.062,.04,1.3)
      }
      for(const end of sides){
        const z=end*base
        // Thin shadow layer forms the recessed border of the arch.
        for(const [mat,offset,radius,depth] of [[tall?graphite:rubber,.963,r+.079,.094],[ink,1.011,r+.038,.016]]){
          const arch=new T.CylinderGeometry(radius,radius,depth,18).rotateZ(-pi/2)
          const a=arch.attributes.position
          for(let j=0;j<a.count;j++)a.setY(j,Math.max(a.getY(j),b-r-.042))
          add(mat,arch,s*offset,r,z)
        }
        const wheel=part(g,'Wheel_'+(end<0?'Front':'Rear')+(s<0?'L':'R'),s*.909,r,z)
        wheel.C(rubber,0,0,0,r,.246,'x',18)
        wheel.C(silver,s*.127,0,0,r*.723,.015,'x',18)
        wheel.C(ink,s*.136,0,0,r*.647,.01,'x',18)
        for(let k=0;k<5;k++){
          const a=k*2*pi/5
          wheel.B(tall?graphite:steel,s*.144,r*.384*Math.cos(a),r*.384*Math.sin(a),.024,r*.54,.054,0,a)
          wheel.B(steel,s*.154,r*.504*Math.cos(a+.177),r*.504*Math.sin(a+.177),.013,r*.312,.022,0,a+.451)
        }
        wheel.C(open?orange:silver,s*.16,0,0,r*.182,.029,'x',8)
        wheel.done()
      }
    }
    if(truck){
      B(ink,0,h+.03,1.25,1.706,.061,1.75,.018)
      for(let j=-4;j<=4;j++)B(graphite,j*.166,h+.066,1.245,.044,.025,1.58)
      B(body,0,h+.1,2.081,1.806,.23,.138,.03)
      for(const s of sides){
        B(body,s*.875,h+.092,1.25,.147,.248,1.786,.021)
        B(rubber,s*.875,h+.22,1.25,.147,.044,1.786)
      }
      B(ink,0,h+.124,2.157,.336,.06,.029)
    }
    if(open){
      B(ink,0,h+.01,.11,1.6,.089,1.68,.039)
      for(const s of sides){
        B(graphite,s*.41,h+.135,.551,.488,.446,.151,.056,.181)
        B(rubber,s*.41,h+.333,.64,.271,.193,.136,.05)
        for(const t of sides)L(steel,[s*.41+t*.236,h,.81],[s*.41+t*.104,h+.436,.81],.04,.04)
        B(steel,s*.41,h+.436,.81,.232,.04,.04)
        L(white,[s*.857,h,-.78],[s*.766,h+.316,-.316],.043,.044)
      }
      B(glass,0,h+.151,-.548,1.614,.57,.042,0,.98)
      B(-cyan,0,h+.307,-.315,1.546,.026,.031)
    } else {
      const top=tall?1.795:1.346, f=tall?-.348:-.28, e=truck?.346:arm?1.702:.671, back=truck?.405:arm?1.954:1.62
      const windows=loft([[-1.052,.883,h-.054,h+.011,.022,.865],[f,.891,h-.045,top,.048,.757],
        [e,.885,h-.039,top,.05,.747],[back,.879,h-.03,h+.055,.02,.869]])
      add(glass,windows)
      B(arm?body:rubber,0,top,(e+f)/2,1.531,.075,e-f+.116,.035)
      for(const s of sides){
        L(rubber,[s*.882,h,-1.057],[s*.755,top,f],.081,.074)
        L(body,[s*.86,h,back],[s*.746,top,e],.123,.127)
        L(rubber,[s*.897,h-.02,.178],[s*.759,top,.178],.092,.077)
        L(rubber,[s*.89,h,-1.035],[s*.889,h,back],.051,.036)
        if(arm){
          L(rubber,[s*.89,h,1.12],[s*.751,top,1.12],.118,.081)
          B(rubber,s*.612,top+.077,.696,.083,.081,1.955)
          B(-orange,s*.603,top+.085,-.29,.128,.066,.062)
        }
      }
      if(!tall)B(body,0,h+.064,2.071,1.88,.047,.153,.017)
    }
    done()
  })
  Object.defineProperty(root.userData,'wheels',{value:root.children.filter(child=>child.name.startsWith('Wheel_'))})
  return root
}
const digitSegments = ['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
function digit(n){
  return template('Glyph'+n,g=>{
    const {B,done}=part(g,'Segments')
    for(const segment of digitSegments[n]){
      const [x,y,vertical]={
        a:[0,1],b:[.5,.5,1],c:[.5,-.5,1],d:[0,-1],e:[-.5,-.5,1],f:[-.5,.5,1],g:[0,0]
      }[segment]
      B(-0xaafff8,x*.023,y*.023,0,vertical?.005:.019,vertical?.019:.005,.002)
    }
    done()
  }).children[0].children[0].geometry
}

export function cockpit(i=0){
  const root=template(types[i]+'_Dashboard',g=>{
    const edge=trim[i]
    g.position.y=-.023
    const {B,C,L,add,done}=part(g,'Fascia')
    // Upper cowl steps down towards the windshield, with layered air vents
    // and the wrap-around red belt of the reference dashboard.
    B(rubber,0,-.567,-1.03,2.63,.367,.494,.047)
    B(0x242838,0,-.436,-.979,2.572,.17,.39,.052,.23)
    B(graphite,0,-.363,-.947,2.482,.082,.305,.034,.234)
    B(ink,0,-.381,-.818,2.46,.113,.075,.024)
    B(edge,0,-.426,-.786,2.49,.051,.045,.018)
    B(-edge,0,-.408,-.76,2.44,.005,.005)
    B(ink,0,-.335,-.89,.515,.168,.234,.055,.175)
    B(graphite,0,-.285,-.89,.452,.067,.219,.03,.204)
    B(0x051d28,0,-.348,-.766,.371,.118,.027,.013)
    B(ink,0,-.438,-.748,.32,.088,.104,.024)
    for(const s of sides){
      L(graphite,[s*.19,-.272,-.819],[s*.255,-.338,-.822],.044,.047,.011)
      L(-cyan,[s*.169,-.304,-.776],[s*.199,-.343,-.777],.003,.003)
      L(edge,[s*.191,-.43,-.773],[s*.236,-.407,-.773],.023,.025,.009)
      for(let k=0;k<3;k++){
        B(-cyan,s*.14,-.365+k*.013,-.75,.047-.005*k,.005,.002)
      }
      const vent=s*.407
      B(steel,vent,-.364,-.78,.287,.082,.021,.006)
      B(ink,vent,-.364,-.767,.275,.075,.013)
      for(let j=0;j<4;j++)B(graphite,vent,-.393+j*.016,-.757,.268,.006,.009)
      B(steel,vent,-.364,-.75,.012,.069,.014)
      for(const u of sides)B(orange,vent+u*.064,-.363,-.745,.047,.009,.009)
      for(let j=0;j<7;j++)B(ink,vent,-.313-j*.0045,-.877-j*.019,.247,.007,.012)
      B(-cyan,s*.725,-.34,-.777,.246,.005,.008)
      B(graphite,s*.778,-.512,-.784,.34,.094,.025,.01)
      B(ink,s*.778,-.48,-.765,.137,.024,.015,.005)
      // Split windscreen pillars taper away toward the roof.
      if(i!==2){
        L(rubber,[s*1.08,-.374,-.993],[s*.616,.516,-.369],.094,.105,.023)
        L(steel,[s*1.026,-.355,-.964],[s*.55,.515,-.343],.021,.017)
        L(ink,[s*1.11,-.32,-.933],[s*.36,-.136,-.169],.11,.11,.022)
      }
    }
    // Side doors and rear shelf remain visible when checking behind.
    for(const s of sides){
      B(rubber,s*1.07,-.663,.33,.15,.671,2.54,.035)
      B(graphite,s*1.04,-.326,.33,.158,.078,2.56,.02)
      B(edge,s*.991,-.394,.33,.06,.03,2.52)
      if(i!==2){
        L(ink,[s*1.072,-.32,.578],[s*.883,.653,.487],.091,.095,.021)
        L(rubber,[s*1.016,-.33,1.58],[s*.735,.66,1.087],.182,.176,.036)
        L(ink,[s*.735,.66,1.087],[s*.883,.65,.487],.185,.1,.025)
      }
    }
    if(i!==2)B(rubber,0,.677,1.087,1.62,.156,.176,.03)
    B(rubber,0,-.61,1.58,2.18,.704,.2,.04)
    B(graphite,0,-.278,1.49,2.12,.081,.335,.026)
    B(edge,0,-.35,1.34,2.05,.031,.045)
    // Center console
    B(graphite,.411,-.531,-.774,.326,.169,.074,.02)
    B(ink,.411,-.51,-.73,.259,.091,.026,.008)
    for(let j=0;j<9;j++)B(-cyan,.337+j*.016,-.524+j*.0024,-.714,.012,.013+j*.0048,.003)
    for(let j=0;j<4;j++)B(j===3?-orange:steel,.316+j*.061,-.579,-.731,.053,.032,.018,.006)
    done()
    // Keep the steering axis independent of its rake.
    const mount=new T.Group()
    mount.name='Column'
    mount.position.set(0,-.382,-.622)
    mount.rotation.x=-.195
    g.add(mount)
    const rim=part(mount,'Wheel')
    const points=[[-.097,.171],[.097,.171],[.166,.104],[.19,0],[.158,-.11],[.091,-.163],[-.091,-.163],[-.158,-.11],[-.19,0],[-.166,.104]]
    const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)),true,'catmullrom',.317)
    rim.add(rubber,new T.TubeGeometry(curve,52,.021,10,true))
    rim.C(orange,0,curve.getPoint(.05).y,0,.022,.016,'x',14)
    rim.B(graphite,0,-.015,0,.356,.06,.034,.014)
    rim.B(steel,0,-.076,0,.086,.152,.029,.011)
    rim.B(ink,0,-.09,.013,.066,.099,.016,.007)
    rim.C(ink,0,-.021,.016,.084,.044,'z',6)
    rim.C(steel,0,-.021,.038,.076,.016,'z',6)
    rim.C(graphite,0,-.021,.047,.071,.018,'z',6,.061)
    for(let j=-1;j<=1;j++)rim.B(j===1?-orange:-white,j*.013,.006,.059,.008,.029,.005,0,0,0,-.34)
    for(const s of sides){
      rim.B(ink,s*.121,-.014,.018,.059,.057,.024,.008)
      for(let k=0;k<2;k++)rim.B(-orange,s*.121,-.021+k*.014,.032,.033,.005,.004)
      // Finger pads, thumb, cuff, forearm and sleeve seam.
      rim.L(graphite,[s*.205,.002,.035],[s*.259,-.154,.218],.097,.105,.033)
      rim.B(ink,s*.216,-.032,.072,.1,.099,.058,.018,.63)
      rim.B(edge,s*.216,-.04,.081,.101,.1,.016,.007,.63)
      rim.B(rubber,s*.193,.012,.019,.079,.106,.075,.029)
      for(let j=0;j<4;j++){
        rim.B(graphite,s*.176,.051-j*.024,-.011,.07,.023,.048,.01)
        rim.B(0x454a58,s*.188,.05-j*.024,.04,.034,.018,.019,.007)
      }
      rim.B(rubber,s*.154,.008,.036,.033,.081,.039,.015,.06,0,-s*.605)
      rim.B(edge,s*.205,-.022,.052,.035,.01,.013,.004)
    }
    rim.done()
    for(let j=0;j<3;j++){
      const glyph=new T.Mesh(digit(0),illuminated)
      glyph.name='Speed'+j
      glyph.position.set((j-1)*.037,-.345,-.748)
      glyph.rotation.z=-.063
      g.add(glyph)
    }
    const rev=part(g,'RPM')
    for(let k=0;k<22;k++)rev.B(k<16?-cyan:-orange,(k-10.5)*.0095,-.305,-.747,.007,.008,.002)
    rev.done()
  })
  const digits=[0,1,2].map(j=>root.getObjectByName('Speed'+j))
  const rev=root.getObjectByName('RPM_LED')
  rev.geometry=rev.geometry.clone()
  let previous
  const setSpeed=speed=>{
    const kmh=Math.min(999,Math.round(Math.abs(speed)||0))
    if(kmh===previous)return
    previous=kmh
    const str=String(kmh).padStart(3,'0')
    digits.forEach((m,j)=>{m.geometry=digit(str[j])})
    rev.geometry.setDrawRange(0,36*Math.min(22,2+Math.floor(kmh/10)))
  }
  Object.defineProperties(root.userData,{wheel:{value:root.getObjectByName('Wheel')},setSpeed:{value:setSpeed}})
  setSpeed(0)
  return root
}

export function gun(i=0){
  return template(['Vector','Scatter','Rail','Launcher'][i],g=>{
    const color=[red,0xffb718,white,0x496381][i]
    const {B,C,L,done}=part(g,'Receiver')
    // Universal firing grip and trigger guard.
    B(rubber,0,0,0,.044,.162,.064,.012,-.28)
    for(let j=0;j<5;j++)B(graphite,0,-.05+j*.018,.014-j*.005,.046,.009,.069,.003,-.28)
    B(ink,0,-.005,-.079,.017,.014,.136,.005)
    L(ink,[0,0,-.138],[0,.056,-.166],.018,.015)
    B(orange,0,.026,-.068,.01,.039,.011,.003,.35)
    if(i===3){
      C(graphite,0,.137,-.211,.129,.921,'z',12)
      C(color,0,.137,-.217,.143,.842,'z',10)
      for(const z of [.072,-.506]){
        C(orange,0,.137,z,.147,.071,'z',10)
        C(ink,0,.137,z+.044,.146,.014,'z',10)
      }
      for(const z of [.21,-.653]){
        C(rubber,0,.137,z,.164,.091,'z',12)
        C(ink,0,.137,z,.116,.1,'z',16)
      }
      B(graphite,0,.341,-.236,.048,.052,.257,.01)
      for(const s of sides){
        L(graphite,[0,.24,-.239+s*.206],[0,.35,-.239+s*.11],.049,.046)
        B(-cyan,s*.025,.342,-.237,.005,.012,.114)
        B(-cyan,s*.144,.137,-.328,.007,.012,.115)
        B(steel,s*.142,.148,-.186,.019,.089,.138,.007)
      }
    }else{
      const compact=i===0,rail=i===2
      B(ink,0,.086,-.105,.073,.106,.344,.015)
      B(color,0,.106,-.091,.084,.094,.342,.023)
      B(steel,0,.059,-.098,.078,.021,.258,.008)
      B(rubber,0,.109,.265,.059,.174,.036,.01)
      B(orange,0,.109,.284,.048,.152,.008)
      B(graphite,0,.141,.151,.047,.031,.215,.009)
      L(graphite,[0,.02,.257],[0,.122,.077],.041,.035,.006)
      if(i===1)B(graphite,0,.099,.176,.049,.092,.158,.013,-.12)
      if(compact){
        B(ink,0,-.068,-.197,.044,.241,.069,.011,.116)
        B(orange,0,-.189,-.21,.048,.02,.072,.005)
        B(red,0,.094,-.307,.073,.11,.104,.015)
        C(graphite,0,.094,-.378,.037,.064,'z',8)
        for(let j=0;j<10;j++)B(ink,0,.158,-.222+.026*j,.047,.015,.014)
      }else if(rail){
        B(graphite,0,.097,-.45,.071,.056,.426,.01)
        B(white,0,.091,-.31,.081,.093,.23,.021)
        B(glass,0,.179,-.132,.059,.055,.225,.019)
        B(-cyan,0,.184,-.014,.043,.026,.013)
        for(const s of sides){
          L(-cyan,[s*.043,.119,-.19],[s*.043,.079,-.322],.008,.026)
          B(-cyan,s*.038,.109,-.481,.008,.012,.321)
          B(white,s*.04,.138,-.525,.013,.027,.309,.005)
          B(steel,s*.04,.057,-.525,.013,.027,.309,.005)
        }
      }else{
        for(let k=0;k<2;k++)C(graphite,0,.069+.05*k,-.429,.027,.399)
        B(rubber,0,.057,-.419,.086,.094,.216,.015)
        for(let j=0;j<7;j++)B(steel,0,.053,-.49+.024*j,.09,.093,.008,.003)
        B(orange,0,.099,-.604,.076,.112,.046,.007)
      }
      const tip=compact?-.412:rail?-.681:-.636
      C(ink,0,.103,tip,.024,.027)
      B(rubber,0,.174,.016,.048,.04,.053,.005)
      B(-cyan,0,.181,.044,.026,.009,.006)
      B(rubber,0,.164,tip+.075,.022,.039,.029,.005)
      B(-orange,0,.176,tip+.091,.012,.013,.004)
      for(const s of sides){
        for(let j=0;j<3;j++)B(rubber,s*.043,.112,-.196+.024*j,.007,.043,.01,.002,-.45)
        B(ink,s*.043,.109,-.058,.007,.034,.139)
        B(-cyan,s*.047,.108,-.058,.003,.005,.084)
        C(silver,s*.043,.109,.042,.011,.009,'x',6)
      }
    }
    done()
  })
}

export function driver(){
  const root=template('Pursuer',g=>{
    const {B,C,L,add,done}=part(g,'Rider')
    B(rubber,0,.888,.013,.334,.262,.25,.066)
    B(ink,0,1.149,0,.355,.456,.231,.064)
    B(orange,0,1.278,0,.456,.409,.271,.08)
    B(ink,0,1.21,-.104,.136,.442,.097,.042)
    B(steel,0,1.232,-.157,.012,.352,.007)
    B(rubber,0,1.012,0,.372,.084,.281,.022)
    B(steel,0,1.012,-.144,.102,.051,.014,.004)
    C(ink,0,1.488,0,.131,.15,'y')
    C(orange,0,1.509,0,.144,.029,'y')
    add(rubber,new T.SphereGeometry(.163,14,10).scale(.951,1.098,1.042),0,1.675,-.017)
    B(ink,0,1.654,-.09,.28,.166,.196,.054)
    B(-red,0,1.672,-.189,.214,.022,.013,.006)
    B(graphite,0,1.583,-.143,.117,.069,.116,.019)
    for(const s of sides){
      C(steel,s*.14,1.658,-.025,.057,.049,'x',8)
      C(ink,s*.164,1.658,-.025,.041,.009,'x',8)
      B(graphite,s*.172,1.41,-.029,.128,.072,.234,.029)
      L(orange,[s*.211,1.387,0],[s*.252,1.135,-.205],.144,.142,.039)
      B(rubber,s*.25,1.145,-.201,.151,.127,.145,.039)
      L(orange,[s*.246,1.153,-.183],[s*.073,1.282,-.43+s*.043],.124,.132,.027)
      B(ink,s*.07,1.279,-.412+s*.061,.126,.128,.129,.034)
      const leg=part(g,s===1?'Leg_R':'Leg_L',0,.866,0)
      const knee=[s*.184,-.365,s*.077-.06]
      leg.L(graphite,[s*.09,0,.006],knee,.168,.161,.034)
      leg.B(ink,s*.184,-.361,s*.077-.122,.159,.169,.106,.033)
      leg.B(orange,s*.184,-.388,s*.077-.176,.064,.013,.008)
      leg.B(rubber,s*.15,-.154,s*.041-.029,.185,.075,.182,.014)
      leg.L(rubber,knee,[s*.203,-.74,s*.154],.144,.141,.032)
      leg.B(graphite,s*.203,-.733,s*.154,.166,.172,.165,.023)
      leg.B(ink,s*.203,-.8,s*.154-.053,.171,.132,.305,.042)
      leg.done()
    }
    done()
    const weapon=gun(0)
    weapon.position.set(0,1.29,-.356)
    g.add(weapon)
  })
  return root
}

export function ammo(i=0){
  return template('Ammo'+i,g=>{
    const {B,done}=part(g,'Case')
    B(graphite,0,.209,0,.646,.414,.477,.048)
    B(trim[i],0,.311,0,.655,.065,.483,.012)
    B(rubber,0,.385,0,.66,.086,.488,.023)
    B(orange,0,.492,0,.213,.036,.064,.009)
    for(const s of sides){
      B(steel,s*.115,.452,0,.038,.091,.064,.009)
      for(const t of sides){
        B(ink,s*.257,.06,t*.17,.147,.117,.158,.021)
        B(rubber,s*.198,.284,t*.241,.093,.153,.03,.008)
        B(orange,s*.198,.284,t*.256,.056,.101,.021,.006)
        B(steel,s*.198,.306,t*.272,.033,.025,.012)
        B(-cyan,s*.237,.065,t*.251,.046,.009,.007)
      }
      B(ink,0,.197,s*.24,.211,.173,.018,.006)
      for(let j=0;j<=i;j++)B(-white,(j-i/2)*.042,.197,s*.253,.021,.085,.008)
    }
    done()
  })
}
