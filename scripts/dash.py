"""Blender 5.3 dashboard. Front elevations traced in source pixel space from object sheet 8.
blender -b --factory-startup --python scripts/dash.py
"""
from pathlib import Path
import bpy,bmesh,math,sys
from mathutils import Vector
from math import sin,cos,pi
base=Path(__file__).resolve().parents[1]
(base/'art/blender').mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
def coll(name):
    c=bpy.data.collections.new(name); scene.collection.children.link(c)
    return c
dash,steer,ref=map(coll,('COL_Dashboard','COL_Steering','COL_Reference'))
def color(hex):
    return tuple((int(hex[i:i+2],16)/255)**2.2 for i in [0,2,4])+(1,)
def mat(name,hex,metal=0,r=.44,emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    node=m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=m.diffuse_color=color(hex)
    node.inputs['Roughness'].default_value=r
    node.inputs['Metallic'].default_value=metal
    if emit:
        node.inputs['Emission Color'].default_value=color(hex)
        node.inputs['Emission Strength'].default_value=emit
    return m
trim=mat('Lacquer','f33721',.26,.27)
leather=mat('Black leather','241f22',0,.57)
dark=mat('Anthracite','29272b',.06)
top=mat('Graphite','48464c',.14)
gunmetal=mat('Satin titanium','5b5b61',.45,.32)
nickel=mat('Brushed aluminium','878589',.52)
black=mat('Recess','0b0a0e',0,.67)
glass=mat('Instrument glass','0c2629',.27,.21)
mint=mat('Phosphor','62efd9',0,.34,.88)
amber=mat('Marker','ff851b',.12,.33,.36)
inwheel=False
def mesh(name,points,faces,m,b=0,seg=2,smooth=False):
    data=bpy.data.meshes.new('SM_'+name)
    data.from_pydata(points,[],faces)
    bm=bmesh.new();bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),name
    bm.to_mesh(data);bm.free();data.update()
    data.materials.append(m)
    if smooth:
        for p in data.polygons:p.use_smooth=True
    o=bpy.data.objects.new('SM_'+name,data)
    (steer if inwheel else dash).objects.link(o)
    if b:
        bevel=o.modifiers.new('Edge break','BEVEL')
        bevel.width=b;bevel.segments=seg;bevel.harden_normals=True
        bevel.limit_method='ANGLE';bevel.angle_limit=.53
        wn=o.modifiers.new('Face highlights','WEIGHTED_NORMAL');wn.keep_sharp=True
    return o
def screen(x,y,d):
    if inwheel:
        h=(400-y)*.0026
        return ((x-157)*.00262,.56+d+h*.26,-.329+h-d*.26)
    return ((x-157)*.00348,.749+d,-.301+(367-y)*.0031)
def prism(name,outline,d,t,m,b=.002,seg=2,shear=0):
    n=len(outline)
    pts=[screen(x,y,a+shear*(y-367)) for a in [d,d+t] for x,y in outline]
    faces=[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    return mesh(name,pts,faces,m,b,seg)
def rect(name,x1,y1,x2,y2,d,t,m,b=.002,seg=2):
    return prism(name,[(x1,y1),(x2,y1),(x2,y2),(x1,y2)],d,t,m,b,seg)
def rect3(name,x,y,z,a,b,c,m,r=.003):
    return mesh(name,[(x+i*a*.5,y+j*b*.5,z+k*c*.5) for i in [-1,1] for j in [-1,1] for k in [-1,1]],
             [(0,1,3,2),(4,5,7,6),(0,1,5,4),(2,3,7,6),(0,2,6,4),(1,3,7,5)],m,r)
def rod(name,a,b,w,h,m,r):
    a=Vector(a);b=Vector(b)
    o=rect3(name,0,0,0,w,h,(b-a).length,m,r)
    o.location=(a+b)*.5;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o
# Instrument-panel outline in image pixels.
prism('Carrier',[(26,390),(38,357),(51,332),(128,320),(372,320),(500,332),(523,356),(533,391),(514,434),(489,442),(348,452),(338,462),(258,462),(247,451),(55,436),(43,430)],.036,.259,dark,.019,3)
prism('Dashboard top',[(35,362),(50,330),(91,317),(220,313),(330,314),(451,318),(505,331),(525,362),(492,363),(472,365),(389,365),(373,370),(65,369)],.006,.304,top,.014,3)
prism('Passenger airbag',[(353,318),(450,322),(483,346),(371,345)],.003,.014,dark,.005)
prism('Upper lip',[(34,360),(39,347),(94,345),(228,340),(374,340),(387,353),(480,352),(472,360),(388,360),(374,364),(243,366),(230,362)],-.008,.04,gunmetal,.006)
prism('Passenger fascia',[(342,364),(374,363),(390,357),(485,357),(446,392),(346,392)],-.016,.066,dark,.005)
prism('Passenger DRL recess',[(386,363),(391,357),(473,357),(469,363)],-.019,.007,black,.002)
prism('Passenger DRL',[(392,362),(395,359.5),(466,359.5),(463,362)],-.021,.003,mint,.0006,1)
prism('Door-to-door belt',[(34,364),(87,364),(100,388),(441,388),(474,360),(524,360),(533,392),(528,402),(36,402),(25,391)],-.024,.069,trim,.006,3)
rect('Belt split',35,399,525,401,-.026,.004,dark,.0007,1)
prism('Glovebox reveal',[(375,405),(500,405),(490,442),(362,449)],.023,.021,black,.004)
prism('Glovebox lid',[(377,407),(498,407),(488,440),(365,447)],.018,.026,dark,.005)
prism('Handle pocket',[(413,414),(449,414),(442,425),(418,425)],.014,.012,black,.004)
rect('Handle',417,414,445,416,.011,.005,gunmetal,.001)
# Vents with individual airfoils and sliders.
for i,(l,r,k) in enumerate([(39,76,-6),(246,299,0),(301,353,0),(481,521,-6)]):
    if i==3:k=-7
    def outline(t):
        return [(l+t,367+t),(r-t,367+t),(r-t-k,392-t),(l+t+k,392-t)]
    prism('Vent frame',outline(-1),-.032,.046,gunmetal,.004)
    prism('Vent bezel',outline(0),-.035,.009,black,.002)
    for j in range(4):
        y=370+5.3*j
        rect('Airfoil',l+k*j/4+1,y,r-k*j/4-1,y+1.7,-.038,.005,top,.0008,1)
    c=(l+r)/2
    rect('Vent switch',c-8,378,c+8,382,-.044,.011,dark,.002)
    rect('Copper indicator',c-7,379,c+7,381,-.046,.004,amber,.0007)
prism('Defrost duct',[(232,314),(332,314),(354,343),(251,343)],-.014,.03,gunmetal,.004)
prism('Defrost grille',[(243,318),(326,318),(342,339),(258,339)],-.016,.012,black,.002)
for j in range(5):
    rect('Defrost fin',245+j*3,319+j*4,327+j*3,320.8+j*4,-.019,.004,top,.0006,1)
for x in [235,335]:
    prism('Ambient pipe',[(x,318),(x+2,318),(x+17,339),(x+15,339)],-.021,.011,mint,.001)
prism('Hood shell',[(69,366),(101,322),(112,316),(222,313),(247,346),(248,366),(230,387),(88,387)],-.044,.19,dark,.015,3)
prism('Hood lip',[(72,365),(102,324),(112,319),(199,317),(211,320),(247,353),(245,365),(207,333),(116,332),(82,366)],-.061,.059,gunmetal,.007,3)
prism('Dial bezel',[(89,377),(109,346),(120,343),(196,343),(207,348),(225,378),(222,388),(94,388)],-.048,.023,black,.008)
prism('Cluster',[(99,374),(112,352),(119,349),(196,349),(203,351),(217,376),(211,383),(104,383)],-.051,.014,glass,.004)
for x in [112,191]:
    for j in range(3):
        rect('Cluster LED',x,363+j*5,x+11,365+j*5,-.053,.004,mint,.0009)
prism('Centre stack',[(241,403),(358,403),(344,454),(337,462),(258,462),(251,456)],-.032,.066,dark,.007)
prism('AC bezel',[(249,403),(351,403),(337,450),(264,450)],-.039,.02,gunmetal,.006)
prism('AC panel',[(253,404),(347,404),(336,447),(265,447)],-.043,.012,black,.003)
prism('AC glass',[(258,407),(342,407),(335,431),(265,431)],-.045,.012,glass,.003)
for i in range(7):
    rect('Fan meter',282+4.6*i,424-i*1.6,285+4.6*i,427,-.048,.006,mint,.0006,1)
for i in [266,322]:
    for j in [412,424]:rect('Fan LED',i,j,i+10,j+1.5,-.048,.005,mint,.0006,1)
for i in range(4):
    x=264+18.5*i
    rect('Climate switch',x,435,x+15,445,-.052,.016,nickel if i<3 else amber,.004)
    rect('Switch glint',x+2,437,x+13,438,-.053,.003,gunmetal if i<3 else trim,.0004)
# Foot well and door sills, allowing rear and side camera angles.
rect3('Carpet',.432,-.237,-.971,1.878,2.42,.07,leather,.01)
rect3('Footwell',.432,.896,-.748,1.871,.14,.615,black,.018)
rect3('Toe board',.432,.803,-.613,1.866,.135,.244,leather,.014)
rect3('Roof lining',.432,-.257,.505,1.805,1.592,.1,dark,.025)
for x in [-.475,1.34]:
    s=1 if x<0 else -1
    rect3('Door',x,-.24,-.67,.075,2.24,.66,dark,.014)
    rect3('Sill',x,-.24,-.349,.093,2.24,.042,top,.009)
    rect3('Door belt',x+s*.039,-.24,-.4,.014,2.19,.034,trim,.005)
    rod('A pillar',(x,.824,-.349),(x+.056*s,.367,.479),.061,.055,dark,.012)
    rod('A edge',(x+s*.023,.787,-.328),(x+.081*s,.323,.473),.009,.009,gunmetal,.003)
    rod('B pillar',(x,-.45,-.335),(x+s*.051,-.49,.479),.084,.08,leather,.012)
    rod('C pillar',(x,-1.33,-.34),(x+.107*s,-.95,.479),.114,.126,dark,.014)
    rod('Head liner',(x+s*.05,.375,.461),(x+s*.10,-.984,.461),.112,.067,dark,.011)
rect3('Shelf',.432,-1.305,-.487,1.868,.204,.504,dark,.028)
rect3('Rear cross member',.432,-.971,.465,1.792,.106,.102,leather,.02)
rod('Column',(0,.587,-.343),(0,.838,-.469),.1,.099,leather,.024)
for s in [-1,1]:
    rod('Stalk',(s*.06,.651,-.358),(s*.208,.625,-.315),.02,.021,dark,.004)
    rod('Thumb switch',(s*.184,.625,-.321),(s*.231,.617,-.314),.03,.032,leather,.006)
inwheel=True
# Continuous D-shaped steering wheel hoop swept along a periodic spline.
path=[(157,335),(194,336),(209,342),(223,362),(231,390),(231,413),(225,435),(207,459),(192,466),(157,466),(122,466),(107,459),(89,435),(83,413),(83,390),(91,362),(105,342),(120,336)]
curve=[]
for j in range(len(path)):
    a,b,c,d=[Vector(path[k%len(path)]) for k in range(j-1,j+3)]
    for h in range(4):
        t=h/4
        curve.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
def hoop(name,curve,width,m,cap):
    count=len(curve)
    pts=[];faces=[]; sides=12
    for i,p in enumerate(curve):
        diff=(curve[min(i+1,count-1) if cap else (i+1)%count]-curve[max(0,i-1) if cap else i-1]).normalized()
        r=width+max(0,1-abs(p.y-400)/45)*1.45
        for j in range(sides):
            a=2*pi*j/sides
            pts.append(screen(p.x+diff.y*r*cos(a),p.y-diff.x*r*cos(a),r*.00267*sin(a)))
            v=i*sides+j;u=i*sides+(j+1)%sides
            if not cap or i<count-1:faces.append((v,u,(u+sides)%(sides*count),(v+sides)%(sides*count)))
    if cap:
        faces.extend([tuple(range(sides)),tuple(range(sides*(count-1),sides*count))])
    mesh(name,pts,faces,m,0,smooth=True)
hoop('Wheel rim',curve,8.4,leather,False)
hoop('Top marker',[Vector((x,335)) for x in [154,160]],9.15,amber,True)
prism('Lower spoke',[(122,404),(192,404),(176,462),(138,462)],-.004,.042,leather,.007)
prism('Lower insert',[(134,422),(180,422),(172,455),(143,455)],-.009,.03,gunmetal,.005)
prism('Spoke cutout',[(140,425),(175,425),(169,444),(145,444)],-.014,.014,black,.002)
rect('Steering strip',145,456,170,458,-.023,.01,mint,.001)
for s in [-1,1]:
    def wing(points):return [(157+s*(x-157),y) for x,y in points]
    prism('Switch arm',wing([(178,390),(230,398),(230,417),(178,424)]),-.016,.049,gunmetal,.007,3)
    prism('Button recess',wing([(194,396),(219,400),(223,414),(186,416)]),-.022,.022,black,.004)
    for j in [0,1]:
        x=157+s*(51-j*2)
        rect('Steering button',x-9-j*2,399+8*j,x+9+j*2,406+8*j,-.024,.009,top,.002)
        rect('Button light',x-6-j*2,401+8*j,x+6+j*2,403+8*j,-.026,.004,amber,.001)
prism('Wheel hub',[(115,397),(133,381),(182,381),(199,397),(182,429),(133,429)],-.035,.064,dark,.012,3)
prism('Horn surround',[(121,397),(135,381),(180,381),(194,397),(179,422),(135,422)],-.038,.024,gunmetal,.009,3)
prism('Horn pad',[(126,399),(138,388),(177,388),(188,399),(176,420),(138,420)],-.041,.022,top,.007,3)
# Gloves close around the 10 and 2 o'clock sections of the rim. All
# geometry here shares the steering pivot, with the cuff running out
# of the camera view even at maximum steering lock.
suede=mat('Glove suede','32323a',0,.69)
flex=mat('Glove stretch panels','191920',0,.73)
kevlar=mat('Knuckle guards','514e52',.14,.46)
cloth=mat('Player twill','18abc3',0,.65)
patch=mat('Reflective seam','d4d4cb',.13,.43)
for s in [-1,1]:
    side='L' if s<0 else 'R'
    def tube(name,rows,m,n=10):
        # Row tuples in millimetres: centerline + two cross section radii.
        xyz=[Vector(row[:3]) for row in rows]
        vertices=[];faces=[];axis=None
        for j,(_,_,_,rx,ry) in enumerate(rows):
            t=(xyz[min(j+1,len(rows)-1)]-xyz[max(j-1,0)]).normalized()
            if axis is None:
                axis=Vector((0,0,1)) if abs(t.z)<.85 else Vector((1,0,0))
            axis=(axis-t*axis.dot(t)).normalized()
            v=t.cross(axis)
            for k in range(n):
                a=k*2*pi/n
                p=xyz[j]+axis*(rx*cos(a))+v*(ry*sin(a))
                vertices.append((p.x*.001*s,p.y*.001,p.z*.001))
                if j:
                    i=j*n+k;u=j*n+(k+1)%n
                    faces.append((i-n,u-n,u,i))
        end=len(vertices)-n
        faces.extend([tuple(range(n)),tuple(range(end,end+n))])
        mesh(side+' '+name,vertices,faces,m,smooth=True)
    tube('Palm',[(195,585,-257,27,14),(201,576,-259,40,24),(205,555,-264,46,27),
                 (209,535,-267,43,27),(218,511,-275,38,28),(221,488,-286,33,31)],suede,14)
    # Four separate fingers follow the wheel curve and hook behind the rim.
    for i,(x,y,z,r) in enumerate([(164,584,-223,11.2),(173,580,-244,11.5),
                                  (181,574,-265,11),(187,568,-284,9.6)]):
        def local(rows):
            return [(x+dx,y+dy,z+dz,a*r,b*r) for dx,dy,dz,a,b in rows]
        tube('Finger %i'%i,local([(38,-36,-14,.8,.8),(38,-17,-10,1.15,1.3),
             (36,1,-6,1.08,1.25),(31,14,-4,1,1.13),(19,26,-1,.94,1),
             (4,33,4,.89,.93),(-11,30,6,.86,.9),(-22,21,8,.8,.89),
             (-26,13,10,.77,.81),(-27,10,11,.52,.52)]),flex)
        tube('Knuckle %i'%i,local([(34,-30,-9,.6,.79),(37,-23,-7,.96,1.17),
             (38,-12,-5,1,1.19),(35,1,-3,.85,1.08),(30,12,-1,.78,.84),
             (26,16,0,.66,.69)]),kevlar)
        tube('Knuckle welt %i'%i,local([(37,-18,2,.16,.72),(37,-16,3,.2,.74),
             (37,-14,3,.14,.69)]),cloth,8)
        tube('Finger padding %i'%i,local([(46,-25,-10,.54,.5),(48,-21,-8,.92,.78),
             (48,-10,-5,.94,.84),(45,1,-3,.72,.69),(42,6,0,.49,.47)]),kevlar)
        tube('Grip seam %i'%i,local([(47,-18,1,.17,.43),(50,-16,2,.19,.47),
             (51,-14,2,.18,.46)]),cloth,8)
    tube('Thumb',[(214,512,-293,9,22),(205,523,-285,18,23),(185,537,-276,20,23),
                  (163,547,-264,18,21),(150,555,-253,16,17),(143,565,-245,14,16),
                  (140,576,-242,13,14),(140,582,-241,9,10),(141,585,-241,4,5)],suede)
    tube('Thumb guard',[(178,528,-272,6,7),(166,530,-264,12,10),(154,538,-252,11,10),
                        (145,549,-245,9,8),(144,555,-245,6,7)],flex)
    tube('Thumb welt',[(162,521,-261,1,1),(158,520,-256,1.4,1.3),
                       (152,523,-249,1.4,1.3),(148,526,-245,1,1)],patch,8)
    tube('Backhand shield',[(195,556,-233,5,15),(202,545,-232,11,21),
                            (211,527,-239,15,23),(218,509,-249,12,22),
                            (222,502,-253,6,16)],flex,12)
    for j in range(3):
        x=197+j*12
        tube('Glove ribs',[(x,546,-224,1,1),(x+4,537,-220,3,3),
                           (x+9,522,-224,3,3),(x+10,517,-230,1,1)],cloth if j==0 else kevlar,8)
    tube('Cuff',[(221,512,-282,33,31),(224,506,-284,39,37),
                 (230,479,-295,40,38),(232,471,-299,36,37)],flex,14)
    tube('Wrist band',[(225,504,-285,40,39),(226,501,-286,43,41),
                       (228,490,-291,43,41),(229,487,-292,40,39)],cloth,14)
    tube('Cuff piping',[(229,484,-293,39,38),(230,482,-294,41,39),
                        (231,480,-295,39,38)],patch,14)
    tube('Forearm',[(231,481,-295,34,37),(234,469,-299,44,42),
          (236,458,-300,50,49),(238,448,-309,48,46),(241,443,-306,53,48),
          (243,427,-312,52,49),(248,413,-324,56,55),(257,380,-337,58,57),
          (274,302,-366,62,61),(296,206,-407,73,68),(307,153,-422,63,60)],cloth,16)
    tube('Sleeve stripe',[(232,466,-257,2,7),(235,456,-251,5,9),
          (238,445,-259,5,10),(240,439,-256,5,11),(242,427,-259,5,11),
          (247,409,-267,5,12),(257,376,-278,6,12),(274,299,-306,6,12),
          (296,203,-335,6,13)],flex,10)
# Match render scale by including the sheet and camera with each editable source.
pic=bpy.data.images.load(str(next((base/'art/references/object').glob('* (8).png'))))
pic.pack()
reference=bpy.data.objects.new('Reference_08',None);ref.objects.link(reference)
reference.empty_display_type='IMAGE';reference.data=pic
reference.empty_display_size=1344*.00348;reference.rotation_euler.x=pi/2
reference.location=(1.791,1.18,-.335);reference.hide_viewport=True
cam=bpy.data.cameras.new('Driver 70 deg');camera=bpy.data.objects.new('Driver POV',cam)
ref.objects.link(camera);camera.rotation_euler.x=pi/2;scene.camera=camera
cam.sensor_fit='VERTICAL';cam.angle=math.radians(70)
scene.render.resolution_x=1280;scene.render.resolution_y=720
# Only evaluated copies are joined and baked for the game. Preserve editable
# source components and bevel stacks in the .blend.
def batch(collection,origin,name):
    objects=[]
    deps=bpy.context.evaluated_depsgraph_get()
    for o in collection.objects:
        e=o.evaluated_get(deps)
        data=bpy.data.meshes.new_from_object(e)
        data.transform(e.matrix_world)
        for v in data.vertices:v.co-=Vector(origin)
        clone=bpy.data.objects.new(name,data);scene.collection.objects.link(clone)
        objects.append(clone)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join()
    result=objects[0];result.name=name;result.location=origin
    for p in result.data.polygons:
        assert math.isfinite(p.area)
    print(name,len(result.data.loop_triangles),'triangles')
    return result
def change(hex):
    trim.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=trim.diffuse_color=color(hex)
variants=[('Coupe','f5371c'),('Pickup','ffaf17'),('Roadster','29c5c8'),('Armored','e9661f')]
for name,hex in variants:
    change(hex)
    bpy.ops.wm.save_as_mainfile(filepath=str(base/'art/blender'/(name+'_Dashboard.blend')),compress=True)
body=batch(dash,(0,0,0),'Fascia')
rim=batch(steer,(0,.56,-.329),'Wheel')
body.select_set(True);rim.select_set(True)
for name,hex in variants:
    change(hex)
    path=base/'art/models'/(name+'_Dashboard.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_format='GLB',export_yup=True,export_cameras=False,export_texcoords=False)
    print(path.name,path.stat().st_size)
