# 상가 블록을 게임 크기로: 건물을 줄이고 골목 너비·걸을 수 있는 넓이·막힌 곳을 잼 (단위: 캐릭터 키)
import json, math, shapely
from shapely.geometry import shape, box, Polygon
from shapely.affinity import scale
from shapely.ops import unary_union
B=json.load(open('building.json')); LAT=math.cos(math.radians(37.334)); W0,N0=126.803,37.3385; PX=1/0.6785924718
def m(c): return ((c[0]-W0)*111320*LAT, (N0-c[1])*110950)
def crop(x0,y0,w): return tuple(v*0.6785924718 for v in (x0,y0,x0+w,y0+w*9/16))
bl=[]
for r in B:
    g=shape(json.loads(r['geometry']))
    for p in (g.geoms if g.geom_type=='MultiPolygon' else [g]): bl.append((Polygon([m(c) for c in p.exterior.coords]),r))
for nm,(x0,y0,w) in {'가 상가 블록만':(872,812,450),'나 상가+아파트':(872,790,560),'다 광장 포함':(640,600,720)}.items():
    c=crop(x0,y0,w); bx=box(*c); mw=c[2]-c[0]; ch=mw*0.052   # 캐릭터 키 = 화면 너비의 5.2% (지금 맛보기 14명과 비슷)
    ins=[p for p,_ in bl if p.centroid.within(bx) and p.area>60]
    for s in (1,.8,.68):
        q=[scale(p,s,s,origin='centroid') for p in ins]; free=bx.difference(unary_union([p.buffer(ch*0.16) for p in q])); parts=[g for g in (free.geoms if free.geom_type=='MultiPolygon' else [free])]; big=max(parts,key=lambda g:g.area)
        gaps=sorted(min(a.distance(b) for j,b in enumerate(q) if j!=i)/ch for i,a in enumerate(q))
        print(nm,f'{mw:.0f}x{mw*9/16:.0f}m 건물 {len(q)}채 크기x{s} | 캐릭터={ch:.0f}m | 길 비율 {free.area/bx.area*100:.0f}% | 이어진 길 {big.area/free.area*100:.0f}% | 이웃 건물 사이(캐릭터 폭) 좁은 쪽 {gaps[len(gaps)//4]:.2f} 가운데 {gaps[len(gaps)//2]:.2f}')
