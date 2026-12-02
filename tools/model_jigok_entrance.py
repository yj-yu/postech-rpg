import bpy, math
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,color):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);return m
stone=mat('Granite',(.42,.43,.42));edge=mat('Pale nosing',(.69,.67,.63));brick=mat('Brick fascia',(.24,.10,.085));frame=mat('Dark bronze',(.09,.085,.08));glass=mat('Smoked blue glass',(.055,.14,.17));metal=mat('Painted steel',(.56,.59,.57));opal=mat('Opal globe',(.94,.92,.81))
def box(name,x,y,z,w,d,h,m):
 bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.name=name;o.dimensions=(w,d,h);o.data.materials.append(m)
# Blender -Y is outward, exported glTF +Z. Rear face meets the shell.
for i in range(5):
 h=(i+1)*.16;y=-3.55+i*.36
 box('Granite tread',0,y,h/2,8.8,.36,h,stone);box('Light tread edge',0,y-.155,h+.009,8.8,.045,.018,edge)
box('Landing',0,-.97,.4,8.8,1.94,.8,stone)
box('Glazed doorway',0,-.10,2.21,7.4,.16,2.82,glass)
for x in (-3.68,-2,-.9,0,.9,2,3.68):box('Door frame',x,-.20,2.21,.065,.08,2.82,frame)
box('Transom',0,-.2,3.01,7.4,.08,.07,frame)
for x in (-.14,.14):box('Pull handle',x,-.28,1.85,.036,.08,.44,metal)
box('Canopy soffit',0,-1.12,3.70,9.1,2.24,.19,frame)
box('Stepped brick canopy',0,-1.14,3.89,9.4,2.30,.23,brick)
box('Raised coping',0,-1.17,4.08,7.6,2.36,.15,brick)
def export(name):
 objs=list(bpy.context.scene.objects);bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=objs[0];bpy.ops.object.join();bpy.context.object.name=name
 bpy.ops.export_scene.gltf(filepath=str(Path.cwd()/'models'/f'{name}.glb'),export_format='GLB',use_selection=True);bpy.ops.object.delete()
export('jigok-road-entrance')
bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=.075,depth=4.3,location=(0,0,2.15));bpy.context.object.data.materials.append(metal)
for i,(side,top) in enumerate([(-1,3.9),(1,4.55),(-1,4.25)]):
 a=.30+i*.06
 pts=[(0,0,top-.6)]+[(side*a*(1-math.cos(j*math.pi/12)),i*.045,top-.34+.34*math.sin(j*math.pi/12)) for j in range(13)]
 pts.append((side*2*a,i*.045,top-.54))
 curve=bpy.data.curves.new('Curved arm','CURVE');curve.dimensions='3D';curve.bevel_depth=.035;curve.bevel_resolution=1;s=curve.splines.new('POLY');s.points.add(len(pts)-1)
 for p,co in zip(s.points,pts):p.co=(*co,1)
 o=bpy.data.objects.new('Gooseneck',curve);bpy.context.collection.objects.link(o);curve.materials.append(metal);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH')
 x,y,z=pts[-1];bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,location=(x,y,z-.15));o=bpy.context.object;o.scale=(.16,.16,.19);o.data.materials.append(opal)
export('jigok-globe-lamp')
