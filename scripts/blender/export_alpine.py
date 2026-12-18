"""Run with Blender --background --factory-startup --python scripts/blender/export_alpine.py."""
from pathlib import Path
from math import sin, cos, pi, exp, hypot
from random import Random
import bpy
from mathutils import Vector, noise

root = Path(__file__).resolve().parents[2] / 'public/models'
bpy.ops.wm.read_factory_settings(use_empty=True)
noise.seed_set(39)
rng = Random(9401)
r = rng.random
material = bpy.data.materials.new('Alpine')
if bpy.app.version < (5,0,0):
    material.use_nodes = True
nodes = material.node_tree.nodes
vertex = nodes.new('ShaderNodeVertexColor')
vertex.layer_name = 'Pigment'
bsdf = nodes.get('Principled BSDF')
bsdf.inputs['Roughness'].default_value = .82
material.node_tree.links.new(vertex.outputs[0],bsdf.inputs['Base Color'])
verts, faces, colors, coords = [], [], [], []

def vert(p, color, uv=(.02,.25)):
    verts.append(p)
    colors.append((*color,1))
    coords.append((uv[0],1-uv[1]))
    return len(verts)-1

def grid(a,n):
    for j in range(n-1):
        i=a+j
        faces.append((i,i+1,i+n+1,i+n))

def finish(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    if colors:
        mesh.materials.append(material)
        tint=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
        tint.data.foreach_set('color',[c for row in colors for c in row])
        uv=mesh.uv_layers.new()
        uv.data.foreach_set('uv',[v for loop in mesh.loops for v in coords[loop.vertex_index]])
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    mesh.update()
    bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))
    for a in (verts,faces,colors,coords):
        a.clear()

def save(path):
    dest=root/path
    dest.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',export_yup=True,export_normals=True)
    print(dest,dest.stat().st_size)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()

# Each tree is one instance-ready mesh. Folded boughs sample the existing
# needle atlas. Inner shoots hang in curtains, the leader curves upward.
for kind in range(3):
    taper=[.113,.147,.123][kind]
    lean=(kind-1)*.017
    for i,z in enumerate([-.025,.036,.18,.51,.84,1.01]):
        radius=[.021,.014,.011,.007,.003,.0007][i]
        for j in range(10):
            a=j*pi/5
            bark=.05+.055*r()
            vert((lean*z*z+radius*cos(a),radius*sin(a),z),(bark,bark*.63,bark*.4))
        if i:
            for j in range(10):
                k=(i-1)*10+j
                q=(i-1)*10+(j+1)%10
                faces.append((k,q,q+10,k+10))
    for i in range(23):
        t=i/23
        for j in range(8-int(t**3*4)):
            if r()<.055: continue
            a=i*2.39996+j*.786+r()*.38
            z=.127+(.073 if kind==0 else .018)+(.77 if kind==0 else .84)*t+r()*.032
            length=taper*(1-t**1.42)**.79*(.68+.45*r())
            sag=.16+.4*r()-.27*t
            tint=(.54+.46*r())*(.7+.4*t)
            def spray(origin,az,l,w,drop,light,side):
                for k in range(4):
                    u=k/3
                    for edge in [-1,0,1]:
                        b=w*edge*(1-.46*u)
                        height=l*(.27*u*u-drop*u)-abs(b)*(.72+.52*side)
                        point=(origin[0]+cos(az)*u*l-sin(az)*b,origin[1]+sin(az)*u*l+cos(az)*b,origin[2]+height)
                        lum=light*(.56+.49*u+.14*(edge==0))
                        vert(point,((.042+.165*u)*lum,(.125+.209*u)*lum,(.064+.044*u)*lum),(u,.25+edge*.247))
                    if k: grid(len(verts)-6,3)
            spray((lean*z*z,0,z),a,length,length*.53,sag,tint,0)
            if i<19:
                for sign in (-1,1):
                    d=.34+.28*r()
                    branch=(lean*z*z+cos(a)*length*d,sin(a)*length*d,z+length*(.27*d*d-sag*d))
                    spray(branch,a+sign*(.71+.32*r()),length*.48,length*.265,sag+.65,tint,1)
    finish(f'Spruce_{kind}')

for kind in range(2):
    for j in range(24):
        a=j*2.4
        h=.38+.62*r()
        reach=.17+.61*(1-h)+.22*r()
        def stem(t):
            return Vector((cos(a)*reach*t,sin(a)*reach*t,h*(1.36*t-.36*t*t)-.065))
        for t in (0,.56,1):
            for side in (-1,1):
                vert(stem(t)+Vector((sin(a),-cos(a),0))*side*.009,(.08,.051,.02))
            if t: grid(len(verts)-4,2)
        for k in range(17):
            t=.2+.8*r()
            angle=a+k*2.4
            p=stem(t)
            length=(.083+.11*r())*(1+.19*kind)
            axis=Vector((cos(angle),sin(angle),.08+.74*r()))*length
            cross=Vector((-sin(angle),cos(angle),.13))*(.37*length)
            light=(.25+.73*t)*(.63+.54*r())
            for u,w in ((0,0),(.48,-1),(1,0),(.52,1)):
                col=(.13+.09*kind,.28+.075*kind,.046+.04*r())
                vert(p+axis*u+cross*w,tuple(c*light*(.64+.53*u) for c in col))
            n=len(verts)-4
            faces.append((n,n+1,n+2,n+3))
    finish(f'Shrub_{kind}')
save('vegetation/alpine.glb')

# Xiata massif. Curved buttresses feed branching gullies and an inset
# glacial trough. Front edge disappears under the existing valley shoulders.
def N(x,y):
    return noise.noise(Vector((x,y,2.723)),noise_basis='PERLIN_ORIGINAL')
peaks=[(-285,130,104),(-214,151,101),(-144,159,79),(-109,126,62),
       (-59,171,96),(-22,196,90),(30,158,91),(72,177,78),(125,138,91),(193,157,105),(260,133,102)]
nx,ny=289,81
for i in range(ny):
    v=i/(ny-1)
    for j in range(nx):
        x=(j/(nx-1)-.5)*660
        drift=x+18*v*sin(.026*x)+44*v+11*N(x/37,v*3)
        crest=max(h*(1-.37*abs((drift-a)/w)**.78) for a,h,w in peaks)
        fold=drift+12*N(drift*.016,3*v)+3*N(drift*.071,8*v)
        channels=sum((.26-abs(N(fold*f/22,1.65*f*v)))/f**.82 for f in [1,2,4,8,16])
        tongue=exp(-((drift+78-34*v)/(16+23*v))**2)
        height=(crest+26*channels+3*N(x/6,v*26))*(1-v)**1.13-11*v
        height-=tongue*44*sin(pi*v)**1.34
        height+=sin(v*pi)*(13*N(x*.024+2*v,5*v)+7*N(x*.06-4*v,11*v))
        height*=min(1,(330-abs(x))/58)
        depth=565-207*v+18*N(x/82,v)+12*sin(x/34+v)+tongue*24
        verts.append((x,depth,height))
        if i and j:
            k=i*nx+j
            faces.append((k-nx-1,k-1,k,k-nx))
finish('Muzart')
save('terrain/xiata.glb')
