import bpy, numpy as np
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parents[2]
out=root/'public/models/terrain'
renders=root/'assets/xiata-study/renders'
for folder in (out,renders): folder.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
# Relative relief and individually composed summits (east, depth, height, radii, shear).
ranges={
 'xiata':(1,[(-274,542,154,126,138,.15),(-190,505,144,94,123,-.34),(-147,544,166,83,155,-.65),(-94,501,124,57,153,-.31),(-46,565,155,98,208,.38),(-27,550,175,127,166,.46),(-8,539,172,105,141,-.36),(22,532,163,84,133,-.31),(88,540,171,95,159,-.36),(153,528,142,91,173,.12),(224,552,182,135,205,-.64)]),
 'sayram':(.81,[(-266,556,163,134,160,.4),(-214,530,187,101,168,-.32),(-177,542,171,88,145,-.54),(-96,522,134,95,163,.22),(-48,540,127,91,159,.55),(38,565,115,127,169,-.26),(100,534,159,102,175,-.28),(141,543,186,111,193,.34),(173,532,161,82,165,-.55),(260,540,123,141,142,.22)]),
 'kalajun':(.62,[(-257,539,128,154,145,.13),(-166,545,157,131,155,.27),(-100,518,135,95,125,-.54),(-67,546,166,90,150,-.44),(11,532,181,131,178,.34),(47,540,152,99,148,.42),(93,543,168,94,130,-.32),(186,537,120,113,141,-.5),(245,549,143,112,161,.22)]),
 'forest':(.76,[(-232,557,163,162,157,-.47),(-177,514,187,102,159,-.35),(-134,516,176,94,167,-.29),(-77,526,128,73,151,-.37),(2,549,149,140,182,.56),(53,536,170,102,181,.31),(110,535,158,82,145,-.21),(203,546,135,125,155,.23),(264,550,156,104,168,-.37)]),
 'pass':(.75,[(-246,538,182,92,161,.39),(-185,552,143,104,191,-.23),(-102,523,172,122,161,-.58),(-44,509,186,83,144,-.5),(-12,524,152,79,141,-.53),(46,549,126,111,171,.43),(95,533,177,75,153,.52),(150,541,145,92,157,.45),(237,527,191,106,181,-.37)])
}
def noise(x,y,seed):
 r=np.random.default_rng(seed).random((512,512))-.5
 a,b=np.floor(x).astype(int)%511,np.floor(y).astype(int)%511
 u,v=x%1,y%1
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 return (r[a,b]*(1-u)+r[a+1,b]*u)*(1-v)+(r[a,b+1]*(1-u)+r[a+1,b+1]*u)*v
def sculpt(x,y,peaks):
 X=x+12*noise(x/29,y/41,28)+4*noise(x/8,y/9,19)
 Y=y+14*noise(x/34,y/42,21)
 z=x*0-5
 for cx,cy,h,wx,wy,skew in peaks:
  u=(X-cx+skew*(Y-cy))/wx;v=(Y-cy)/wy
  d=np.maximum.reduce([abs(u+.35*v),abs(v-.26*u),abs(.72*u-.67*v)])
  z=np.maximum(z,h*(1-.93*d**.91))
 z+=11*noise(x/43,y/34,13)
 # Joined talus fans and branching couloirs
 flow=x+.27*y+29*np.sin(x/65+y/58)+9*noise(x/31,y/29,7)
 ribs=sum((.21-abs(noise(flow*f/26,y*f/59,35+f)))*f**(-.81) for f in [1,2,4,8])
 z+=np.clip(z/48,0,1)*34*ribs
 z+=np.clip(z/22,0,1)*2.8*noise(x/3,y/3,11)
 z=np.maximum(z, (y-320)*.17+11*noise(x/55,y/52,19)-7)
 z=z*np.clip((y-315)/46,0,1)*np.clip((325-abs(x))/41,0,1)-6
 # Winding ice streams. Carve the bed, flatten the channel and break its surface at icefalls.
 ice=np.zeros_like(x)
 for cx,cy,h,wx,wy,skew in peaks:
  if h<155: continue
  d=(cy-y)/wy
  axis=cx+skew*(cy-y)+9*np.sin(7*d+cx)
  width=wx*(.08+.11*d)
  bank=np.clip(1-((x-axis)/np.maximum(width,3))**2,0,1)
  ice=np.maximum(ice,bank*np.clip((d-.04)*6,0,1)*np.clip((.86-d)*5,0,1))
 rift=np.maximum(0,np.cos(.67*y+3*noise(x/17,y/21,9)+ice*2))**5
 bed=sum(np.roll(z,i,1) for i in range(-3,4))/7
 return z+ice*(.68*(bed-z)-3-2.4*rift),ice

def make(kind):
 scale,peaks=ranges[kind]
 nx,ny=(489,165) if kind=='xiata' else (301,113)
 x,y=np.meshgrid(np.linspace(-325,325,nx),np.linspace(315,650,ny))
 z,ice=sculpt(x,y,peaks)
 g=bpy.data.meshes.new(kind)
 a=np.arange(x.size).reshape(x.shape)[:-1,:-1].flatten()
 g.from_pydata(np.stack([x,y,z*scale],axis=2).reshape(-1,3).tolist(),[],np.stack([a,a+1,a+nx+1,a+nx],axis=1).tolist())
 g.polygons.foreach_set('use_smooth',[True]*len(a));g.update()
 ob=bpy.data.objects.new('Muzart' if kind=='xiata' else kind,g);bpy.context.collection.objects.link(ob)
 ob['relief']=scale
 # Snow retention based on exposure, flow, local curvature and slope.
 normal=np.empty((len(g.vertices),3),dtype='f');g.vertices.foreach_get('normal',normal.ravel())
 slope=normal[:,2].reshape(x.shape)
 concavity=((np.roll(z,2,1)+np.roll(z,-2,1)+np.roll(z,1,0)+np.roll(z,-1,0))/4-z)
 n=noise(x/5,y/6,21)
 snow=np.clip((z-86+77*(slope-.59)+concavity*7+25*n+17*noise(x/15+y/25,y/35,48)-13*normal[:,0].reshape(x.shape))/14+.55,0,1)
 snow*=np.clip((z-34)/40,0,1)
 drift=snow.copy()
 for _ in range(5):
  drift=(2*drift+sum(np.roll(drift,i,j) for j in (0,1) for i in (-1,1)))/6
 # glTF flips V. Pack smoothed retention and glacial flow independently of albedo.
 uv=g.uv_layers.new(name='IceFields')
 corners=np.empty(len(g.loops),dtype='i')
 g.loops.foreach_get('vertex_index',corners)
 uv.data.foreach_set('uv',np.column_stack([drift.ravel(),1-ice.ravel()])[corners].astype('f').ravel())
 snow=np.maximum(snow,np.clip((z-51+27*drift+20*ice)/46,0,1)*np.clip(.32+slope+.5*drift,0,1))
 rock=np.array([.129,.119,.116])*(.89+n*.59)[:,:,None]
 col=rock*(1-snow[:,:,None])+np.array([.91,.95,1])*snow[:,:,None]
 attr=g.color_attributes.new(name='RockSnow',type='FLOAT_COLOR',domain='POINT')
 attr.data.foreach_set('color',np.column_stack([col.reshape(-1,3),np.ones(x.size)]).astype('f').ravel())
 mat=bpy.data.materials.new('Alpine');nodes=mat.node_tree.nodes
 bsdf=nodes.get('Principled BSDF')
 vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='RockSnow'
 mat.node_tree.links.new(vc.outputs[0],bsdf.inputs['Base Color'])
 tex=nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=184;tex.inputs['Detail'].default_value=5
 bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.4;bump.inputs['Distance'].default_value=1.9
 mat.node_tree.links.new(tex.outputs['Fac'],bump.inputs['Height']);mat.node_tree.links.new(bump.outputs[0],bsdf.inputs['Normal'])
 bsdf.inputs['Roughness'].default_value=.86;g.materials.append(mat)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/(kind+'.glb')),use_selection=True,export_extras=True,export_format='GLB')
 return ob
models=[make(k) for k in ranges]
sc=bpy.context.scene
sc.render.engine='CYCLES';sc.cycles.samples=3;sc.cycles.use_denoising=True;sc.cycles.max_bounces=1
sc.render.resolution_x=896;sc.render.resolution_y=380;sc.render.resolution_percentage=100
sc.world=bpy.data.worlds.new('Blue air');sc.world.color=(.42,.59,.86);sc.world.use_nodes=True;sc.world.node_tree.nodes.get("Background").inputs[0].default_value=(.37,.56,.93,1)
bpy.ops.object.light_add(type='SUN',location=(200,320,300))
sun=bpy.context.object;sun.data.energy=4.7;sun.data.color=(1,.86,.69);sun.data.angle=.06
sun.rotation_euler=Vector((-1,.45,-.58)).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,0,8));cam=bpy.context.object;sc.camera=cam;cam.data.lens=39;cam.data.clip_end=1300
cam.rotation_euler=Vector((0,510,85)).to_track_quat('-Z','Y').to_euler()
for kind,ob in zip(ranges,models):
 cam.rotation_euler=Vector((0,510,85*ranges[kind][0])).to_track_quat('-Z','Y').to_euler()
 for obj in models: obj.hide_render=obj.hide_viewport=obj!=ob
 sc.render.filepath=str(renders/(ob.name+'.png'));bpy.ops.render.render(write_still=True)
