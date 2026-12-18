"""Bay district modular street kit, in metres. Local +Y faces the street."""
import bpy as b,bmesh,math,os
from pathlib import Path
from mathutils import Vector,Matrix
root=Path(__file__).resolve().parents[1]
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
scene=b.context.scene
coal='242734';stone='5a6170';steel='adb2ba';cream='f4dfb8';white='fff0ce';mint='77a389';slate='3d4552';oak='644842'
amber='ff781b';ice='!57fff6';red='!ff5134';warm='!ffb855';glass='30485c';aqua='!0cdfe7'
mats=[]
for n in ['Surface','Lighting']:
    m=b.data.materials.new(n);m.use_nodes=True
    tree=m.node_tree
    attr=tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Tint'
    bs=tree.nodes.get('Principled BSDF')
    tree.links.new(attr.outputs['Color'],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.38
    bs.inputs['Metallic'].default_value=.12
    if n=='Lighting':
        tree.links.new(attr.outputs['Color'],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=1
    mats.append(m)
def begin(name):
    global bm,title
    title=name
    bm=bmesh.new()
    bm.loops.layers.color.new('Tint')
def box(c,x,y,z,w,d,h,r=0,rot=0):
    p=bmesh.ops.create_cube(bm,size=1)['verts']
    for v in p:v.co=Matrix.Rotation(rot,3,'Y')@Vector((v.co.x*w,v.co.y*d,v.co.z*h))+Vector((x,y,z))
    if r:
        r=min(r,.44*min(w,d,h))
        edges={e for v in p for e in v.link_edges}
        g=bmesh.ops.bevel(bm,geom=list(edges)+p,offset=r,segments=1,affect='EDGES')
        p=[v for v in p if v.is_valid]+g['verts']
    rgb=[int(c.lstrip('!')[j:j+2],16)/255 for j in [0,2,4]]+[1]
    layer=bm.loops.layers.color.get('Tint')
    for f in {f for v in p for f in v.link_faces}:
        f.material_index=int(c.startswith('!'))
        for l in f.loops:l[layer]=rgb
def end(off):
    data=b.data.meshes.new(title)
    assert all(e.is_manifold for e in bm.edges)
    bm.to_mesh(data);bm.free();data.update()
    data.color_attributes.active_color=data.color_attributes['Tint']
    data.color_attributes.render_color_index=0
    o=b.data.objects.new('SM_'+title,data)
    scene.collection.objects.link(o)
    for m in mats:data.materials.append(m)
    b.ops.object.select_all(action='DESELECT');o.select_set(True)
    b.context.view_layer.objects.active=o
    b.ops.export_scene.gltf(filepath=str(root/'art/models'/(title+'.glb')),export_format='GLB',export_animations=False,use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_texcoords=False)
    o.location.x=off
begin('Barrier')
for h in [.47,.98]:
    box(steel,0,0,h,5,.18,.29,.045)
    box(coal,0,.093,h-.03,3.26,.024,.084,.012)
    box(ice,0,.108,h-.03,2.78,.02,.026)
    for s in [-1,1]:box(amber,s*1.95,.101,h,.07,.02,.29,0,.45*s)
box(slate,-2.5,0,.66,.41,.42,1.32,.066)
box(stone,-2.5,0,.1,.58,.63,.22,.056)
box(amber,-2.5,.06,1.26,.21,.34,.14,.023)
box(coal,-2.5,.21,.92,.2,.055,.39,.024)
box(warm,-2.5,.24,.92,.13,.04,.29,.016)
box(ice,-2.5,.316,.14,.26,.02,.03)
end(-9)
begin('Sign')
box(coal,0,0,.22,1.18,1.05,.45,.12)
box(cream,0,0,1.88,.65,.48,3.45,.07)
box(coal,0,.24,1.9,.33,.05,3.25)
box(ice,0,.27,1.78,.07,.04,1.87)
box(amber,0,0,4,5.95,.54,2.17,.22)
box(cream,0,0,4,5.74,.65,2.03,.15)
for s in [-1,1]:
    box(coal,0,.327*s,4,5.43,.08,1.84,.039)
    box(ice,0,.374*s,4,5.27,.025,1.72)
    box(coal,0,.393*s,4,5.18,.021,1.63)
    box(coal,2.86*s,0,4,.18,.7,.86,.06)
    box(ice,2.86*s,.356,4,.06,.03,.51)
end(-14)
begin('Station')
box(stone,0,-2,.07,23,13,.15,.07)
box(cream,0,-7.5,2.27,16,5,4.55,.38)
box(amber,0,-7.5,.4,16.1,5.1,.54,.22)
box(slate,0,-7.5,4.55,16.5,5.5,1.32,.42)
box(ice,0,-4.72,4.28,14,.11,.1)
box(coal,0,-4.95,2.38,14.8,.24,3.45,.11)
for i in range(-4,5):
    box('447677',i*1.57,-4.8,2.41,1.48,.18,3.1)
    box(steel,i*1.57,-4.69,3.32,1.53,.06,.062)
box(cream,0,0,6.55,22,10.3,1.85,.68)
box(amber,0,0,6.49,22.1,10.4,1.02,.35)
box(ice,0,0,5.975,21.6,10.1,.14,.06)
box(slate,0,0,5.76,20.3,9.21,.34,.13)
box(stone,0,0,.31,17,1.8,.45,.14)
box(slate,0,0,2.8,2.03,1.41,5.5,.3)
box(cream,0,.7,2.5,1.3,.26,4.8,.12)
box(ice,0,.85,2.8,.11,.06,4)
for s in [-1,1]:
    box(slate,s*1.49,0,4.88,.91,1.21,3.33,.21,s*.87)
    box(amber,s*.89,.4,1.09,.37,1.08,1.66,.14)
    for z in [-3,0,3]:box(ice,s*6,z,5.57,2.62,.21,.06)
    x=s*4.89
    box(cream,x,0,1.87,1.75,1,3.13,.14)
    box(slate,x,.54,2.05,1.5,.2,2.36,.08)
    box(coal,x,.66,2.05,1.07,.1,1.78)
    box(amber,x,.75,1.55,.27,.11,.57,.05)
    box(ice,x,.72,2.85,1.11,.05,.16)
    box(ice,x,0,3.36,1.84,1.06,.19,.05)
    for u in [-1,1]:box(coal,x+u*1.09,.42,1.84,.11,.11,2.18)
box(cream,8.1,4.75,7.52,3.35,1.5,3.25,.46)
box(coal,8.1,5.53,7.52,2.81,.34,2.84,.16)
box(ice,7.94,5.77,7.51,1.15,.2,1.89,.095)
box(coal,7.94,5.9,7.89,.86,.1,.69)
box(ice,8.98,5.79,7.45,.12,.13,1.37)
box(ice,8.83,5.8,8.2,.12,.12,.6,0,-.51)
end(-30)
begin('Victorian')
box(mint,0,-4.65,6.12,10,9.3,12.25)
box(stone,0,-4.65,.36,10,9.4,.72)
for j in range(36):box('90b299',0,.015,1+j*.31,9.95,.064,.037)
for s in [-1,1]:
    box(cream,s*4.84,0,6,.31,.4,12)
    box(cream,s*2.61,.03,13.47,5.93,.55,.33,.03,.51*s)
    box('a8523b',s*2.61,-4.7,13.33,6.02,9.45,.54,.03,.51*s)
    box(mint,0,-4.55,12.78,6,9.15,1.54)
box(mint,0,-4.55,13.89,2.31,9.15,1)
box(cream,0,.1,13.45,2.2,.33,1.83)
box(glass,0,.32,13.41,1.75,.23,1.38)
for y in [1.4,6.52,11.73,12]:
    box(cream,0,.075,y,10.3,.54,.24,.055)
    box(cream,-1.46,.78,y,5.6,1.95,.27,.049)
for y in [3.95,9.12]:
    box(mint,-1.46,.6,y,5.06,1.6,4.89)
    for x in [-3.1,-1.46,.18]:
        box(cream,x,1.45,y,1.7,.33,3.77,.05)
        box(oak,x,1.66,y,1.45,.12,3.35)
        box('956d48' if y>6 else '635854',x,1.74,y,1.27,.12,3.17)
        box(oak,x,1.81,y+.54,1.42,.12,.12)
        for s in [-1,1]:
            box(cream,x+s*.81,1.71,y,.21,.31,4.86,.049)
            for u in [-2.19,2.19]:box(white,x+s*.81,1.71,y+u,.38,.48,.26,.04)
    box(cream,3,.13,y,2.22,.45,4.08,.08)
    box(oak,3,.43,y,1.84,.31,3.74)
    box(glass,3,.63,y,1.49,.12,3.26)
    box(warm,3,.7,y+.98,1.43,.1,.47)
    box(ice,-1.46,1.54,y-2.13,1.35,.13,.064)
for j in range(7):box(stone,3,1.05+(6-j)*.38,.135*(j+1),2.81,.45,.27*(j+1))
for s in [-1,1]:
    box(cream,3+s*1.14,.55,3.97,.28,.43,4.98,.05)
    box(cream,3+s*.68,.58,6.71,1.76,.6,.25,.04,s*.54)
for j in range(-9,10):box(cream,j*.51,.29,11.44,.17,.35,.44,.028)
end(0)
begin('Tower')
box('253b52',0,-9.5,17.5,19,19,35,.48)
for i in range(8):
    y=3.95+i*3.81
    box(steel,0,-9.5,y,19.6,19.6,1.06,.29)
    box(ice,1,.362,y,4,.18,.16)
    box(amber,-6.31,.36,y,.45,.14,1.27,0,.71)
    for j in range(-4,5):
        box('37597b' if (j+i)%4 else '436887',j*2,.035,y+1.91,1.92,.12,2.62)
        box(slate,j*2+1,.11,y+1.91,.092,.17,2.74)
box(coal,-8,0,18,3.99,2.27,33,.48)
box(red,-8,1.19,18,3.15,.38,26,.14)
for i in range(3):box('!ffc392',-8,1.41,22+i*1.7,.59,.11,4.03,0,.76)
box(slate,9,-7,17,2.62,4.36,19,.4)
box(aqua,10.38,-7,17,.28,3.71,17,.13)
box(steel,0,-9.5,35,19.4,19.4,1,.38)
box(steel,2,-9,36.5,12,11,2,.34)
for j in range(-4,5):box('6196a6',j*2,.16,1.72,1.88,.27,3.37)
box(steel,1,.27,3.49,8,1.33,.62,.18)
box(ice,1,.95,3.54,6,.14,.17)
end(24)
for screen in b.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            sp=a.spaces.active;sp.shading.color_type='VERTEX'
            sp.region_3d.view_location=(0,0,12);sp.region_3d.view_distance=68
            sp.region_3d.view_rotation=Vector((.23,-1,-.21)).to_track_quat('-Z','Y')
b.ops.wm.save_as_mainfile(filepath=str(root/'art/blender/City.blend'),compress=True)

