"""Blender background smoke asset. Units in metres, Z up before glTF export."""
from pathlib import Path
from random import Random
import bpy
from mathutils import Vector, noise

out = Path(__file__).resolve().parents[2] / "public/models/rocks/sayram-shingle.glb"
out.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = Random(128)
mat = bpy.data.materials.new("Lake gneiss")
if bpy.app.version < (5, 0, 0):
    mat.use_nodes = True
nodes = mat.node_tree.nodes
bsdf = nodes.get("Principled BSDF")
bsdf.inputs["Roughness"].default_value = .81
vertex = nodes.new("ShaderNodeVertexColor")
vertex.layer_name = "Strata"
mat.node_tree.links.new(vertex.outputs[0], bsdf.inputs["Base Color"])
for index in range(8):
    i=index%4
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4 if index<4 else 3, radius=1)
    obj = bpy.context.object
    obj.name = f"Shingle_{index}"
    mesh = obj.data
    mesh.materials.append(mat)
    tint = mesh.color_attributes.new(name="Strata", type="FLOAT_COLOR", domain="POINT")
    offset = Vector((i*5., 2., -4.))
    tilt = rng.uniform(-.24,.24)
    for v in mesh.vertices:
        p = v.co.copy()
        # Fracture planes followed by finer weathering.
        k = max(.82,abs(p.x+.19*p.y),abs(p.y-.17*p.z),abs(p.z+tilt*p.x))
        q = p*(.88/k + .13*noise.noise(p*1.65+offset)+.046*noise.noise(p*6+offset))
        q.z *= .42 + .08*i
        q.y *= .66 + .065*i
        v.co = q
        band = noise.noise(Vector((q.x, q.y, 13*(q.z+tilt*q.x)))+offset)
        vcolor = .21 + .11*band + .09*noise.noise(q*16+offset) + .07*q.z
        tint.data[v.index].color = (vcolor*1.05,vcolor,vcolor*.91,1)
    for face in mesh.polygons:
        face.use_smooth=True
    mesh.update()
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB',export_yup=True,
                         export_texcoords=False, export_normals=True, export_materials='EXPORT')
print("Exported",out, out.stat().st_size)
