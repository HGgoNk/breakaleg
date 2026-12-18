# Team Pursuer, rebuilt from sheet 39e61c4b7e0ceb2b (9).
# Dimensions are traced in source-sheet pixels, then converted to metres.
import bpy,bmesh,math,sys,tempfile
from mathutils import Vector
from pathlib import Path
from math import cos,sin,pi,radians
from collections import defaultdict

ROOT=Path(__file__).resolve().parents[1]
sc=bpy.context.scene
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.unit_settings.system='METRIC'
bpy.context.preferences.filepaths.save_version=0
S=1.85/659
V=Vector
def pos(p):
    return V((p[0],p[1],700-p[2]))*S
def collection(name):
    c=bpy.data.collections.new(name);sc.collection.children.link(c);return c
def anchor(name,p,owner=None):
    o=bpy.data.objects.new(name,None);o.empty_display_size=.04
    geo.objects.link(o);o.parent=owner;o.location=pos(p);return o
geo=collection('COL_Geo')
root=anchor('Pursuer',(0,0,700))
root['sheet_height_px']=659
root['source']='Gemini_Generated_Image_39e61c4b7e0ceb2b (9).png'
root['weapon_grip']='game local X -0.056, Y 1.346, Z -0.419'
parent=root
mats={}
def mat(name,hexcolor,rough=.65,metal=0,light=0):
    c=tuple((int(hexcolor[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=c
    shader=m.node_tree.nodes['Principled BSDF']
    for k,v in [('Base Color',c),('Metallic',metal),('Roughness',rough),('Emission Color',c),('Emission Strength',light)]:
        shader.inputs[k].default_value=v
    mats[name]=m
    return name
BLACK=mat('Coal','141416')
FAB=mat('Kevlar','2c2b31')
RUB=mat('Vulcanized rubber','232124',.55)
ARM=mat('Ceramic armour','37383a',.38,.3)
STEEL=mat('Edges','5a5b5d',.36,.61)
SHELL=mat('Helmet shell','252529',.38,.31)
GLASS=mat('Smoke visor','0e070a',.19,.65)
ORANGE=mat('Signal shell','f6681e',.54)
SHADE=mat('Seam','b73c0e',.65)
PIPING=mat('Reflector','ff8c45',.43)
CYAN=mat('Ice','65edfe',.4,.1,2)
RED=mat('Horizon','ff0e13',.4,.1,3)
buffers=defaultdict(lambda: [[],[],[]])
section='Hull'
def add(points,faces,material,smooth=True):
    verts,indices,attrib=buffers[(parent,section)]
    off=len(verts);verts.extend([pos(v)-parent.location for v in points])
    indices.extend([[i+off for i in f] for f in faces])
    attrib.extend([(material,smooth)]*len(faces))
def tube(rings,m,smooth=True,loop=True):
    n=len(rings[0])
    faces=[list(range(n))[::-1],list(range(len(rings)*n-n,len(rings)*n))]
    for j in range(len(rings)-1):
        for i in range(n):
            u=i+n*j; v=(i+1)%n+n*j
            faces.append((u,v,v+n,u+n))
    add([p for ring in rings for p in ring],faces,m,smooth)
def ring(z,w,d,x=0,y=0,n=16,expo=1):
    def power(a): return math.copysign(abs(a)**expo,a)
    return [(x+w*power(sin(2*pi*i/n)),y+d*power(cos(2*pi*i/n)),z) for i in range(n)]
def loft(m,profiles,n=16,expo=1,smooth=True):
    tube([ring(*p,n=n,expo=expo) for p in profiles],m,smooth)
def plate(m,corners,depth=(0,-1,0),bevel=0):
    p=list(map(V,corners));d=V(depth)
    center=sum(p,V())/len(p)
    profiles=[[a+d for a in p],p]
    if bevel:
        profiles.insert(1,[a+d*.3 for a in p])
        profiles[-1]=[a+(center-a).normalized()*bevel for a in p]
    tube(profiles,m,False)
def axial(m,start,end,profiles,n=12,powr=1):
    a=V(start); b=V(end); z=(b-a).normalized()
    x=V((1,0,0))
    if abs(z.x)>.9:x=V((0,0,1))
    y=z.cross(x).normalized();x=y.cross(z).normalized()
    tube([[a.lerp(b,t)+x*u+y*v for u,v,_ in ring(0,r[0],r[-1],n=n,expo=powr)] for t,*r in profiles],m)
def pipe(m,pts,r,n=5):
    pts=list(map(V,pts));rings=[]
    for j,a in enumerate(pts):
        axis=(pts[min(j+1,len(pts)-1)]-pts[max(j-1,0)]).normalized()
        if j==0:
            bx=V((0,1,0))
            if abs(axis.y)>.9:bx=V((1,0,0))
        by=axis.cross(bx).normalized()
        bx=by.cross(axis).normalized()
        rings.append([a+bx*x+by*y for x,y,_ in ring(0,r,r,n=n)])
    tube(rings,m)
def mirror(s,pts):return [(s*x,y,z) for x,y,z in pts]
def trace(m,outline,s=1,d=(0,-2,0),bevel=0):
    plate(m,mirror(s,outline),d,bevel)
def roundpanel(m,cx,cy,cz,sx,sy,sz,r=1):
    loft(m,[(cz-sz,sx-r*.6,sy-r*.6,cx,cy),(cz-sz+r,sx,sy,cx,cy),(cz+sz-r,sx,sy,cx,cy),(cz+sz,sx-r*.6,sy-r*.6,cx,cy)],8,.32)
def bands(m,sections,a,b,n,thick=1):
    # Cross-sections of curved panels with shaped thickness at each side seam.
    rings=[]
    for row in sections:
        z,w,d,x,y,*span=row
        l,u=span or (a,b)
        ang=[radians(l+(u-l)*i/n) for i in range(n+1)]
        rings.append([(x+u1*sin(q),y+v1*cos(q),z) for u1,v1,A in [(w,d,ang),(w-thick,d-thick,ang[::-1])] for q in A])
    tube(rings,m,True)

# Helmet. Visor line, vents and cheek fins trace the original shell.
section='Helmet'
parent=anchor('Helmet',(0,0,136),root)
loft(BLACK,[(118,22,24),(126,24,24),(147,26,25),(158,20,21)],20)
loft(SHELL,[(43,7,12,0,-1),(45,16,22,0,-2),(51,25,33,0,-3),(60,32,42,0,-3),(73,37,46,0,-1),(83,38,46),(92,37,45),(104,35,42,0,1),(114,31,38,0,3),(124,24,29,0,11),(137,12,14,0,24),(141,7,7,0,27)],24)
bands(ARM,[(46,20,28,0,-2),(56,31,42,0,-2),(66,36,47,0,-2),(79,39,49,0,-2),(86,39,48,0,-1)],-132,132,18,3)
# Variable front aperture, dome and taper toward the chin.
def visor(m,rows,span=88):
    rings=[]
    angles=[radians((i-10)*span/10) for i in range(21)]
    for z,ax,ay,taper,o,off in rows:
        rings.append([((ax-d)*sin(a),(ay-d)*cos(a)+off,z-o*abs(sin(a))**1.7) for d,A in [(0,angles),(2,angles[::-1])] for a in A])
    tube(rings,m)
visor(GLASS,[(90,39,48,1,10,0),(99,38,49,1,13,1),(109,35,49,1,12,0),(122,25,46,1,14,0),(133,13,44,1,11,0),(137,6,42,1,4,0)])
visor(BLACK,[(87,39,48,1,8,0),(91,39.3,49,1,9,0),(95,39,49,1,9,0)])
visor(RED,[(91.6,39.5,49.5,1,7,0),(93.1,39.6,49.6,1,7,0)],55)
trace(SHELL,[(-10,15,44),(-8,41,53),(-4,47,64),(4,47,64),(8,41,53),(10,15,44)],1,(0,-4,3),1)
trace(ORANGE,[(-5,41,50),(5,41,50),(4,43,53),(-4,43,53)])
for s in [-1,1]:
    trace(BLACK,[(12,42,74),(16,31,55),(26,29,62),(28,34,75)],s,(0,-3,0),1)
    pipe(SHELL,mirror(s,[(14,42,74),(20,32,58)]),1)
    trace(SHELL,[(12,44,135),(18,42,112),(31,33,102),(37,13,90),(36,14,107),(29,25,121)],s,(-4*s,-6,0),1)
    trace(ARM,[(14,42,135),(21,42,115),(32,31,104),(35,25,106),(27,34,123)],s,(-3*s,-4,0),1)
    trace(BLACK,[(17,43,128),(20,44,115),(31,34,107),(28,39,118)],s)
    pipe(CYAN,mirror(s,[(20,45,122),(24,43.7,117),(29,39,112)]),.92)
    trace(SHELL,[(35,13,89),(32,-30,76),(34,-32,98),(29,-16,113),(36,13,106)],s,(-4*s,0,0))
    axial(BLACK,(34*s,-5,78),(40*s,-5,78),[(0,10),(.85,10),(1,9)],16)
    axial(ARM,(39*s,-5,78),(41*s,-5,78),[(0,8),(.8,8),(1,6.5)],16)
    pipe(STEEL,mirror(s,[(39,-6,69),(32,-35,59),(21,-41,60)]),.8)
bands(RUB,[(62,33,45,0,-3),(74,39,48,0,-1),(88,39,47,0,-1)],105,255,12,3)
roundpanel(ORANGE,0,-45,101,5,1,1.6,.5)
# Riding jacket around a segmented impact vest.
section='Jacket'
parent=anchor('Torso',(0,0,305),root)
loft(BLACK,[(143,29,27),(158,48,34),(177,67,41),(205,66,45),(242,56,40),(287,50,37),(322,49,37)],20,.84)
loft(FAB,[(128,30,29,0,-2),(133,35,33,0,-2),(151,37,35),(165,43,38)],20)
loft(BLACK,[(128,30,29,0,-2),(131,34,33,0,-2)],20)
for s in [-1,1]:
    trace(ARM,[(1,40,169),(23,39,159),(33,43,186),(1,47,201)],s,(0,-6,0),2)
    trace(FAB,[(1,48,205),(24,45,187),(24,46,209),(6,48,215),(1,48,212)],s,(0,-5,0),1)
    trace(FAB,[(0,46,217),(24,44,226),(20,45,261),(0,43,281)],s,(0,-6,0),1)
    trace(FAB,[(1,43,284),(21,44,263),(31,36,287),(1,39,299)],s,(0,-5,0),1)
    pipe(CYAN,mirror(s,[(15,45,272),(22,46,244),(26,44,241)]),.88)
    # Two orange panels flanking the centre zip.
    profiles=[(147,43,37,0,0,29,180),(159,62,43,0,0,18,180),(175,74,44,0,0,15,180),(194,76,48,0,0,18,180),(214,72,50,0,0,20,180),(236,68,48,0,0,22,180),(255,66,45,0,0,25,180),(270,69,44,0,0,26,180),(281,68,44,0,0,27,180),(290,58,40,0,0,31,180)]
    bands(ORANGE,[(*p[:5],s*p[5],s*p[6]) for p in profiles],0,0,14,6)
    seam=[(s*w*sin(radians(a)),d*cos(radians(a))+1,z) for z,w,d,x,y,a,b in profiles]+[(33*s,36,307)]
    pipe(SHADE,seam,2.1,7)
    pipe(PIPING,seam,1.35,6)
    pipe(STEEL,[(x-2*s,y+.45,z) for x,y,z in seam],.85,5)
    trace(SHELL,[(35,47,175),(42,42,149),(81,33,166),(74,45,202),(63,44,189)],s,(0,-7,0),2)
    pipe(CYAN,mirror(s,[(45,49,168),(58,48,173),(71,46,182)]),1.17)
    pipe(SHADE,mirror(s,[(43,48,159),(61,46,167),(79,41,176)]),1)
    pipe(BLACK,mirror(s,[(52,34,231),(64,20,270)]),2.45,7)
    pipe(STEEL,mirror(s,[(52,36,233),(56,32,247)]),1.8)
    trace(ARM,[(32,-36,148),(50,-35,153),(79,-29,165),(72,-32,204),(62,-42,187),(38,-46,177)],s,(-4*s,6,3),1)
    pipe(CYAN,mirror(s,[(41,-47,166),(56,-44,173),(70,-36,182)]),1.1)
    pipe(PIPING,mirror(s,[(39,-43,157),(57,-42,163),(76,-36,175)]),.7)
    pipe(SHADE,mirror(s,[(54,-33,204),(46,-40,236),(49,-34,268)]),1.2)
    pipe(RUB,mirror(s,[(17,-47,289),(36,-43,286),(50,-34,281)]),.85)
trace(ORANGE,[(-33,-36,146),(33,-36,146),(38,-45,170),(25,-49,184),(-25,-49,184),(-38,-45,170)],1,(0,8,0),2)
pipe(SHADE,[(-38,-47,169),(-26,-51,184),(26,-51,184),(38,-47,169)],1)
trace(SHELL,[(-17,-50,172),(-11,-50,162),(17,-50,162),(11,-50,172)],1,(0,3,0))
for q in [-9,-2,5]:
    trace(CYAN,[(q,-51,170),(q+4,-51,164),(q+7,-51,164),(q+3,-51,170)],1,(0,1,0))
bands(BLACK,[(288,60,41,0,0),(291,59,40,0,0),(305,58,39,0,0),(308,57,38,0,0)],31,329,26,9)
parent=root
section='Pelvis'
loft(RUB,[(294,51,35),(309,54,38),(324,57,39)],16,.73)
loft(FAB,[(321,52,38),(340,61,46),(365,63,49),(379,59,47),(386,32,28)],18,.82)
for s in [-1,1]:
    for t in [-1,1]:
        trace(BLACK,[(s1,y*t,z) for s1,y,z in [(25,39,322),(33,37,311),(47,31,326),(38,37,336)]],s,(0,-4*t,0))
        pipe(ORANGE,mirror(s,[(30,41*t,319),(40,37*t,331)]),3)
    pipe(BLACK,mirror(s,[(22,43,328),(10,50,372),(0,49,376)]),1)

# Sleeves. The trigger hand tucks in, the other hand supports the fore-end.
section='Sleeves'
for s in [-1,1]:
    shoulder=(73*s,0,186)
    elbow=(99*s,52+18*s,270+11*(-s))
    grip=(-20,149,220) if s<0 else (0,205,210)
    wrist=(-44,135,237) if s<0 else (26,178,221)
    parent=anchor('Arm_R' if s<0 else 'Arm_L',shoulder,root)
    axial(ORANGE,shoulder,elbow,[(-.23,7),(-.17,18),(-.09,24),(.08,28),(.24,29),(.53,26),(.74,23),(.84,26),(.9,21),(.94,23),(1,20),(1.1,18),(1.15,8)],16)
    x,y,z=elbow
    if s>0:
        roundpanel(BLACK,x+14,y-33,z-33,12,22,22,4)
        roundpanel(ARM,x+20,y-33,z-33,8,20,20,3)
        roundpanel(ORANGE,x+26,y-33,z-44,4,18,7,2)
        roundpanel(STEEL,x+30,y-33,z-43,1,4,2,.5)
    else:
        axial(RUB,shoulder,elbow,[(.39,27),(.43,28),(.59,27),(.62,25.8)],14)
    parent=anchor('Forearm_R' if s<0 else 'Forearm_L',elbow,root)
    axial(ORANGE,elbow,wrist,[(-.1,12),(-.04,22),(.05,25),(.2,24),(.32,21),(.36,24),(.4,23),(.43,19),(.56,21),(.67,17),(.72,20),(.82,17),(.84,20),(.87,16),(.9,12)],14)
    axial(ARM,(x+10*s,y+4,z+8),(x+22*s,y+5,z+12),[(0,18),(.72,18),(1,15)],8,.6)
    axial(BLACK,elbow,wrist,[(.85,14),(.88,15),(1,15),(1.03,13)],14)
    axial(FAB,wrist,grip,[(-.18,12),(.18,13),(.4,12),(.55,18),(.87,18),(1,16)],14)
    axial(RUB,wrist,grip,[(.05,14),(.23,15),(.27,13)],14)
    x,y,z=grip
    roundpanel(RUB,x+4*s,y,z,15,15,18,4)
    roundpanel(ORANGE,x+19*s,y,z-5,2,10,8,1)
    pipe(CYAN,[(x+21*s,y-6,z+7),(x+21*s,y+4,z+6),(x+19*s,y+9,z+2)],1.2)
    for j in range(4):
        z1=z-12+j*8
        pipe(FAB,[(x+10*s,y+10,z1),(x+8*s,y+16,z1),(x-8*s,y+16,z1),(x-11*s,y+9,z1)],4,7)
    pipe(BLACK,[(x+4*s,y-8,z-12),(x-8*s,y-6,z-15),(x-11*s,y+3,z-12)],5,7)

for s in [-1,1]:
    parent=anchor('Leg_R' if s<0 else 'Leg_L',(33*s,0,356),root)
    section='Trousers'
    def leg(m,profiles,n=14,expo=1):
        loft(m,[(z,w,d,s*x,y) for z,w,d,x,y in profiles],n,expo)
    leg(FAB,[(332,20,30,31,0),(350,34,44,33,0),(372,36,47,36,0),(395,35,44,41,1),(425,32,40,46,2),(443,29,36,49,4),(449,30,37,50,6),(463,27,32,51,7),(478,27,30,53,9),(505,24,26,57,8),(520,24,25,60,5)])
    leg(RUB,[(457,27,34,51,6),(464,28,34,52,8),(488,27,32,54,10),(510,26,31,58,7),(521,25,29,60,6)])
    bands(ARM,[(370,37,43,s*36,0,s*60,s*108),(387,38,46,s*39,0,s*48,s*127),(439,34,40,s*47,3,s*48,s*129),(452,31,38,s*50,4,s*74,s*98)],0,0,7,5)
    pipe(CYAN,mirror(s,[(66,36,394),(61,41,431)]),1.35)
    pipe(BLACK,mirror(s,[(29,45,351),(52,46,383),(43,47,402),(36,41,441)]),1)
    pipe(BLACK,mirror(s,[(15,-37,406),(37,-44,411),(66,-31,411)]),2)
    parent=anchor('Shin_R' if s<0 else 'Shin_L',(55*s,9,488),root)
    leg(FAB,[(474,22,23,54,8),(506,23,25,56,5),(520,25,27,60,1),(536,28,32,64,-4),(548,28,33,65,-5),(567,24,28,69,-4),(579,21,25,70,-2),(588,24,26,72,0),(595,23,25,73,0),(601,18,21,73,0),(605,20,24,74,0),(614,17,20,74,0),(622,17,19,74,0)])
    pipe(BLACK,mirror(s,[(79,20,521),(81,24,554),(89,18,577),(89,17,599)]),1)
    section='Knee'
    leg(ARM,[(467,12,10,54,32),(473,19,12,54,36),(488,22,13,56,37),(500,18,12,57,37),(523,12,8,60,33),(529,8,7,60,32)],9,.55)
    trace(SHELL,[(41,47,479),(50,51,493),(62,51,493),(73,46,478),(67,51,507),(63,46,523),(54,46,523)],s,(0,-6,0),1.7)
    trace(ORANGE,[(70,47,496),(78,41,486),(75,43,505),(67,47,515)],s,(0,-6,0))
    trace(BLACK,[(43,46,471),(52,51,481),(60,51,481),(66,47,471),(62,51,484),(50,51,484)],s)
    section='Boot'
    parent=anchor('Foot_R' if s<0 else 'Foot_L',(74*s,0,618),root)
    leg(RUB,[(607,19,26,74,0),(612,20,26,74,0),(633,17,22,75,1),(648,18,23,77,1),(657,20,27,78,3),(671,22,46,80,22),(677,23,54,81,29),(686,23,55,81,29),(695,23,55,81,29)],16,.67)
    leg(BLACK,[(684,24,56,81,29),(688,25,57,81,29),(696,25,57,81,29),(700,24,56,81,29)],16,.6)
    leg(ARM,[(608,20,26,74,0),(612,21,27,74,0),(618,21,27,74,0),(621,20,25,74,0)])
    leg(ARM,[(640,19,24,76,1),(642,20,25,76,1),(651,20,27,77,2),(653,19,26,77,2)])
    pipe(CYAN,mirror(s,[(65,25,617),(75,28,617),(83,25,617)]),1.1)
    for z in [627,647]:
        roundpanel(ORANGE,92*s,7,z,2.4,6,4,1)
    for z,y in [(661,37),(665,45),(668,53)]:
        pipe(ARM,mirror(s,[(68,y,z+3),(76,y+2,z),(90,y+2,z+1)]),1.65)
    roundpanel(ORANGE,83*s,86,694,7,1,3,.5)

# Editable grouped mesh objects. Verify closed topology and normals before export.
for (owner,label),(verts,faces,attrib) in buffers.items():
    name='SM_'+label+('_'+owner.name if owner!=root else '')
    me=bpy.data.meshes.new(name)
    me.from_pydata(verts,[],faces);me.update()
    palette=list(dict.fromkeys(m for m,_ in attrib))
    for p in palette: me.materials.append(mats[p])
    for face,(material,smooth) in zip(me.polygons,attrib):
        face.material_index=palette.index(material);face.use_smooth=smooth
    bm=bmesh.new();bm.from_mesh(me)
    # Keep the borders of the two stitched panels as distinct shells.
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    errors=sum(not e.is_manifold for e in bm.edges)
    if errors:raise ValueError(name+' open edges '+str(errors))
    bm.to_mesh(me);bm.free();me.update()
    obj=bpy.data.objects.new(name,me);geo.objects.link(obj);obj.parent=owner
    print(name,len(me.vertices),'verts')
# Keep the source-sheet guide as a packed, hidden reference.
guides=collection('COL_Reference')
guide=bpy.data.objects.new('Sheet_09',None)
guide.empty_display_type='IMAGE'
guide.data=bpy.data.images.load(str(ROOT/'art/references/object/Gemini_Generated_Image_39e61c4b7e0ceb2b (9).png'))
guide.data.pack()
guide.empty_display_size=1344*S;guide.rotation_euler=(pi/2,0,pi)
guide.location=((220-672)*S,-.5,(700-378)*S)
guides.objects.link(guide);guides.hide_viewport=True;guides.hide_render=True
for o in geo.objects:o.select_set(True)
bpy.context.view_layer.objects.active=root
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_location=(0,0,.93)
            space.region_3d.view_rotation=V((0,-1,0)).to_track_quat('-Z','Y')
            space.region_3d.view_distance=3.1
            space.shading.color_type='MATERIAL'
out=ROOT/'art/blender/Pursuer.blend'
out.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out))
bpy.ops.export_scene.gltf(filepath=str(ROOT/'art/models/Pursuer.glb'),use_selection=True,export_yup=True,export_format='GLB',export_animations=False)
if '--preview' in sys.argv:
    sc.render.engine='CYCLES';sc.cycles.samples=4;sc.cycles.use_denoising=True
    sc.world=bpy.data.worlds.new('Preview');sc.world.color=(.65,.65,.65)
    sc.view_settings.view_transform='Standard'
    bpy.ops.object.camera_add(location=(0,6,.925))
    cam=bpy.context.object;sc.camera=cam
    cam.data.type='ORTHO';cam.data.ortho_scale=2
    cam.rotation_euler=V((0,-1,0)).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='AREA',location=(-2,4,4))
    lamp=bpy.context.object;lamp.data.energy=300;lamp.data.size=3
    lamp.rotation_euler=V((2,-4,-3)).to_track_quat('-Z','Y').to_euler()
    sc.render.resolution_x=480;sc.render.resolution_y=800
    sc.render.filepath=str(Path(tempfile.gettempdir())/'Pursuer-preview.png')
    bpy.ops.render.render(write_still=True)




