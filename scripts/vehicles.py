"""Trace the vehicle elevations from the four local image sheets in Blender.
Coordinates below are points on qa/car-refs.png, not game units.
Blender +Y points to the nose, +Z up. All wheels have their own origin."""
import bpy as b, bmesh, math, os, sys
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
os.chdir(root)
Path('art/blender').mkdir(exist_ok=True)
b.context.preferences.filepaths.save_version=0
names=['Coupe','Pickup','Roadster','Armored']
def mat(label,hex,metal=0,rough=.39,glow=0):
    m=b.data.materials.new(label)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    col=[(int(hex[j:j+2],16)/255)**2.2 for j in [0,2,4]]+[1]
    m.diffuse_color=col
    bs.inputs['Base Color'].default_value=col
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=rough
    if glow:
        bs.inputs['Emission Color'].default_value=col
        bs.inputs['Emission Strength'].default_value=glow
    if label=='Enamel':
        bs.inputs['Coat Weight'].default_value=.45
        bs.inputs['Coat Roughness'].default_value=.18
    return m

def pt(x,y,w): return Vector((w*unit,(center-x)*unit,(ground-y)*unit))
def mesh(name,c,p,f,bevel=0,parent=None,smooth=False):
    name='SM_'+name
    data=b.data.meshes.new(name)
    off=parent.location if parent else Vector()
    data.from_pydata([pt(*v)-off for v in p],[],f)
    data.validate()
    bm=bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    assert all(e.is_manifold for e in bm.edges),name
    bm.to_mesh(data);bm.free()
    data.materials.append(c)
    o=b.data.objects.new(name,data)
    collection.objects.link(o)
    o.parent=parent
    if smooth or bevel:
        for face in data.polygons:face.use_smooth=True
    if bevel:
        m=o.modifiers.new('Edge radius','BEVEL')
        m.width=unit*bevel;m.segments=3 if bevel>2 else 2;m.harden_normals=True
        m.limit_method='ANGLE';m.angle_limit=.34
        n=o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
        n.keep_sharp=True
    return o

def loft(name,c,rings,bevel=0,parent=None,smooth=False):
    n=len(rings[0]);end=(len(rings)-1)*n
    f=[list(range(n)),list(range(end,end+n))]
    for i in range(0,end,n):
        for j in range(n):
            a=i+j;d=i+(j+1)%n
            f.append([a,d,d+n,a+n])
    return mesh(name,c,sum(rings,[]),f,bevel,parent,smooth)

def side(c,w,d,poly,r=0,name='Panel',parent=None):
    return loft(name,c,[[(x,y,s) for x,y in poly] for s in (w-d/2,w+d/2)],r,parent)
def end(c,x,d,poly,r=0,name='Fascia'):
    return loft(name,c,[[(s,y,w) for w,y in poly] for s in (x-d/2,x+d/2)],r)
def box(c,x,y,w,l,h,d,r=1,name='Trim',parent=None):
    return side(c,w,d,[(x-l/2,y-h/2),(x+l/2,y-h/2),(x+l/2,y+h/2),(x-l/2,y+h/2)],r,name,parent)
def disc(c,x,y,w,R,d,r=0,n=32,parent=None):
    return side(c,w,d,[(x+R*cos(j*2*pi/n),y+R*sin(j*2*pi/n)) for j in range(n)],r,'Disc',parent)
def line(c,w,points,width=1.2,depth=1.2):
    for (x,y),(a,z) in zip(points,points[1:]):
        v=math.hypot(a-x,z-y)
        dx=(z-y)*width/(2*v);dy=(x-a)*width/(2*v)
        side(c,w,depth,[(x+dx,y+dy),(a+dx,z+dy),(a-dx,z-dy),(x-dx,y-dy)],.24,'Joint')
def arch(x,y,rad,outer,wide,truck=False):
    def profile(r):
        if truck:return [(x+a*r,y+u*r) for a,u in [(-1.14,-.15),(-.97,-1.01),(-.66,-1.25),(.66,-1.25),(.97,-1.01),(1.14,-.15)]]
        return [(x+cos(t)*r,y-sin(t)*r) for t in [pi+.12-j*(pi+.24)/18 for j in range(19)]]
    for s in [-1,1]:
        if truck:
            side(ink,s*(wide+3),15,profile(rad+9)+[(x+rad+2,y),(x-rad-2,y)],1.8,'Liner')
        side(black,s*wide,19,profile(outer)+profile(rad+3)[::-1],2.2,'Fender')
        side(graphite if truck else steel,s*(wide+9),3,profile(outer-1)+profile(outer-6)[::-1],1,'Flare')
        if truck:
            for a in [-1,1]:disc(ink,x+a*rad*.57,y-outer*1.25+5,s*(wide+11),2.7,2,0,10)
def wheel(x,y,w,r,s):
    par=b.data.objects.new('Wheel_'+('R' if s>0 else 'L')+('_F' if x<center else '_B'),None)
    collection.objects.link(par)
    par.location=pt(x,y,w*s)
    par.empty_display_size=.12
    def ball(c,t,rad,d,bv=0,n=32):disc(c,x,y,s*(w+t),rad,d,bv,n,par)
    a=18 if tall else 14
    rim=r*(.615 if tall else .795)
    # Rounded shoulder and recessed sidewall.
    sections=[(-a+1,r-7),(-a+3,r-3),(-a+6,r-1),(a-5,r-1),(a-2,r-3),(a,r-7),(a,rim)]
    loft('Tire',tire,[[(x+R*cos(j*pi/24),y+R*sin(j*pi/24),s*(w+t)) for j in range(48)] for t,R in sections],0,par,True)
    if tall:
        for j in range(32):
            t=pi*j/16
            side(black,s*w,2*a+1,[(x+cos(t+u)*R,y+sin(t+u)*R) for R,u in [(r-8,-.08),(r,-.077),(r,.077),(r-8,.08)]],.9,'Tread',par)
    ball(rimmetal,a-2,rim,5,1,48)
    ball(ink,a,rim-3.5,2,.6,48)
    ball(graphite,a+.8,rim-9,1,0,36)
    for j in range(5):
        t=pi*(.1+j*.4)
        def spoke(mat,coords,extra,depth):
            side(mat,s*(w+a+extra),depth,[(x+cos(t)*u-sin(t)*v,y+sin(t)*u+cos(t)*v) for u,v in coords],1,'Spoke',par)
        spoke(black,[(5,-6),(rim-2,-9),(rim-1,9),(7,5)],2,4)
        spoke(orange if kind==2 and j in [0,3] else steel,[(9,-6),(rim-3,-8),(rim-3,-3),(10,-2)],4,1.3)
        disc(rimmetal,x+7*cos(t),y+7*sin(t),s*(w+a+6),1.25,2,0,6,par)
    ball(ink,a+3,10,5,1,16)
    ball(orange if kind==3 else steel,a+5,6,2,.5,12)
    ball(graphite,a+6,4,2,.4,12)

def roof(rows,c=None):
    c=c or glass
    # x, top, belt line, width of roof and glass at belt line
    rings=[]
    for x,t,f,u,v in rows:
        rings.append([(x,f,-v),(x,t+3,-u),(x,t,-u+8),(x,t-1,0),(x,t,u-8),(x,t+3,u),(x,f,v)])
    loft('Glazing',c,rings,1.6)
    if kind!=2:
        x,t,_,u,v=rows[1]
        a,h,_,aw,av=rows[0]
        for s in [-1,1]:
            loft('Apost',black,[[(X,Y,s*W) for X,Y,W in [(a,h,v),(a+7,h,v),(x+8,t,u),(x,t,u)]],
                               [(X,Y,s*(W-5)) for X,Y,W in [(a,h,v),(a+7,h,v),(x+8,t,u),(x,t,u)]]],1)
def shell(upper,lower,w,axles,rad):
    # Build an unbroken silhouette with front and rear arch cutouts.
    poly=upper+lower[0]
    for j,x in enumerate(axles[::-1]):
        R=rad+5
        poly+=[(x+R*cos(a*pi/22),cy-R*sin(a*pi/22)) for a in range(23)]
        poly+=lower[j+1]
    side(body,0,2*w,poly,5.3,'Body')
    box(ink,center,cy-17,0,435,44,127,6,'Chassis')
    for x in axles:
        arch(x,cy,rad,rad+(16 if tall else 13),w-1,tall)
        for s in [-1,1]:wheel(x,cy,w-(9 if tall else 6),rad,s)
def mirror(x,y,w):
    for s in [-1,1]:
        box(ink,x+1,y+7,w*s,13,20,22,3)
        box(black,x,y,s*(w+14),20,22 if tall else 14,26,4,'Mirror')
        box(steel,x+10,y,s*(w+14),2,16 if tall else 10,21,1)
        box(orange if tall else led,x-10,y+2,s*(w+14),1.5,2,18,.5)
def coupe():
    shell([(333,201),(343,185),(364,176),(411,162),(471,149),(492,148),(522,153),(665,149),(763,141),(815,145),(825,176),(834,183)],
          [[(831,205),(818,218),(788,222)],[(682,239),(491,239)],[(389,232),(346,232)]],99,[440,736],44)
    roof([(480,148,154,86,90),(560,104,154,72,90),(578,99,154,69,90),(619,97,153,68,90),(663,98,151,70,90),(684,101,150,72,90),(782,141,146,87,90)])
    side(black,0,146,[(558,105),(578,99),(614,96),(668,97),(686,101),(690,106),(581,106)],2,'Roof')
    # Sculpted front clip and inset full-width lighting.
    end(black,340,10,[(-96,185),(96,185),(94,204),(-94,204)],2)
    end(body,338,7,[(-99,201),(99,201),(103,208),(96,214),(-96,214),(-103,208)],2)
    end(ink,346,17,[(-98,211),(98,211),(103,234),(92,244),(-92,244),(-103,234)],3)
    end(graphite,337,12,[(-101,236),(-57,235),(-47,217),(47,217),(57,235),(101,236),(104,245),(-104,245)],2)
    end(ink,330,4,[(-48,236),(-42,221),(42,221),(48,236)],1)
    for j in range(3):box(steel,327,224+j*4,0,2,1.2,74+j*5,.4)
    box(black,343,243,0,25,6,213,2)
    box(ink,354,220,0,25,25,194,4)
    box(body,806,139,0,34,9,188,3,'Wing')
    box(ink,805,145,0,12,9,147,2)
    end(ink,821,20,[(-91,154),(91,154),(98,180),(-98,180)],3)
    box(red,832,168,0,3,15,177,1)
    box(black,834,168,0,2,8,158,.8)
    box(led,836,168,0,2,3,156,.5)
    box(graphite,813,222,0,30,25,188,4)
    box(ink,833,202,0,9,21,54,1)
    box(white,839,202,0,1.5,16,45,.6)
    for s in [-1,1]:
        loft('Pillar',black,[[(658,103,s*72),(682,103,s*73),(766,141,s*90),(698,145,s*90)],[(658,103,s*69),(682,103,s*70),(766,141,s*87),(698,145,s*87)]],1)
        
        line(black,s*89,[(699,144),(490,151)],5,5)
        loft('Bpost',black,[[(x,y,s*w) for x,y,w in [(643,102,70),(651,102,70),(656,149,91),(648,149,91)]],[(x,y,s*w) for x,y,w in [(643,102,67),(651,102,67),(656,149,88),(648,149,88)]]],.8)
        side(deep,s*99,1.3,[(486,185),(679,180),(666,215),(498,221)],.5,'Door crease')
        line(ink,s*100,[(509,153),(508,183),(512,223),(640,223),(657,183),(653,151)])
        box(black,636,167,s*100,25,9,3,1.3)
        box(steel,636,166,s*102,17,2,1,.3)
        side(black,s*96,14,[(489,222),(650,216),(686,215),(686,246),(490,246)],2,'Sill')
        side(graphite,s*103,2,[(491,240),(529,229),(642,228),(657,217),(687,217),(686,240)],1)
        side(orange,s*105,2,[(632,235),(652,218),(674,218),(652,235)],.6)
        box(led,578,235,s*105,95,1.9,2,.35)
        for y in [193,198]:box(led,333,y,s*67,5,2.6,46,.65)
        box(orange,336,215,s*81,5,4,25,.9)
        box(led,330,239,s*76,3,2,30,.4)
        box(orange,379,196,s*100,16,4,2,.5)
        box(orange,802,182,s*100,16,4,2,.5)
        box(ink,826,229,s*67,8,13,28,2)
        box(rimmetal,831,229,s*67,3,10,23,2)
        box(ink,833,229,s*67,2,7,19,1)
        # Hood inlets and stamped edges
        side(black,s*75,21,[(439,155),(461,151),(466,153),(440,158)],.6)
        side(deep,s*47,2,[(350,182),(412,161),(464,150),(410,163)],.4)
    mirror(529,146,94)

def pickup():
    shell([(351,482),(355,459),(373,448),(404,441),(458,435),(504,444),(611,436),(816,439),(827,448),(829,500)],
          [[(823,536),(786,539)],[(666,544),(495,544)],[(376,540),(351,524)]],94,[434,728],53)
    roof([(461,437,450,84,88),(527,384,448,71,88),(543,380,448,70,88),(610,379,448,69,88),(620,391,448,71,88),(622,436,448,85,88)])
    box(body,573,381,0,95,11,150,5,'Cab roof')
    for s in [-1,1]:
        box(body,610,412,s*73,23,69,17,4,'Rear pillar')
        box(black,622,412,s*66,6,44,6,2,'Window seal')
    box(black,622,390,0,6,5,137,2)
    box(black,622,435,0,6,5,137,2)
    box(glass,626,413,0,3,41,127,2,'Backlight')
    box(red,627,387,0,3,4,45,.8)
    # Recessed bed and rails
    box(ink,721,437,0,188,6,165,2,'Bed')
    for j in range(-4,5):box(graphite,721,433,j*16,183,3,7,1)
    box(black,824,436,0,8,12,180,2)
    box(black,586,544,0,171,18,189,4)
    box(black,361,526,0,35,39,211,6,'Bumper')
    box(steel,366,557,0,39,23,87,5)
    box(ink,354,483,0,16,54,174,4)
    for j in range(3):box(graphite,344,481+j*12,0,9,5,114,1)
    box(led,344,470,0,7,3,78,.75)
    box(black,421,439,0,54,9,76,2)
    box(black,822,525,0,25,28,204,5)
    box(graphite,832,471,0,8,34,154,4)
    box(ink,834,447,0,8,11,43,2)
    box(steel,837,530,0,7,24,99,3)
    for s in [-1,1]:
        side(body,s*83,15,[(461,439),(524,384),(537,380),(618,378),(622,449),(598,448),(598,391),(537,393),(481,446)],3,'Window surround')
        line(black,s*89,[(485,440),(536,392),(598,391),(598,440),(485,440)],5,5)
        side(glass,s*91,2,[(493,436),(539,395),(595,395),(595,437)],1)
        line(ink,s*95,[(490,444),(500,474),(506,529),(601,529),(607,512),(607,442)],1.5)
        side(deep,s*94,2,[(514,505),(523,496),(595,496),(605,504)],.7)
        box(black,587,461,s*96,29,9,8,2)
        box(steel,587,460,s*100,24,3,2,.5)
        box(ink,622,486,s*94,3,93,3,.6)
        box(black,726,435,s*88,202,13,18,4)
        for x in [646,800]:
            box(graphite,x,438,s*96,14,12,7,1.5)
            disc(ink,x,438,s*100,3,2,.5,10)
        for x in [682,765]:box(led,x,437,s*97,33,2,2,.4)
        box(black,577,375,s*62,95,14,14,3,'Rack')
        box(led,575,375,s*70,37,2,2,.4)
        box(orange,531,375,s*63,3,7,6,.5)
        box(graphite,577,545,s*97,140,17,23,3)
        box(ink,577,545,s*109,91,11,2,.8)
        box(led,577,546,s*111,71,2,2,.5)
        box(black,362,478,s*78,32,43,41,4,'Housing')
        box(steel,351,480,s*78,7,35,32,2)
        box(lamp,346,470,s*78,6,6,25,1)
        box(lamp,346,482,s*78,7,12,15,1)
        box(led,342,525,s*86,2,4,20,.5)
        box(black,343,538,s*49,17,46,26,4)
        box(orange,334,546,s*49,4,17,14,2)
        box(ink,331,544,s*49,2,11,8,1)
        box(black,819,471,s*90,23,42,21,3)
        box(red,822,471,s*91,22,35,21,2)
        box(white,826,471,s*94,10,17,16,2)
        box(orange,830,539,s*70,12,9,18,2)
    mirror(507,430,93)
def armored():
    shell([(370,1122),(372,1097),(428,1075),(484,1060),(503,1061),(535,1072),(804,1061),(819,1069),(823,1137)],
          [[(820,1164),(803,1179)],[(673,1184),(510,1184)],[(379,1172),(361,1147)]],101,[445,741],57)
    roof([(493,1062,1077,88,94),(540,1014,1076,77,94),(559,1010,1074,77,94),(766,1008,1067,80,94),(790,1016,1065,83,94),(813,1055,1066,90,94)])
    box(body,666,1013,0,237,13,167,5,'Roof plate')
    box(graphite,661,1004,0,230,13,140,4)
    box(black,668,996,0,85,14,112,3)
    box(body,662,991,0,65,6,89,2)
    side(graphite,0,137,[(433,1073),(477,1060),(500,1061),(520,1078),(449,1080)],2,'Hood armor')
    box(ink,469,1064,0,24,5,53,1)
    box(steel,832,1179,0,12,17,71,2)
    for i in range(-2,3):box(ink,840,1179,i*13,5,10,8,1)
    box(black,377,1111,0,24,43,203,4)
    box(graphite,369,1154,0,34,51,208,6)
    box(ink,351,1154,0,7,34,140,2)
    for y in [1143,1154,1165]:box(graphite,345,y,0,6,4,119,1)
    box(ink,364,1118,0,9,24,115,2)
    for y in [1123,1150,1178]:box(steel,351,y,0,13,8,113,1.5)
    box(black,817,1150,0,28,39,221,4)
    box(steel,832,1164,0,9,26,112,2)
    box(black,824,1095,0,15,82,139,4)
    box(body,832,1098,0,7,69,131,3)
    for s in [-1,1]:
        box(black,808,1044,s*66,32,49,8,2)
    box(black,808,1022,0,32,6,139,2)
    box(black,808,1064,0,32,6,139,2)
    box(glass,822,1044,0,10,38,125,4)
    box(black,797,1017,0,28,13,71,3)
    box(red,809,1016,0,7,7,49,1)
    for s in [-1,1]:
        line(body,s*90,[(519,1069),(557,1019),(702,1016),(728,1067),(519,1069)],10,16)
        box(body,626,1045,s*90,22,49,16,2)
        for p in [[(537,1067),(561,1027),(614,1026),(614,1065)],[(637,1063),(637,1026),(693,1026),(705,1061)]]:
            line(ink,s*98,p+[p[0]],5,5)
            mid=sum(i[0] for i in p)/4
            side(glass,s*101,3,[(mid+(x-mid)*.87,1046+(y-1046)*.77) for x,y in p],1)
        side(body,s*91,17,[(699,1015),(782,1012),(799,1021),(815,1057),(724,1059)],3,'Quarter armor')
        side(graphite,s*101,4,[(728,1023),(790,1023),(797,1050),(749,1050)],1)
        for j in range(3):box(ink,767+j*2,1030+j*7,s*104,48-j*4,3,3,.7)
        box(led,775,1063,s*101,30,2,3,.4)
        box(black,626,1004,s*77,169,17,18,3)
        box(steel,646,1001,s*87,86,10,4,1)
        for x in [555,741]:
            side(orange,s*84,10,[(x-17,1012),(x-6,997),(x+22,997),(x+10,1012)],1)
        side(deep,s*101,2,[(527,1126),(672,1124),(658,1168),(530,1168)],1)
        side(orange,s*103,2,[(528,1163),(550,1143),(625,1141),(625,1146),(578,1147),(562,1163)],1)
        side(orange,s*102,3,[(744,1095),(757,1088),(784,1088),(802,1068),(818,1068),(794,1096)],.5)
        for x in [519,628]:
            box(ink,x,1119,s*102,4,106,4,.5)
            for y in [1096,1132]:box(graphite,x,y,s*105,12,21,9,2)
        line(ink,s*102,[(625,1020),(625,1074),(725,1067),(724,1096)],2)
        for x in [594,692]:
            box(ink,x,1089,s*104,32,10,5,2)
            box(steel,x,1087,s*107,26,3,2,.5)
        box(black,593,1185,s*95,152,22,29,4)
        box(steel,593,1190,s*109,134,4,4,1)
        box(led,616,1181,s*110,67,2,2,.5)
        for j in range(3):box(led,365,1109,s*(62+j*14),5,3,11,.6)
        box(orange,376,1119,s*99,9,16,9,1)
        box(led,351,1154,s*87,4,14,3,.7)
        side(steel,s*46,13,[(351,1109),(361,1109),(350,1151),(359,1196),(345,1196),(337,1151)],2,'Crash bar')
        box(black,815,1096,s*88,20,52,20,4)
        box(red,823,1096,s*88,9,39,10,2)
        box(black,542,1014,s*60,27,16,38,3)
        box(led,528,1014,s*60,6,4,24,.7)
    mirror(520,1059,102)

def roadster():
    shell([(350,835),(367,821),(398,801),(421,787),(444,780),(469,779),(503,784),(615,784),(651,778),(684,768),(734,764),(791,772),(823,782),(824,795),(832,805)],
          [[(824,855),(795,872)],[(693,875),(507,875)],[(402,875),(358,874)]],102,[455,743],47)
    # sculpted turquoise flanks and white eyebrows
    for s in [-1,1]:
        side(aqua,s*100,17,[(505,859),(530,854),(637,851),(660,843),(677,826),(700,822),(691,880),(672,879),(653,868),(541,868),(519,884),(504,884)],2)
        side(ink,s*100,12,[(516,883),(539,868),(655,865),(680,880)],1.2)
        box(led,605,873,s*107,87,2,2,.4)
        side(aqua,s*100,18,[(367,877),(382,864),(402,823),(400,879)],1.3)
        side(body,s*101,17,[(356,860),(384,812),(413,793),(431,786),(406,812),(389,848),(378,865)],2.5)
        side(body,s*104,11,[(393,829),(404,803),(421,788),(448,777),(470,778),(549,796),(536,806),(485,803),(464,795),(445,796),(428,802),(413,814)],2)
        side(body,s*102,15,[(672,813),(690,778),(721,766),(755,765),(785,774),(806,791),(811,819),(799,833),(788,811),(766,795),(740,789),(713,798),(695,818)],2.5)
        side(black,s*109,2,[(487,810),(542,805),(532,817),(502,828)],1.2)
        side(orange,s*111,2,[(498,824),(534,816),(501,833)],1)
        side(orange,s*110,3,[(793,816),(810,806),(805,826),(798,833)],.7)
        line(steel,s*103,[(568,787),(554,801),(547,837),(556,849),(626,848),(641,841),(665,800),(659,782)],1.3)
        box(steel,637,801,s*104,28,6,4,1.8)
        box(body,638,800,s*106,24,4,2,1.3)
        # Upright light blade and outer aero duct
        end(ink,371,24,[(s*78,805),(s*99,797),(s*92,862),(s*76,868)],2)
        end(led,358,4,[(s*84,807),(s*91,805),(s*86,851),(s*83,849)],1)
        end(ink,360,20,[(s*17,847),(s*78,826),(s*81,874),(s*25,875)],2)
        box(orange,353,876,s*67,8,4,39,1)
        box(led,823,803,s*98,8,32,4,1)
        box(black,824,791,s*68,14,12,52,2)
        box(red,832,791,s*68,4,4,42,.8)
        box(black,825,836,s*82,12,37,26,3)
        box(graphite,803,767,s*48,10,23,6,1)
        # Roll hoops, upholstery, padded headrests
        end(steel,696,18,[(s*w,y) for w,y in [(14,773),(27,727),(36,723),(49,723),(55,727),(69,770),(60,772),(49,732),(35,732),(22,774)]],2)
        box(led,697,724,s*41,11,2,15,.6)
        side(black,s*42,36,[(656,788),(667,748),(681,744),(685,784)],4)
        side(orange,s*42,38,[(662,774),(669,751),(673,749),(668,772)],1)
        box(ink,631,782,s*42,79,13,57,3)
        box(body,377,813,s*86,28,22,28,6)
        box(black,616,783,s*83,111,6,9,2)
    box(black,384,880,0,53,6,201,1)
    box(body,377,833,0,43,27,165,6)
    end(ink,354,13,[(-57,839),(57,839),(48,876),(-48,876)],2)
    box(orange,348,871,0,5,3,44,1)
    box(ink,824,862,0,18,31,132,4)
    box(orange,832,857,0,6,15,45,2)
    box(black,835,856,0,3,10,37,1.3)
    box(body,765,758,0,105,9,177,4,'Aero wing')
    box(orange,814,763,0,8,5,171,1)
    roof([(493,782,787,80,86),(540,758,787,71,86),(569,765,785,74,86),(590,779,786,80,84)])

for kind,name in enumerate(names):
    if '--' in sys.argv and name not in sys.argv[sys.argv.index('--')+1:]:continue
    b.ops.wm.read_factory_settings(use_empty=True)
    collection=b.data.collections.new('COL_'+name)
    b.context.scene.collection.children.link(collection)
    ground=[267,606,899,1246][kind]
    center=[583,587,590,587][kind]
    cy=[223,553,852,1189][kind]
    unit=[.009,.0094,.0091,.00945][kind]
    tall=kind in [1,3]
    body=mat('Enamel',['ef4121','ffa917','fff9ed','597695'][kind],.27,.25)
    deep=mat('Lower',['c63518','da8013','ded8c9','395573'][kind],.33,.33)
    glass=mat('Smoked Glass','344154',.53,.115)
    ink=mat('Carbon','12151b',.16,.44)
    tire=mat('Rubber','212127',0,.68)
    black=mat('Trim','2a2d34',.3,.33)
    graphite=mat('Graphite','414650',.46,.28)
    steel=mat('Brushed alloy','77808a',.66,.26)
    rimmetal=mat('Polished','c8c4b9',.77,.21)
    white=mat('White','f7f3e3')
    orange=mat('Amber','ff7417',.24)
    aqua=mat('Ocean','00b9c4',.28)
    led=mat('Running Light','95fff9',0,.3,1.4)
    lamp=mat('Headlight','fff6d8',0,.3,2)
    red=mat('Tail','ff3624',0,.3,1)
    globals()[name.lower()]()
    belt=[150,439,781,1066][kind]
    seat=[606,565,628,592][kind]
    box(ink,seat,belt,0,100,4,158,1,'Interior')
    for s in [-1,1]:
        box(black,seat+18,belt-8,s*38,9,24,39,3,'Seat')
        box(graphite,seat+17,belt-24,s*38,9,12,23,3,'Headrest')
    if kind!=2:
        box(ink,seat-48,belt-3,0,18,9,155,2,'Cowl')
    refs=b.data.collections.new('COL_Reference')
    b.context.scene.collection.children.link(refs)
    ref=b.data.objects.new('Side sheet',None)
    refs.objects.link(ref)
    ref.empty_display_type='IMAGE'
    src='Gemini_Generated_Image_39e61c4b7e0ceb2b'+(' ('+str(kind)+')' if kind else '')+'.png'
    ref.data=b.data.images.load(str(root/'art/references/object'/src))
    ref.data.pack()
    ref.empty_display_size=1700*unit
    ref.rotation_euler=(pi/2,0,-pi/2)
    ref.location=(1.6,(center-850)*unit,(ground-kind*320-160)*unit)
    refs.hide_viewport=refs.hide_render=True
    b.context.preferences.filepaths.save_version=0
    b.ops.wm.save_as_mainfile(filepath=str(root/('art/blender/'+name+'.blend')))
    b.ops.export_scene.gltf(filepath=str(root/('art/models/'+name+'.glb')),export_format='GLB',export_apply=True,use_visible=True,export_animations=False,export_yup=True)
    print('EXPORTED',name)

