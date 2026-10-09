"""Build the Kalajun demo map from saved OSM responses, without network access."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/source'
TARGET = ROOT / 'public/data'

def read(name):
    return json.loads((SOURCE / name).read_text(encoding='utf-8'))['elements']

def write(name, data):
    (TARGET / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

def coords(element):
    return [[p['lon'], p['lat']] for p in element['geometry']]

roads = read('osm-kalajun.json')
south = read('osm-kalajun-south.json')
places = read('osm-kalajun-place.json')
features = []
for e in roads + south:
    if e['type'] == 'way':
        features.append({'type':'Feature', 'properties':{'kind':'road','osmId':f"way/{e['id']}", 'highway':e['tags']['highway']}, 'geometry':{'type':'LineString','coordinates':coords(e)}})
for e in places + south:
    if e['type'] == 'node':
        name = {12925322201:'东门游客中心',9233707217:'鲜花台'}.get(e['id'],'')
        if name:
            features.append({'type':'Feature','properties':{'kind':'place','name':name,'osmId':f"node/{e['id']}", 'photoLocation':False},'geometry':{'type':'Point','coordinates':[e['lon'],e['lat']]}})
write('map.geojson', {'type':'FeatureCollection','features':features})
by_id = {e['id']:e for e in roads}
route = coords(by_id[1508130727]) + coords(by_id[1299163900])[1:]
write('route.geojson', {'type':'Feature','properties':{'illustrative':True,'name':'交互示意路线·非实际轨迹','basedOnWays':[1508130727,1299163900],'photoCoordinatesKnown':False,'navigationSuitable':False},'geometry':{'type':'LineString','coordinates':route}})
write('sources.json', {
    'source':'© OpenStreetMap contributors','license':'ODbL 1.0',
    'licenseUrl':'https://www.openstreetmap.org/copyright','retrievedAt':'2026-10-05',
    'coordinates':'WGS84 longitude,latitude','endpoint':'https://overpass-api.de/api/interpreter',
    'queries':['[out:json][timeout:15];node(12925322201);out;',
               '[out:json][timeout:5];way[highway](43.09,82.13,43.095,82.14);out geom;',
               '[out:json][timeout:5];(node(9233707217);way[highway](43.032,82.185,43.035,82.190););out geom;'],
    'route':'Two connected OSM roads used to demonstrate scroll progress only, NOT the user route or photo locations. One road has private access; this is not navigation guidance.',
    'coverage':'Selected roads and reference landmarks in eastern Kalajun. Incomplete regional map; no terrain elevation.',
    'rawSources':['assets/source/osm-kalajun.json','assets/source/osm-kalajun-place.json','assets/source/osm-kalajun-south.json']
})
print(f'Prepared {len(features)} features, {len(route)} route vertices.')
