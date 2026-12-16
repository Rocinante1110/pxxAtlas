from PIL import Image, ImageDraw
import math,json,numpy as np
def tiles(zoom,xs,ys):
 a=np.vstack([np.hstack([np.array(Image.open(f'{x}-{y}.png' if zoom==8 else root/f'assets/source/terrain/7-{x}-{y}.png'),float) for x in xs]) for y in ys])
 return a[:,:,0]*256+a[:,:,1]-32768+a[:,:,2]/256
def mx(x):return (x/360+.5)*65536
def my(y):return (1-math.asinh(math.tan(math.radians(y)))/math.pi)*32768
from pathlib import Path
root=Path(__file__).resolve().parents[1]
out=root/'world'
h=tiles(7,range(90,97),range(43,50))
h[::3,::3].astype('<i2').tofile(out/'relief.bin')
cx,cy=93.5*512,46.5*512
h=np.array(Image.fromarray(h.astype('float32')).resize((2048,2048),Image.BICUBIC))
z,x=np.gradient(h)
# Data channels only. R stores directional relief, G stores the amount
# of pooled ink in ravines. B is the water mask. No coloured basemap.
shade=(.78*x-.32*z+40)/np.sqrt(x*x+z*z+67**2)
soft=np.asarray(Image.fromarray(h).resize((256,256),Image.BILINEAR).resize((2048,2048),Image.BICUBIC),dtype='float32')
relief=np.clip(.55+(soft-h)/460,0,1)
im=Image.new('L',(2048,2048))
d=ImageDraw.Draw(im)
poly=json.load(open(root/'public/data/tekes-water.geojson',encoding='utf8'))['features'][0]['geometry']['coordinates'][0]
points=[((mx(x)-cx)*4/7+1024,(my(y)-cy)*4/7+1024) for x,y in poly]
d.polygon(points,fill=255)
def xy(points):
 return [((mx(x)-cx)*4/7+1024,(my(y)-cy)*4/7+1024) for x,y in points]
for f in json.load(open(root/'public/data/journey-map.geojson',encoding='utf8'))['features']:
 d.polygon(xy(f['geometry']['coordinates']),fill=255)
for f in json.load(open(root/'public/data/regional-water.geojson',encoding='utf8'))['features']:
 if f['geometry']['type']=='Polygon':
  d.polygon(xy(f['geometry']['coordinates'][0]),fill=255)
 if f['geometry']['type']=='MultiPolygon':
  for poly in f['geometry']['coordinates']:d.polygon(xy(poly[0]),fill=255)
 if f['properties']['name'] in ['Künes','Ile']:
  for line in f['geometry']['coordinates']:
   line_pts=[((mx(x)-cx)*4/7+1024,(my(y)-cy)*4/7+1024) for x,y in line]
   d.line(line_pts,fill=255,width=3)
data=np.stack([np.clip(125+122*shade,0,255),relief*255,np.asarray(im)],2)
Image.fromarray(data.astype('uint8')).save(out/'relief.webp',quality=87,method=5)
