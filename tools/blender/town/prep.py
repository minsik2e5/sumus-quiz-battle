"""넓힌 지도 자료: 공개 지도(Overture, 대부분 OpenStreetMap) → map.json. python prep.py <받은 폴더(building·segment·land_use·infrastructure.json)>
b 건물(앞 56채는 옛 town.json 과 같은 차례 = 모습이 안 바뀜) · r 길 · g 풀밭 · pt 점(건널목·정류장·지하철·화장실…). 좌표는 지도 점(0.6786 m)"""
import json, math, sys, os
from shapely.geometry import shape, box, Polygon, LineString, Point
from shapely.affinity import scale
SRC = sys.argv[1] + '/'; H = os.path.dirname(os.path.abspath(__file__)); LAT = math.cos(math.radians(37.334)); K = 0.6785924718
m = lambda c: [round((c[0] - 126.803) * 111320 * LAT / K, 1), round((37.3385 - c[1]) * 110950 / K, 1)]; J = lambda n: json.load(open(SRC + n + '.json')); nm = lambda r: (r.get('names') or {}).get('primary')
BX = box(380, 120, 1640, 1380); old = json.load(open(H + '/../../sian/zombie/town/town.json')); o = {'b': list(old['b']), 'r': [], 'g': [], 'pt': []}
def polys(r): g = shape(json.loads(r['geometry'])); return [Polygon([m(c) for c in p.exterior.coords]) for p in (g.geoms if g.geom_type == 'MultiPolygon' else [g]) if p.geom_type == 'Polygon']
for r in J('building'):
    for q in polys(r):
        if not q.centroid.within(BX) or q.area * K * K < 40: continue
        a = round(q.area * K * K); p = scale(q, .7, .7, origin='centroid').simplify(.8); c = [p.centroid.x, p.centroid.y]
        hit = next((b for b in old['b'] if math.hypot(b['c'][0] - c[0], b['c'][1] - c[1]) < 3), None)
        if hit: hit['f'] = r.get('num_floors'); hit['k'] = r.get('class'); continue
        o['b'].append({'p': [[round(v, 2) for v in q] for q in p.exterior.coords], 'c': [round(v, 2) for v in c], 'a': a, 'n': nm(r), 'f': r.get('num_floors'), 'k': r.get('class')})
for r in J('segment'):
    if r['subtype'] != 'road': continue
    c = [m(q) for q in json.loads(r['geometry'])['coordinates']]
    if LineString(c).intersects(BX): o['r'].append({'c': r['class'], 'n': nm(r), 'p': c})
for r in J('land_use'):
    if r['class'] in ('park', 'grass', 'garden'): o['g'] += [[list(c) for c in p.exterior.coords] for p in polys(r) if p.intersects(BX)]
for r in J('infrastructure'):
    g = shape(json.loads(r['geometry'])).centroid; c = m((g.x, g.y))
    if BX.contains(Point(c)) and r['class'] in ('crossing', 'bus_stop', 'railway_station', 'subway_entrance', 'toilets', 'fountain', 'lift_gate', 'bench', 'parking', 'bollard'): o['pt'].append([r['class'], *c])
json.dump(o, open(H + '/map.json', 'w'), ensure_ascii=False, separators=(',', ':')); print({k: len(v) for k, v in o.items()}, os.path.getsize(H + '/map.json') // 1024, 'KB')
