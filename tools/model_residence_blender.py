"""Build reference-informed, close-range RC 21 and Sangnam 20 facade GLBs with Blender.
Run after export_residence_plans.cjs:
blender -b -t 2 --python-exit-code 1 --python tools/model_residence_blender.py -- smoke-output/residence-plans.json models/blender-buildings smoke-output/blender-source
No source photographs are embedded. The current reference plan is schematic.
Blender (x,y,z)=(game x,-game z,height), origin at each OSM building centroid.
"""
import bpy, json, math, sys, struct, hashlib
from pathlib import Path
from collections import defaultdict

args=sys.argv[sys.argv.index("--")+1:]
source, target, authoring=map(Path,args)
target.mkdir(parents=True,exist_ok=True)
authoring.mkdir(parents=True,exist_ok=True)
plans=json.loads(source.read_text(encoding="utf-8"))
manifest={"schema":1,"generator":"Blender "+bpy.app.version_string,"models":[]}
def linear(c):
    return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4

def material(colour,role,portal=False,graduate=False):
    key=role+" "+colour
    m=bpy.data.materials.get(key)
    if m:return m
    m=bpy.data.materials.new(key);m.use_nodes=True
    rgb=tuple(linear(int(colour[i:i+2],16)/255) for i in (1,3,5))
    m.diffuse_color=(*rgb,1)
    bsdf=m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value=(*rgb,1)
    bsdf.inputs["Roughness"].default_value={"glass":.23,"metal":.38,"ledge":.72,"wall":.84}[role]
    bsdf.inputs["Metallic"].default_value={"glass":.18,"metal":.42,"ledge":.02,"wall":0}[role]
    # Only the staged student-union portal uses the existing runtime material
    # roughness/metalness as a reference. Keep other building exports identical.
    if portal:
        props={"#716c70":(.32,0), "#788990":(.28,.12), "#b1bcc0":(.34,.08),
               "#785d65":(.76,0), "#3e4546":(.76,0), "#cbb8aa":(.90,0)}
        rough,metal=props[colour]
        bsdf.inputs["Roughness"].default_value=rough
        bsdf.inputs["Metallic"].default_value=metal
    # Staged graduate veranda: reduce specular hotspots in prior pedestrian
    # renders. These values are rendering estimates, not measured PBR data.
    if graduate and role == "glass":
        bsdf.inputs["Roughness"].default_value=.65
        bsdf.inputs["Metallic"].default_value=.02
    return m

def role(p):
    if p.get("role") in ("glass","metal","ledge","wall"):return p["role"]
    if p["colour"] in ("#4c777a","#41616b"):return "glass"
    if p["depth"]>=.135:return "ledge"
    if p["depth"]>=.07:return "metal"
    return "wall"

def needs_chamfer(building_id, role, colour, graduate=False):
    if role not in ("metal", "ledge"):
        return False
    if role == "metal":
        # Reuse the existing RC21/BOIC straight-solid frame optimization.
        if graduate:
            return False
        if int(building_id) in (136242911, 136186601, 136961695, 137110020, 639992759):
            return False
        # C5: the repeated curtain-wall grid dominates the near mesh. Keep the
        # separate central glazed-core framing (#344b50) and all ledges chamfered.
        if int(building_id) == 397201294 and colour == "#252c33":
            return False
    return True

def panel_box(p,center):
    # Explicit eight-corner solids for sloping glass and angled mullions.
    if "vertices" in p:
        vertices=p["vertices"]
        assert len(vertices)==8 and all(len(v)==3 and all(math.isfinite(n) for n in v) for v in vertices)
        return [(x-center[0],-(z-center[1]),y) for x,y,z in vertices]
    # Preserve the source facade layout. Wall panels are very thin; separate
    # window glass/frame/sills have real depth and chamfered edges.
    depth=p["depth"];r=role(p)
    thickness={"wall":.024,"glass":.045,"metal":.045,"ledge":.11}[r]
    back=p.get("back",max(.008,depth-thickness))
    assert math.isfinite(back) and math.isfinite(depth) and back<depth
    def v(x,y,d):
        return (p["a"][0]-center[0]+p["ux"]*x+p["nx"]*d,
                -(p["a"][1]-center[1]+p["uz"]*x+p["nz"]*d),y)
    a,b,c,d=p["x1"],p["x2"],p["y1"],p["y2"]
    return [v(x,y,z) for z in (back,depth) for x,y in ((a,c),(b,c),(b,d),(a,d))]
faces=((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))

for plan in plans:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    portal=(plan["id"]==135973505 and plan.get("scope")=="portal-only-not-runtime"
            and plan.get("materialRevision")=="student-union-pbr-v2")
    graduate=(int(plan["id"]) in (136243064,136243065,136243081,136243098)
              and plan.get("scope")=="graduate-candidate-not-runtime"
              and plan.get("planVersion")=="graduate-veranda-grade-candidate-v4")
    groups=defaultdict(list)
    for p in plan["panels"]:groups[(role(p),p["colour"])].append(p)
    for (r,colour),panels in groups.items():
        verts=[];polys=[]
        for p in panels:
            offset=len(verts);verts.extend(panel_box(p,plan["center"]))
            polys.extend(tuple(offset+i for i in face) for face in faces)
        mesh=bpy.data.meshes.new(r+"-mesh");mesh.from_pydata(verts,[],polys);mesh.update()
        obj=bpy.data.objects.new(r+"-"+colour[1:],mesh);bpy.context.collection.objects.link(obj)
        obj.data.materials.append(material(colour,r,portal,graduate))
        # Recalculate outward normals for all disconnected solids.
        import bmesh
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
        # RC21, BOIC and LG Research repeat narrow window frames over the footprint.
        # Reuse the BOIC/LG optimization for RC21's two metal frame groups.
        # Keep the full solid depth, material and normals; only metal chamfers
        # are omitted. Sill/roof ledge chamfers and other buildings are unchanged.
        if needs_chamfer(plan["id"],r,colour,graduate):
            bevel=obj.modifiers.new("Architectural edge chamfer","BEVEL")
            # CI 46912579260: two-segment RC21 export exceeded the 12 MB cap
            # (255648 triangles, 15273276 bytes). One planar chamfer retains
            # the same width, positions and material roles with fewer faces.
            # Keep the actual GLB budget gate below; never publish an oversized model.
            bevel.width=.012 if r=="metal" else .018;bevel.segments=1;bevel.limit_method="ANGLE"
            bevel.angle_limit=math.radians(25)
        obj.select_set(True)
    # Shared open frame beam plan; independent solid geometry, no photo pixels.
    from mathutils import Vector
    tower_groups=defaultdict(list)
    for beam in plan.get("tower",[]):tower_groups[beam["colour"]].append(beam)
    for colour,beams in tower_groups.items():
        verts=[];polys=[]
        for beam in beams:
            def local(p):return Vector((p[0]-plan["center"][0],-(p[2]-plan["center"][1]),p[1]))
            a,b=local(beam["a"]),local(beam["b"])
            axis=(b-a).normalized()
            ref=Vector((0,0,1)) if abs(axis.z)<.9 else Vector((1,0,0))
            u=axis.cross(ref).normalized()*beam["width"]/2
            v=axis.cross(u).normalized()*beam["width"]/2
            offset=len(verts)
            verts.extend(tuple(p+i*u+j*v) for p in (a,b) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1)))
            polys.extend(tuple(offset+i for i in face) for face in faces)
        mesh=bpy.data.meshes.new("clock-tower-mesh");mesh.from_pydata(verts,[],polys);mesh.update()
        obj=bpy.data.objects.new("clock-tower-"+colour[1:],mesh);bpy.context.collection.objects.link(obj)
        obj.data.materials.append(material(colour,"metal" if colour!="#c9bfb0" else "wall"))
        import bmesh
        bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(mesh);bm.free()
    name=str(plan["id"])
    bpy.ops.wm.save_as_mainfile(filepath=str((authoring/(name+".blend")).resolve()))
    file=target/(name+".glb")
    bpy.ops.export_scene.gltf(filepath=str(file.resolve()),export_format="GLB",export_apply=True)
    # Validate the actual exported GLB header, geometry budgets and material data.
    raw=file.read_bytes()
    magic,version,total=struct.unpack_from("<4sII",raw)
    assert magic==b"glTF" and version==2 and total==len(raw)
    n,kind=struct.unpack_from("<I4s",raw,12);assert kind==b"JSON"
    gltf=json.loads(raw[20:20+n])
    tris=sum(gltf["accessors"][p["indices"]]["count"]//3 for m in gltf["meshes"] for p in m["primitives"] if "indices" in p)
    assert 0<tris<=300000 and len(raw)<12000000,(name,tris,len(raw))
    assert len(gltf.get("materials",[]))>=4
    if graduate:
        # Check the actual GLB, including the new bars, rather than just
        # the chamfer predicate. Preserve ledge bevels and the 4 material groups.
        metal_count=sum(len(panels) for (r, _), panels in groups.items() if r=="metal")
        metal=[p for m in gltf["meshes"] for p in m["primitives"]
               if gltf["materials"][p["material"]]["name"].startswith("metal ")]
        metal_tris=sum(gltf["accessors"][p["indices"]]["count"]//3 for p in metal)
        assert metal_count>0 and metal_tris==12*metal_count
        assert tris<=55000 and len(raw)<=3500000, (name,tris,len(raw))
    if int(plan["id"]) == 397201294:
        # Verify the real GLB, not just the branch predicate: each unchanged
        # disconnected grid box has 12 triangles without the planar bevel.
        count = sum(len(panels) for (r, colour), panels in groups.items()
                    if r == "metal" and colour == "#252c33")
        grid = [p for m in gltf["meshes"] for p in m["primitives"]
                if gltf["materials"][p["material"]]["name"] == "metal #252c33"]
        assert count > 0 and grid
        grid_tris = sum(gltf["accessors"][p["indices"]]["count"]//3 for p in grid)
        assert grid_tris == count * 12, ("C5 grid triangles", grid_tris, count)
    manifest["models"].append({"osm":plan["id"],"name":plan["name"],"file":name+".glb","center":plan["center"],"ring":plan["ring"],"height":plan["height"],"floors":plan["floors"],"panels":len(plan["panels"]),"planVersion":plan.get("planVersion"),"towerBeams":len(plan.get("tower",[])),"frontage":plan.get("frontage"),"portalBottom":plan.get("portalBottom"),"triangles":tris,"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest(),"reference":plan["reference"],"page":plan.get("page"),"status":"reference-informed-schematic"})
    if graduate:
        # Preserve the staged scope and DEM base for an explicit runtime pilot.
        # This does not publish a model to the production manifest.
        manifest["models"][-1].update(scope=plan["scope"],gradeBaseY=plan["grade"]["baseY"])
    print("BLENDER_MODEL",name,tris,len(raw),flush=True)
(target/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
