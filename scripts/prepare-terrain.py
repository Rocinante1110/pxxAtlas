"""Build a local Mercator hillshade from real elevation; no photo processing."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json, math, urllib.request
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
cache=root/'assets/source/terrain'; cache.mkdir(parents=True,exist_ok=True)
out=root/'public/data'; z=7; n=2**z
def download(url,dest):
 if dest.exists():return
 urls=[url]
 if 'raw.githubusercontent.com/nvkelso/natural-earth-vector/master/' in url:
  urls.append(url.replace('raw.githubusercontent.com/nvkelso/natural-earth-vector/master/','cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/'))
 error=None
 for source in urls:
  for attempt in range(3):
   try:
    with urllib.request.urlopen(source,timeout=45) as response:content=response.read()
    temp=dest.with_suffix(dest.suffix+'.tmp');temp.write_bytes(content);temp.replace(dest);return
   except Exception as caught:error=caught
 raise error
def tile(lon,lat):
 return int((lon+180)/360*n),int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
x0,y0=tile(75,49); x1,y1=tile(91,38)
def fetch(item):
 x,y=item; dest=cache/f'{z}-{x}-{y}.png'
 download(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',dest)
 return x,y,np.asarray(Image.open(dest).convert('RGB'),dtype=float)
height=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
with ThreadPoolExecutor(max_workers=8) as pool:
 for x,y,rgb in pool.map(fetch,[(x,y) for y in range(y0,y1+1) for x in range(x0,x1+1)]):
  height[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768
# Exaggerated illumination, geographically faithful elevation. Muted ink/paper palette.
dy,dx=np.gradient(height,750)
shade=np.clip((-.65*dx-.65*dy+1)/np.sqrt(dx*dx+dy*dy+1),.1,1.3)
base=np.array([229,229,211])[None,None,:]
rgb=np.clip(base+(shade[:,:,None]-.85)*48-np.clip(height[:,:,None]/5000,0,1)*np.array([20,19,12]),0,255).astype('uint8')
Image.fromarray(rgb).save(out/'terrain.webp','WEBP',quality=90,method=6)
def lat(y):return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/n))))
bounds=[x0/n*360-180,lat(y1+1),(x1+1)/n*360-180,lat(y0)]
features=[]
for name,kind in [('ne_10m_lakes','water'),('ne_10m_rivers_lake_centerlines','river')]:
 dest=cache/f'{name}.geojson';url=f'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/{name}.geojson'
 download(url,dest)
 data=json.loads(dest.read_text(encoding='utf-8'))
 def points(value):
  if len(value)>=2 and isinstance(value[0],(int,float)):yield value
  else:
   for child in value:yield from points(child)
 for f in data['features']:
  if not f['geometry']:continue
  pts=list(points(f['geometry']['coordinates']))
  if any(75<=p[0]<=91 and 38<=p[1]<=49 for p in pts):
   features.append({'type':'Feature','properties':{'kind':kind,'name':f['properties'].get('name','')},'geometry':f['geometry']})
water={'type':'FeatureCollection','features':features}
(out/'regional-water.geojson').write_text(json.dumps(water,separators=(',',':')),encoding='utf-8')
meta={'bounds':bounds,'image':'/data/terrain.webp','zoom':z,'accessed':'2026-10-09','terrainSource':'https://registry.opendata.aws/terrain-tiles/','terrainAttribution':'Mapzen; SRTM/GMTED2010 courtesy of USGS; ETOPO1 NOAA','terrainLicense':'https://github.com/tilezen/joerd/blob/master/docs/attribution.md','waterSource':'https://github.com/nvkelso/natural-earth-vector','waterLicense':'https://www.naturalearthdata.com/about/terms-of-use/','waterAttribution':'Made with Natural Earth (public domain)','processing':'Decoded Terrarium elevation, Mercator mosaic, muted hillshade with exaggerated illumination; geographic features unchanged. Regional illustration, not navigation.'}
(out/'terrain.json').write_text(json.dumps(meta,indent=2),encoding='utf-8')
print(json.dumps({'tiles':(x1-x0+1)*(y1-y0+1),'features':len(features),'bounds':bounds,'bytes':(out/'terrain.webp').stat().st_size}))
