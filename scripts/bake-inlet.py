# Compact quarter-unit distances to the OSM shoreline for the Tekes scene.
from pathlib import Path
import json
from PIL import Image, ImageDraw
import numpy as np

root = Path(__file__).resolve().parents[1]
source = root / 'public/data/tekes-water.geojson'
ring = json.loads(source.read_text(encoding='utf8'))['features'][0]['geometry']['coordinates'][0]
mask = Image.new('L', (301, 216))
ImageDraw.Draw(mask).polygon([(round(150+(x-82.42)*840), round(107.5+(43.26-y)*1150)) for x,y in ring], fill=255)
points = np.asarray(mask)>0
edges = np.zeros_like(points)
edges[:,1:] |= points[:,1:] != points[:,:-1]
edges[1:] |= points[1:] != points[:-1]
z,x = np.indices(points.shape)
distance = np.full(points.shape,10000)
for j,i in zip(*np.where(edges)):
    np.minimum(distance,(x-i)**2+(z-j)**2,out=distance)
value = np.minimum(400, np.rint(np.sqrt(distance)*8)+2).astype(int)
value[points] *= -1
(root/'world/inlet.js').write_text('// Derived from OpenStreetMap contributors, ODbL. See scripts/bake-inlet.py.\nexport const bank = new Int16Array(['+','.join(map(str,value.flat))+'])\n',encoding='utf8')
