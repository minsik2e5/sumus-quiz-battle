import json, math, sys
SRC = (sys.argv[1] if len(sys.argv) > 1 else '.') + '/'   # get.py 가 받은 폴더
from shapely.geometry import shape, box, Polygon
from shapely.affinity import scale
LAT=math.cos(math.radians(37.334)); K=0.6785924718
def m(c): return [round((c[0]-126.803)*111320*LAT/K,1), round((37.3385-c[1])*110950/K,1)]
X0,Y0,X1,Y1=850,740,1345,1140; bx=box(X0-90,Y0-90,X1+140,Y1+130); o={'b':[],'r':[],'g':[]}
for r in json.load(open(SRC+'building.json')):
    g=shape(json.loads(r['geometry']))
    for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
        q=Polygon([m(c) for c in p.exterior.coords])
        if q.centroid.within(bx) and q.area*K*K>60: q=scale(q,.7,.7,origin='centroid').simplify(.8); o['b'].append({'p':[list(c) for c in q.exterior.coords],'c':[q.centroid.x,q.centroid.y],'a':round(q.area*K*K/.49),'n':(r['names'] or {}).get('primary')})
for r in json.load(open(SRC+'segment.json')):
    if r['subtype']!='road': continue
    g=json.loads(r['geometry']); c=[m(q) for q in g['coordinates']]
    if any(X0-90<q[0]<X1+90 and Y0-90<q[1]<Y1+90 for q in c): o['r'].append({'c':r['class'],'n':(r['names'] or {}).get('primary'),'p':c})
for r in json.load(open(SRC+'land_use.json')):
    if r['class'] in('park','grass','garden'):
        g=json.loads(r['geometry']); 
        for p in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []): o['g'].append([m(c) for c in p[0]])
json.dump(o,open('town.json','w'),ensure_ascii=False)
for b in sorted(o['b'],key=lambda b:b['c'][1]): 
    if X0<b['c'][0]<X1 and Y0<b['c'][1]<Y1: print([round(v) for v in b['c']],b['a'])
print({(r['n'],r['c']) for r in o['r'] if r['n']})
