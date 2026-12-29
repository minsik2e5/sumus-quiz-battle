# 맵 넓이 정할 때: python wide.py <get.py 받은 폴더> <나갈 폴더> → grid.json(chase.js), wide.json(want.js).  넓은 동네를 4점 칸으로: 1 = 걸을 수 있음(건물·차단된 곳 아님)
import json,math,sys
from shapely.geometry import shape,box,Polygon,LineString,Point
from shapely.affinity import scale
from shapely.ops import unary_union
from shapely.prepared import prep
SRC,OUT=sys.argv[1:3]; LAT=math.cos(math.radians(37.334)); K=.6785924718
m=lambda c:[(c[0]-126.803)*111320*LAT/K,(37.3385-c[1])*110950/K]
B=[];R=[];G=[]
for r in json.load(open(SRC+'/building.json')):
    g=shape(json.loads(r['geometry']))
    for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]):
        q=Polygon([m(c) for c in p.exterior.coords])
        if 500<q.centroid.x<1800 and 350<q.centroid.y<1450 and q.area*K*K>60: B.append((scale(q,.91,.91,origin='centroid'),(r['names'] or {}).get('primary')))
for r in json.load(open(SRC+'/segment.json')):
    if r['subtype']=='road': R.append((r['class'],(r['names'] or {}).get('primary'),[m(c) for c in json.loads(r['geometry'])['coordinates']]))
for r in json.load(open(SRC+'/land_use.json')):
    if r['class'] in('park','grass','garden','playground'):
        g=json.loads(r['geometry'])
        for p in ([g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []): G.append((r['class'],(r['names'] or {}).get('primary'),[m(c) for c in p[0]]))
u=prep(unary_union([b[0] for b in B])); C=4; X0,Y0,X1,Y1=640,440,1640,1300; w,h=(X1-X0)//C,(Y1-Y0)//C
a=[''.join('0' if u.contains(Point(X0+(i+.5)*C,Y0+(j+.5)*C)) else '1' for i in range(w)) for j in range(h)]
json.dump({'x0':X0,'y0':Y0,'c':C,'w':w,'h':h,'a':a},open(OUT+'/grid.json','w'))
json.dump({'b':[{'p':[[round(v,1) for v in c] for c in b.exterior.coords],'n':n} for b,n in B],'r':[{'c':c,'n':n,'p':[[round(v,1) for v in q] for q in p]} for c,n,p in R if any(400<q[0]<1900 and 250<q[1]<1550 for q in p)],'g':[{'c':c,'n':n,'p':[[round(v,1) for v in q] for q in p]} for c,n,p in G]},open(OUT+'/wide.json','w'),ensure_ascii=False)
print(len(B),w,h,sorted({(c,n) for c,n,_ in G if n}), sorted({n for _,n,p in R if n and any(700<q[0]<1600 and 500<q[1]<1250 for q in p)}))
