"""Build the Qiafuqihai reservoir polygon from the cached OSM relation.

Source: https://www.openstreetmap.org/relation/2498234 (ODbL).
Refresh assets/source/osm-tekes-reservoir.xml from the OSM API /full endpoint.
"""
import json
from pathlib import Path
import xml.etree.ElementTree as ET
import urllib.request

root = Path(__file__).resolve().parents[1]
source = root / 'assets/source/osm-tekes-reservoir.xml'
if not source.exists():
    source.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen('https://api.openstreetmap.org/api/0.6/relation/2498234/full', timeout=45) as response:
        source.write_bytes(response.read())
osm = ET.parse(source).getroot()
nodes = {n.attrib['id']: [float(n.attrib['lon']), float(n.attrib['lat'])] for n in osm.findall('node')}
ways = {w.attrib['id']: [n.attrib['ref'] for n in w.findall('nd')] for w in osm.findall('way')}
relation = osm.find("relation[@id='2498234']")
parts = [ways[m.attrib['ref']][:] for m in relation.findall('member') if m.attrib.get('role') == 'outer']
ring = parts.pop(0)
while parts:
    for i, part in enumerate(parts):
        if part[0] == ring[-1]:
            ring.extend(part[1:])
        elif part[-1] == ring[-1]:
            ring.extend(part[-2::-1])
        else:
            continue
        parts.pop(i)
        break
    else:
        raise ValueError('OSM outer ways no longer form one connected ring')
assert ring[0] == ring[-1], 'Reservoir boundary must be closed'
data = {'type': 'FeatureCollection', 'features': [{'type': 'Feature', 'properties': {
    'kind': 'water', 'name': '特克斯湖（恰甫其海）',
    'source': 'https://www.openstreetmap.org/relation/2498234',
    'license': 'ODbL-1.0', 'accessed': '2026-10-12'
}, 'geometry': {'type': 'Polygon', 'coordinates': [[nodes[n] for n in ring]]}}]}
(root / 'public/data/tekes-water.geojson').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'Wrote reservoir boundary: {len(ring)} points')
