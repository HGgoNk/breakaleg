"""Build editable panels and light-weight game meshes from orthographic art.
Coordinates inside each model are measured in its original reference pixels.
Run with Blender -b --factory-startup --python scripts/arms.py
"""
import bpy,bmesh,math
from pathlib import Path
from mathutils import Vector
from math import pi,cos,sin
ROOT=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.length_unit='METERS'
bpy.context.preferences.filepaths.save_version=0
models=[]
objects=[]
sides=(-1,1)
def rgb(c):
    return tuple(((int(c[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
colors=dict(black='15161B',dark='272933',mid='3C404C',silver='677380',slate='405473',navy='32425C',red='E03021',deep='AE2417',salmon='FF5F41',gold='F4AF27',ochre='AD6918',orange='FF7921',ivory='EEF4FA',aqua='499EAD',teal='257585',lamp='63FFF4',dot='FFB053')
mats={}
for key,col in colors.items():
    m=bpy.data.materials.new(key)
    m.diffuse_color=rgb(col)
    mats[key]=m
refs=bpy.data.collections.new("COL_Reference")
scene.collection.children.link(refs)
refs.hide_render=True
refs.hide_viewport=True
def begin(name,index,x,y,scale,offset):
    global origin,S,axis,col,objects
    S=scale
    axis=index!=0
    origin=(x,y)
    col=bpy.data.collections.new('COL_'+name)
    scene.collection.children.link(col)
    objects=[]
    models.append((name,objects,offset))
    if index or name=='Ammo0':
        img=bpy.data.images.load(str(next((ROOT/'art/references/object').glob(('*b7e0ceb2b (%d).png'%index) if index else '*534483.png'))))
        img.pack()
        ref=bpy.data.objects.new('REF_'+name,None)
        ref.empty_display_type='IMAGE'
        ref.data=img
        ref.empty_display_size=1344*S
        ref.rotation_euler=(pi/2,0,-pi/2 if axis else 0)
        ref.location=point(672,378,-100)+Vector(offset)
        ref.color[3]=.6
        refs.objects.link(ref)
def point(x,y,w):
    a,b=origin
    return Vector((w,a-x,b-y) if axis else (x-a,w,b-y))*S
def build(key,verts,faces,b=1,label='Panel'):
    bm=bmesh.new()
    v=[bm.verts.new(p) for p in verts]
    for f in faces:bm.faces.new([v[j] for j in f])
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(edge.is_manifold for edge in bm.edges),label
    name='SM_'+col.name[4:]+'_'+label
    mesh=bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats[key])
    o=bpy.data.objects.new(name,mesh)
    col.objects.link(o)
    if b:
        mod=o.modifiers.new('Chamfer','BEVEL')
        mod.width=S*b
        mod.segments=1
        mod.limit_method='ANGLE'
        mod.angle_limit=.53
    objects.append(o)
def sweep(c,p0,p1,b=1,n='Panel'):
    l=len(p0)
    f=[list(range(l)),list(range(l,l*2))]+[(i,(i+1)%l,(i+1)%l+l,i+l) for i in range(l)]
    build(c,p0+p1,f,b,n)
def outline(p):
    return list(zip(*[iter(p)]*2))
def poly(c,p,w,b=1,n='Panel',d=0):
    p=outline(p)
    sweep(c,[point(x,y,d-w) for x,y in p],[point(x,y,d+w) for x,y in p],b,n)
def plate(c,p,w,b=.55,n='Inlay',ss=sides,t=2):
    for s in ss:poly(c,p,t/2,b,n,s*w)
def rect(x,y,X,Y):return [x,y,X,y,X,Y,x,Y]
def box(c,x,y,X,Y,w,b=1,n='Block',d=0):
    poly(c,rect(x,y,X,Y),w,b,n,d)
def rib(c,x,y,X,Y,w,b=1,ss=sides):
    plate(c,rect(x,y,X,Y),w,b,'Trim',ss)
def octagon(z,w,h,r):
    return [(-w+r,z-h),(w-r,z-h),(w,z-h+r),(w,z+h-r),(w-r,z+h),(-w+r,z+h),(-w,z+h-r),(-w,z-h+r)]
def cross(c,x,X,y,w,h,r,b=1,n='Casing'):
    p=octagon(y,w,h,r)
    sweep(c,[point(x,z,u) for u,z in p],[point(X,z,u) for u,z in p],b,n)
def roundset(x,y,w,r,N):
    return [point(x,y+sin((i+.5)*2*pi/N)*r,w+cos((i+.5)*2*pi/N)*r) for i in range(N)]
def cyl(c,x,X,y,r,b=1,N=16):
    sweep(c,roundset(x,y,0,r,N),roundset(X,y,0,r,N),b,'Sleeve')
def bolts(x,y,w,r=4):
    for s in sides:
        for color,rad,add in [('black',r,0),('silver',r*.64,1),('dark',r*.42,2)]:
            def disk(d):
                return [point(x+rad*cos(i*pi/4),y+rad*sin(i*pi/4),s*(w+d)) for i in range(8)]
            sweep(color,disk(add-.35),disk(add+1),0,'Fastener')
def vector():
    begin('Vector',4,477,384,.00140,(-.61,-.18,1.18))
    # Trigger loop and angled grip
    poly('dark',[370,331,449,336,459,381,442,392,431,395,390,395,376,384,380,374,394,387,431,387,445,378,431,349,375,346],8,1)
    poly('orange',[410,344,424,344,429,360,425,374,418,383,413,381,419,369,418,356],5,1)
    poly('dark',[437,329,510,325,509,333,497,343,495,359,536,434,533,445,480,464,473,459,477,449,449,386,442,356,426,349],18,4,'Grip')
    plate('mid',[452,363,483,356,525,436,485,452],18,.65)
    for j in range(6):
        x,y=466+5*j,386+10*j
        plate('black',[x,y,x+27,y-15,x+29,y-11,x+2,y+4],19)
    # Fore-end, magazine & receiver
    poly('dark',[335,360,378,369,356,531,311,531],15,3,'Magazine')
    poly('orange',[311,522,356,519,355,534,311,534],17,2)
    plate('black',[344,398,354,392,360,397,347,497,330,508],15)
    plate('lamp',[347,431,352,429,346,473,341,469],16)
    poly('dark',[231,307,496,305,525,323,508,334,474,334,469,353,391,353,382,360,380,391,365,392,354,379,325,381,328,363,280,363,274,369,243,369,231,347],21,3)
    poly('red',[225,286,234,265,514,264,531,275,527,322,440,322,430,326,360,323,355,333,344,333,334,344,313,343,306,330,246,331,234,354,223,338,223,326,232,322,232,294],28,5,'ScarletShell')
    plate('deep',[365,265,513,265,522,276,520,320,438,320,424,326,358,320,358,287,369,275],28)
    plate('red',[367,266,512,265,519,275,519,309,468,309,442,315,436,321,361,319,362,287,372,276],29)
    plate('salmon',[238,266,356,266,363,273,358,287,232,286],28)
    plate('black',[258,299,349,299,338,314,264,314],28)
    plate('lamp',[263,304,339,304,334,310,266,310],29)
    plate('black',[456,311,464,305,516,305,516,312],30)
    rib('lamp',464,307,513,310,31,.35)
    plate('black',[233,355,245,329,307,329,312,344,303,356],22)
    for i in range(4):
        x=242+i*14
        plate('mid',[x,350,x+12,335,x+20,335,x+8,350],23)
    for i in range(3):
        x=467+i*13
        plate('dark',[x,294,x+12,280,x+20,280,x+8,294],30)
    plate('lamp',[244,359,279,359,275,364,247,364],21)
    plate('orange',[304,355,310,346,327,346,324,355],22)
    plate('dark',[364,296,423,296,423,317,364,317],30,1,'Port',t=4)
    rib('orange',397,299,419,313,32)
    plate('orange',[441,342,451,334,462,330,464,333,454,339,449,347,444,348],22)
    for x,y,w in [(248,283,28),(367,333,22),(538,292,20),(538,315,20),(628,373,18)]:bolts(x,y,w,5)
    cyl('black',184,245,308,15)
    cyl('mid',184,218,308,17,2)
    cyl('orange',216,223,308,17)
    cyl('black',183,185,308,11)
    for y in [298,308,316]:rib('black',189,y-2,210,y+2,15)
    # Folding stock, two open apertures
    cross('dark',525,551,304,20,27,5,2)
    poly('mid',[548,287,572,277,640,270,652,282,652,377,644,390,605,390,573,339,553,325,549,325,549,313,566,313,574,322,610,376,625,376,633,367,634,296,625,285,581,289,570,299,548,302],17,3,'Brace')
    poly('dark',[562,296,574,292,571,312,626,354,636,345,636,365,620,380,615,376,614,360,553,316,567,316,567,305,557,304],14,2)
    plate('orange',[639,284,644,289,644,369,639,376],17)
    for y in range(289,372,8):box('black',649,y,653,y+4,14,.6)
    box('dark',245,258,505,265,16)
    for x in range(283,461,19):box('mid',x,255,x+9,261,15,.6)
    for x in [244,463]:
        cross('dark',x,x+39,259,18,7,3)
        for s in sides:poly('mid',[x+3,254,x+16,230,x+27,230,x+31,254],2,1,'Sight',10*s)
        plate('lamp',[x+14,248,x+18,235,x+21,235,x+18,248],12,.35)
    box('orange',263,237,267,254,2,.6)

def scatter():
    begin('Scatter',5,508,420,.00192,(-.61,-.18,.72))
    poly('mid',[405,375,425,402,435,416,473,416,491,406,489,395,471,408,440,408,423,378],8)
    poly('dark',[454,380,468,382,469,395,462,404,456,405,460,393],5)
    poly('mid',[469,369,530,371,519,389,519,398,547,452,504,469,499,462,502,455],15,3,'Grip')
    plate('dark',[480,389,491,390,519,461,504,467,506,452],15)
    cyl('mid',189,419,337,17)
    cyl('black',188,190,337,12)
    cross('dark',189,410,375,20,17,6)
    cross('orange',202,226,354,25,36,11,2)
    cross('mid',201,393,316,12,5,2)
    poly('mid',[204,312,206,301,221,301,229,312],11)
    poly('dark',[235,390,246,353,349,353,365,369,357,403,246,403],24,3,'Slide')
    for i in range(6):
        x=251+i*16
        plate('black',[x-2,398,x+4,362,x+13,362,x+7,398],24)
        plate('silver',[x,396,x+6,364,x+11,364,x+5,396],25)
    poly('mid',[508,335,599,335,633,320,653,326,651,417,633,421,549,378,510,378],20,3,'Stock')
    plate('dark',[531,366,568,366,634,398,634,421,549,378,522,378],20)
    poly('orange',[634,321,642,324,642,419,634,421],21)
    poly('dark',[642,324,653,326,651,417,642,419],21)
    poly('mid',[456,307,467,296,480,296,487,289,501,289,510,306],12)
    poly('gold',[357,339,396,302,515,302,560,345,525,378,387,378],31,6,'AmberShell')
    plate('ochre',[362,340,392,369,532,369,525,378,387,378],31.2)
    plate('dark',[401,340,418,322,495,322,513,340],31,.65,'Sight',[-1])
    plate('lamp',[417,334,424,328,490,328,497,334],32,.6,'Lume',[-1])
    plate('dark',[403,324,457,324,463,330,502,330,502,339,463,339,456,345,403,345],31,.6,'Port',[1])
    for x,y in [(393,361),(525,361),(521,325)]:bolts(x,y,31)
def rail():
    begin('Rail',6,493,425,.00179,(-.61,-.18,.29))
    poly('navy',[516,348,600,348,632,332,651,338,651,433,631,437,547,393,510,393,510,373,566,373,629,400,629,349,601,360,518,360],18,2,'Brace')
    poly('dark',[632,332,651,338,651,433,631,437],19)
    plate('orange',[635,335,642,336,642,433,635,435],19)
    plate('dark',[516,385,562,383,632,415,631,437,547,393,516,393],18)
    poly('mid',[476,388,522,388,503,450,461,450],14,2,'Grip')
    plate('silver',[465,444,475,411,481,409,471,441],14)
    poly('navy',[176,347,315,347,376,330,521,317,551,358,521,393,516,401,322,401,293,386,206,386,206,381,176,381],25,3)
    poly('ivory',[194,342,298,342,361,322,522,322,548,358,426,358,383,344,314,358,192,358],26,3,'PearlShell')
    cross('orange',192,203,350,26.8,8.6,3)
    poly('aqua',[360,323,385,298,478,298,498,323],18,2,'Bridge')
    plate('teal',[378,315,389,305,470,305,479,315],18)
    plate('lamp',[383,313,391,307,468,307,475,313],19)
    plate('dark',[185,361,313,361,383,344,426,358,543,358,526,372,423,372,371,390,313,373,185,373],25)
    plate('aqua',[207,376,314,376,371,389,424,373,509,373,478,401,321,401,293,386,207,386],25)
    plate('teal',[303,385,327,393,486,393,477,401,321,401],26)
    plate('lamp',[186,363,312,363,365,353,412,366,364,379,312,369,186,369],26)
    plate('ivory',[321,366,366,357,395,366,365,375],27)
    plate('navy',[416,401,433,381,499,381,498,383,434,383,419,401],26)
    for i in range(4):
        x=433+i*17
        plate('navy',[x,331,x+8,331,x+19,349,x+11,349],26)
    cyl('mid',175,180,366,17)
    cyl('teal',174,177,366,12)
    cyl('lamp',173,175,366,8)
def launcher():
    begin('Launcher',7,451,467,.00224,(-.61,-.18,-.24))
    # The large blue tube has octagonal layered collars
    cyl('black',207,648,378,55,2)
    cross('slate',220,620,378,65,63,42,2)
    cyl('mid',206,231,378,58,1)
    cyl('black',205,208,378,46,1)
    cyl('dark',204,206,378,40,.5)
    cyl('black',203,205,378,38,.4)
    for x in [282,516]:
        cross('orange',x,x+34,378,67,65,42,1.4)
    for p in [[217,314,231,302,249,302,258,314,267,314,277,340,234,340,234,414,277,414,269,441,257,441,245,451,229,451,216,442],
              [316,315,361,315,390,339,331,339],
              [317,439,334,418,386,418,407,394,460,394,490,327,512,327,511,411,494,428,422,428,397,448,330,448],
              [565,320,621,320,621,441,611,441,603,432,567,432,573,398,598,349,570,337]]:
        plate('navy',p,62,2,'Armor',t=9)
    for y in [326,419]:
        plate('black',[238,y,261,y,266,y+11,241,y+11],67)
        for x in [223,230]:plate('lamp',[x,y-2,x+2,y-2,x+5,y+14,x+2,y+14],67)
    plate('mid',[399,364,479,364,461,394,378,394],65,1,'HeatShield',t=4)
    for x in [423,435,447]:plate('black',[x,387,x+11,369,x+17,369,x+6,387],67)
    for x in [327,339,351]:plate('black',[x,325,x+5,325,x+14,335,x+9,335],67)
    plate('lamp',[573,400,597,348,601,348,577,400],67)
    plate('orange',[587,400,592,391,610,391,607,400],67)
    plate('orange',[461,430,464,424,484,424,482,430],67)
    rib('lamp',344,429,384,433,67)
    rib('lamp',417,346,462,350,66)
    for x,y in [(361,405),(432,428),(497,415),(486,325),(502,325)]:bolts(x,y,67)
    cross('mid',620,653,378,44,73,20,5,'Butt')
    cross('black',652,655,378,29,57,13,1)
    for y in range(333,429,11):cross('mid',654,658,y,22,3,2)
    for y in range(321,427,14):
        plate('black',[628,y,642,y+6,653,y+6,653,y+10,642,y+10,628,y+4],44)
    poly('mid',[303,443,331,445,346,489,435,489,450,436,471,436,454,494,434,513,337,513,324,501],16,3,'Guard')
    poly('orange',[428,438,449,438,443,467,430,467,436,452],7)
    poly('dark',[288,438,421,438,406,451,297,451],18,2)
    for x in range(354,418,13):cross('dark',x,x+12,494,19,8,3)
    for y in range(456,499,10):box('black',308+(y-456)*.37,y,324+(y-456)*.37,y+4,17,.8)
    bolts(431,502,16)
    poly('slate',[325,314,343,290,376,279,467,279,478,284,511,321,481,321,465,301,451,298,373,298,357,304,349,314],16,2,'CarryHandle')
    for x in range(390,455,13):cross('dark',x,x+12,298,17,7,3)
    rib('lamp',405,284,450,289,16)

def case(i):
    begin('Ammo'+str(i),0,220,510,.001975,(.26,0,.84-i*.535))
    trim=['red','gold','teal','navy'][i]
    box('mid',56,346,384,505,102,14,'Case')
    box('dark',67,357,373,491,106,8)
    poly('mid',[79,359,366,359,366,458,347,478,246,478,238,465,201,465,191,478,95,478,79,461],107,4)
    box('mid',52,357,389,391,106,7,'Seal')
    box(trim,51,332,389,360,106,4,'TypeStripe')
    box('dark',52,304,389,332,105,10,'Cover')
    poly('dark',[141,307,141,287,163,268,276,268,297,287,297,307,274,307,274,293,267,286,172,286,164,294,164,307],14,3,'Handle')
    box('orange',172,265,267,287,15,4,'HandleWrap')
    for x in range(184,253,10):plate('ochre',[x,272,x+5,272,x+11,280,x+6,280],15)
    for flip in [False,True]:
        def p(a):return [440-k if flip and i%2==0 else k for i,k in enumerate(a)]
        x=309 if flip else 131
        for arr,w,c in [
            ([52,490,52,452,69,449,83,459,140,459,157,480,139,510,65,510],105,'dark'),
            ([52,452,69,449,83,459,140,459,157,480,146,491,53,491],107,'mid'),
            ([55,454,66,454,77,464,73,472,65,464,55,464],109,'orange'),
            ([105,360,116,348,145,348,156,360,155,404,144,420,117,420,104,404],108,'black')]:
            poly(c,p(arr),3,1.5,'Protector',-w)
        poly('orange',p([111,356,116,352,146,352,150,357,148,401,142,410,119,410,112,403]),4,2,'Latch',-112)
        box('black',x-12,353,x+12,376,4,1,'Hinge',-116)
        box('silver',x-10,354,x+10,366,4,2,'Hinge',-118)
        box('ochre',x-10,389,x+10,402,3,1,'Latch',-116)
        box('orange',x-8,391,x+8,400,2,1,'Latch',-119)
        plate('lamp',p(rect(91,471,127,475)),111,.5,'LED',[-1])
        poly('mid',p([52,451,69,449,84,462,116,462,117,506,66,510,52,490]),102,6,'Bumper')
        box('dark',x-20,337,x+20,386,5,3,'Hinge',108)
        box('mid',x-19,353,x+19,368,6,3,'Hinge',113)
    plate('dark',[161,399,175,385,265,385,279,399,279,450,265,464,175,464,161,450],108,1,'Badge',[-1])
    plate('lamp',[186,366,253,366,250,370,189,370],109,.5,'LED',[-1])
    for j in range([3,2,1,4][i]):
        x=220+(j-([3,2,1,4][i]-1)*.5)*18
        plate('ivory',[x-5,442,x-5,417,x-3,410,x-3,406,x,394,x+3,406,x+3,411,x+5,417,x+5,442],109,.5,'Symbol',[-1])
        rib('ivory',x-5,445,x+5,449,109,.45,[-1])

def vertex_material(name,glow):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree
    v=t.nodes.new('ShaderNodeVertexColor')
    v.layer_name='Color'
    bsdf=t.nodes.get('Principled BSDF')
    t.links.new(v.outputs['Color'],bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value=.48
    bsdf.inputs['Metallic'].default_value=.12
    if glow:
        bsdf.inputs['Emission Color'].default_value=rgb(colors['lamp'])
        bsdf.inputs['Emission Strength'].default_value=.55
    return m
def export():
    mats2=[vertex_material('Satin',False),vertex_material('Luminescent',True)]
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    for name,objs,offset in models:
        points=[];faces=[];faceColors=[];matidx=[]
        for obj in objs:
            ev=obj.evaluated_get(dg)
            m=ev.to_mesh()
            m.calc_loop_triangles()
            a=len(points)
            points.extend(v.co[:] for v in m.vertices)
            for tri in m.loop_triangles:
                if tri.area<1e-12:continue
                faces.append(tuple(a+i for i in tri.vertices))
                mat=m.materials[0]
                faceColors.append(tuple(mat.diffuse_color))
                matidx.append(int(mat.name=='lamp'))
            ev.to_mesh_clear()
        mesh=bpy.data.meshes.new('SM_'+name)
        mesh.from_pydata(points,[],faces)
        mesh.validate()
        mesh.update()
        for material in mats2:mesh.materials.append(material)
        attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
        for poly,color,idx in zip(mesh.polygons,faceColors,matidx):
            poly.material_index=idx
            for loop in poly.loop_indices:attr.data[loop].color=color
        obj=bpy.data.objects.new('SM_'+name,mesh)
        scene.collection.objects.link(obj)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        dst=ROOT/'art/models'/(name+'.glb')
        bpy.ops.export_scene.gltf(filepath=str(dst),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_texcoords=False,export_vertex_color='ACTIVE')
        print('EXPORTED',name,len(faces),dst.stat().st_size)
        bpy.data.objects.remove(obj,do_unlink=True)
        bpy.data.meshes.remove(mesh)
        for src in objs:src.location=offset
    for screen in bpy.data.screens:
        for a in screen.areas:
            if a.type=='VIEW_3D':
                sp=a.spaces.active
                sp.shading.color_type='MATERIAL'
                sp.shading.light='STUDIO'
                sp.shading.show_cavity=True
                sp.region_3d.view_distance=2.6
                sp.region_3d.view_location=(0,0,.52)
                sp.region_3d.view_rotation=Vector((1,-.55,-.28)).to_track_quat('-Z','Y')
                sp.region_3d.view_perspective='ORTHO'
    (ROOT/'art/blender').mkdir(exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/blender/Arms.blend'),compress=True)

vector()
scatter()
rail()
launcher()
for j in range(4):case(j)
export()

