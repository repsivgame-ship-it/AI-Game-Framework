"""Run inside Blender, not regular Python. Convert or compose real imported models."""
import bpy, json, sys
from pathlib import Path
from mathutils import Vector
args=json.loads(Path(sys.argv[sys.argv.index("--")+1]).read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
def load(file):
    before=set(bpy.data.objects)
    ext=Path(file).suffix.lower()
    if ext in (".glb",".gltf"): bpy.ops.import_scene.gltf(filepath=file)
    elif ext==".fbx": bpy.ops.import_scene.fbx(filepath=file)
    elif ext==".obj": bpy.ops.wm.obj_import(filepath=file)
    elif ext==".ply": bpy.ops.wm.ply_import(filepath=file)
    elif ext==".stl": bpy.ops.wm.stl_import(filepath=file)
    elif ext==".blend":
        with bpy.data.libraries.load(file, link=False) as (src,dst):
            dst.objects=list(src.objects)
        for obj in dst.objects:
            if obj: bpy.context.collection.objects.link(obj)
    else: raise ValueError("Unsupported model: "+ext)
    return list(set(bpy.data.objects)-before)
for item in args["models"]:
    objects=load(item["file"])
    if not any(o.type=="MESH" for o in objects): raise RuntimeError("No mesh imported")
    parent=bpy.data.objects.new(item.get("name","Imported asset"),None)
    bpy.context.collection.objects.link(parent)
    for o in objects:
        if o.parent is None: o.parent=parent
    parent.location=item.get("position",[0,0,0])
    parent.rotation_euler=item.get("rotation",[0,0,0])
    s=item.get("scale",1.0)
    parent.scale=(s,s,s) if isinstance(s,(int,float)) else s
    if item.get("decimate",1)<1:
        for obj in objects:
            if obj.type=="MESH" and not obj.data.shape_keys:
                mod=obj.modifiers.new("AGF decimation","DECIMATE")
                mod.ratio=item["decimate"]
                bpy.context.view_layer.objects.active=obj
                bpy.ops.object.modifier_apply(modifier=mod.name)
bpy.context.view_layer.update()
if args.get("blend"): bpy.ops.wm.save_as_mainfile(filepath=args["blend"])
bpy.ops.export_scene.gltf(filepath=args["output"],export_format="GLB",export_animations=True)
if args.get("preview"):
    # Studio preview of existing artwork, not generated substitute geometry.
    meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    pts=[o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
    lo=Vector(tuple(min(v[i] for v in pts) for i in range(3)))
    hi=Vector(tuple(max(v[i] for v in pts) for i in range(3)))
    center=(lo+hi)/2
    radius=max((hi-lo).length,0.01)
    bpy.ops.object.camera_add(location=center+Vector((1.5,-2,1.3))*radius)
    camera=bpy.context.object
    camera.rotation_euler=(center-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.lens=48
    camera.data.clip_start=max(radius/1000,.0001)
    camera.data.clip_end=max(100,radius*20)
    scene=bpy.context.scene
    scene.camera=camera
    scene.world=bpy.data.worlds.new("Studio")
    scene.world.color=(.25,.25,.25)
    for offset,power in [((2,-3,4),900),((-3,-1,2),450),((0,3,3),650)]:
        bpy.ops.object.light_add(type="AREA",location=center+Vector(offset)*radius)
        light=bpy.context.object
        light.rotation_euler=(center-light.location).to_track_quat("-Z","Y").to_euler()
        light.data.energy=power*radius*radius
        light.data.shape="DISK"; light.data.size=radius*2
    scene.render.engine="CYCLES"
    scene.cycles.samples=12; scene.cycles.use_denoising=False
    scene.render.resolution_x=512;scene.render.resolution_y=512;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    scene.render.filepath=args["preview"]
    bpy.ops.render.render(write_still=True)
print("AGF Blender export complete")
