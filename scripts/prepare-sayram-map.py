"""Convert saved OSM responses; no network or personal location data required."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/source'
TARGET = ROOT / 'public/data'

def read(name):
    return json.loads((SOURCE / name).read_text(encoding='utf-8'))

def coords(element):
    return [[p['lon'], p['lat']] for p in element['geometry']]

def feature(kind, geometry, **properties):
    return {'type': 'Feature', 'properties': {'kind': kind, **properties}, 'geometry': geometry}

def write(name, data):
    (TARGET / name).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

lake = read('osm-lake-relation.json')['elements'][0]
members = sorted(lake['members'], key=lambda m: m['role'] != 'outer')
rings = [coords(m) for m in members if m.get('geometry')]
features = [feature('water', {'type': 'Polygon', 'coordinates': rings}, name='赛里木湖', osmId='relation/35887')]
roads = read('osm-roads.json')['elements']
allowed = {'motorway', 'motorway_link', 'secondary', 'secondary_link', 'tertiary', 'unclassified'}
for road in roads:
    if road.get('tags', {}).get('highway') in allowed:
        features.append(feature('road', {'type': 'LineString', 'coordinates': coords(road)}, name=road['tags'].get('name', ''), osmId=f"way/{road['id']}"))
write('map.geojson', {'type': 'FeatureCollection', 'features': features})
by_id = {r['id']: r for r in roads}
# Sample itinerary follows two real eastern shore roads. It is not a GPS track.
route = list(reversed(coords(by_id[1417532064]))) + list(reversed(coords(by_id[1095623395])))
write('route.geojson', feature('route', {'type': 'LineString', 'coordinates': route}, illustrative=True, name='示意路线·非实际轨迹', basedOnWays=[1417532064,1095623395]))
write('sources.json', {
    'source': '© OpenStreetMap contributors',
    'license': 'ODbL 1.0', 'licenseUrl': 'https://www.openstreetmap.org/copyright',
    'retrievedAt': '2026-09-27', 'coordinates': 'WGS84 longitude,latitude',
    'endpoint': 'https://overpass-api.de/api/interpreter',
    'queries': ['[out:json][timeout:10];rel(35887);out geom;', '[out:json][timeout:15];way[highway](44.56,81.35,44.63,81.40);out geom;'],
    'lake': 'https://www.openstreetmap.org/relation/35887',
    'route': 'Demo narrative along real eastern-shore road geometry; not the user itinerary or photo locations.',
    'coverage': 'Lake and selected eastern roads only; no terrain elevation data.',
    'rawSources': ['assets/source/osm-lake-relation.json','assets/source/osm-roads.json']
})
print(f'Prepared {len(features)} features and {len(route)} route vertices.')
