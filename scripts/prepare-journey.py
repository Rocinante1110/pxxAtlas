"""Prepare selected real photos and truthful location metadata. Source files are read-only."""
from pathlib import Path
from PIL import Image,ImageOps
import json
root=Path(__file__).resolve().parents[1]
# Once the owner starts curating, journey.json is the editorial source of truth.
# Re-running the initial importer must not restore removed photos or overwrite
# captions, covers, or poster-only chapters. Web copies are already prepared.
previous=root/'public/data/journey.json'
if previous.exists():
 curated=json.loads(previous.read_text(encoding='utf-8'))
 if curated.get('editorialSelection'):
  assets=[p['src'] for c in curated['chapters'] for p in c['photos']]
  assets += [c['poster']['src'] for c in curated['chapters'] if c.get('poster')]
  if curated.get('cover'): assets.append(curated['cover']['src'])
  assets += [p['src'] for p in curated.get('prologue',{}).values()]
  if curated.get('arrival'): assets.append(curated['arrival']['road']['src'])
  missing=[src for src in assets if not (root/'public'/src.lstrip('/')).is_file()]
  if missing: raise SystemExit('Missing curated assets: '+', '.join(missing))
  print(json.dumps({'mode':'preserved-editorial-selection','chapters':len(curated['chapters']),'photos':sum(len(c['photos']) for c in curated['chapters'])}))
  raise SystemExit(0)
rows=json.loads((root/'assets/review/2026-10-09/usb-inventory.json').read_text(encoding='utf-8'))['photos']
media=root/'public/media/journey';media.mkdir(parents=True,exist_ok=True)
spec=[
 ('sayram','赛里木湖','6 月 13—14 日','湖岸与沿途',[81.14,44.68],[61,59,66,6,145]),
 ('xiata','夏塔','6 月 15 日','雪山、松林与同行的人',[80.833,42.468],[79,72,87,83,84,92]),
 ('kalajun','喀拉峻','6 月 16 日','草原与远山',[82.197,43.022],[102,103,100,24,110,143]),
 ('tekes','特克斯湖','6 月 17 日','恰甫其海',[82.42814,43.2331],[115]),
 ('kurdening','库尔德宁','6 月 17 日','林间与溪流',[82.978889,43.070833],[116,32,36,119,123]),
 ('duku','独库公路','6 月 18 日','一路向南',[83.72,42.90],[126,127,131]),
 ('epilogue','街巷与归途','6 月 19—20 日','库车花帽巷 · 前往博斯腾湖途中',[85.053346,41.8089485],[132,133]),
]
captions={46:'湖岸与远山',61:'花海、湖水和天幕',59:'湖边的人',66:'车窗里的湖景',6:'同行者的合影',145:'车内片段',79:'雪峰与松林',72:'林间合影',83:'雪山前的休息时刻',84:'石间的小动物',92:'离开夏塔后，昭苏至特克斯途中遇见彩虹',102:'草原上的光影',103:'四个人，四部手机',100:'草坡下的森林',24:'骑马经过草原',110:'沿着草原小路',143:'猎鹰台留影',115:'特克斯湖，也叫恰甫其海',116:'山谷里的花',32:'林间溪流',36:'骑马时的影子',119:'溪边的狗与马',123:'库尔德宁沿途的晚光',126:'山间弯道',127:'草原公路',131:'山谷中的道路',132:'库车花帽巷',133:'前往博斯腾湖途中'}
captions[87]='大家趴在树干上的合影'
chapters=[];sources=[]
for cid,title,date,subtitle,center,ids in spec:
 photos=[]
 for i,n in enumerate(ids):
  r=rows[n-1];pid=f'P{n:03d}';dest=media/f'{pid}.webp'
  with Image.open(r['path']) as im:
   im=ImageOps.exif_transpose(im).convert('RGB');im.thumbnail((2304,3000) if n==87 else (2000,1600));w,h=im.size;im.save(dest,'WEBP',quality=90 if n==87 else 85,method=6)
  gps=r.get('gps');gps=[gps[1],gps[0]] if gps else None
  photos.append({'id':pid,'src':f'/media/journey/{pid}.webp','width':w,'height':h,'alt':captions[n],'caption':captions[n],'gps':gps,'locationBasis':'照片定位' if gps else '用户确认地点','role':'opening' if i==0 else 'photo'})
  sources.append({'id':pid,'file':r['file'],'original':r['path'],'chapter':cid,'selected':True,'gps':gps,'time':r.get('time'),'bytes':dest.stat().st_size})
 chapters.append({'id':cid,'title':title,'date':date,'subtitle':subtitle,'center':center,'locationPrecision':'chapter','photos':photos})
# Centers for no-GPS regions are regional reference positions, not photography coordinates.
data={'title':'新疆','dates':'2026.06.13 — 06.20','chapters':chapters,'mapNote':'地点连线示意，非行车轨迹；无坐标照片仅关联地点范围。'}
previous=root/'public/data/journey.json'
if previous.exists():
 old=json.loads(previous.read_text(encoding='utf-8'))
 for key in ['title','opening','prologue','cover','coverPoster','coverPosterWidth','coverPosterHeight','coverPosterAlt','referenceSources']:
  if key in old:data[key]=old[key]
 for chapter in data['chapters']:
  prior=next((c for c in old.get('chapters',[]) if c['id']==chapter['id']),{})
  if 'poster' in prior:chapter['poster']=prior['poster']
(root/'public/data/journey.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
(media/'sources.json').write_text(json.dumps(sources,ensure_ascii=False,indent=2),encoding='utf-8')
raw=json.loads((root/'assets/source/osm-lake-relation.json').read_text(encoding='utf-8'))
features=[]
for e in raw.get('elements',[]):
 for m in e.get('members',[]):
  coords=[[p['lon'],p['lat']] for p in m.get('geometry',[])]
  if len(coords)>2:features.append({'type':'Feature','properties':{'kind':'water','name':'赛里木湖岸线'},'geometry':{'type':'LineString','coordinates':coords}})
(root/'public/data/journey-map.geojson').write_text(json.dumps({'type':'FeatureCollection','features':features}),encoding='utf-8')
print(json.dumps({'chapters':len(chapters),'photos':len(sources),'mediaBytes':sum(x['bytes'] for x in sources),'shorelineFeatures':len(features)}))
