# 공개 지도(Overture)에서 네모 한 칸만: 파일 목차(footer)를 보고 그 칸이 든 묶음만 받음
import requests, os, re, io, sys, json, concurrent.futures as cf, pyarrow.parquet as pq, pyarrow as pa, shapely
B='https://overturemaps-us-west-2.s3.amazonaws.com/'; R='release/2026-12-16.0/'; W,S,E,N=126.799,37.326,126.820,37.342
ses=requests.Session(); ses.mount('https://', requests.adapters.HTTPAdapter(pool_maxsize=32))
class F(io.RawIOBase):
    def __init__(s,k,size): s.k=k; s.n=size; s.p=0; s.c={}
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s,o,w=0): s.p=o if w==0 else s.p+o if w==1 else s.n+o; return s.p
    def read(s,n=-1):
        if n<0: n=s.n-s.p
        if n==0: return b''
        r=ses.get(B+s.k,headers={'Range':f'bytes={s.p}-{s.p+n-1}'},timeout=40); r.raise_for_status(); s.p+=len(r.content); return r.content
    def readinto(s,b): d=s.read(len(b)); b[:len(d)]=d; return len(d)
def ls(pre):
    out=[]; tok=None
    while True:
        r=ses.get(B,params={'list-type':'2','prefix':pre,**({'continuation-token':tok} if tok else {})},timeout=30).text
        out+=[(k,int(z)) for k,z in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',r)]; m=re.search(r'<NextContinuationToken>([^<]+)',r)
        if not m: return out
        tok=m.group(1)
def hit(k,z):
    f=pq.ParquetFile(io.BufferedReader(F(k,z),1<<20)); md=f.metadata; names=[md.row_group(0).column(i).path_in_schema for i in range(md.num_columns)]; ix={n:names.index('bbox.'+n) for n in ('xmin','xmax','ymin','ymax')}; g=[]
    for i in range(md.num_row_groups):
        r=md.row_group(i); st={n:r.column(j).statistics for n,j in ix.items()}
        if all(st.values()) and st['xmin'].min<=E and st['xmax'].max>=W and st['ymin'].min<=N and st['ymax'].max>=S: g.append(i)
    return k,z,g
def get(theme,typ,cols):
    fs=ls(f'{R}theme={theme}/type={typ}/'); print(typ,len(fs),'files',flush=True)
    with cf.ThreadPoolExecutor(24) as ex: hs=[h for h in ex.map(lambda a:hit(*a),fs) if h[2]]
    rows=[]
    for k,z,g in hs:
        t=pq.ParquetFile(io.BufferedReader(F(k,z),1<<20)).read_row_groups(g,columns=cols+['bbox','geometry']).to_pylist()
        rows+=[r for r in t if r['bbox']['xmin']<=E and r['bbox']['xmax']>=W and r['bbox']['ymin']<=N and r['bbox']['ymax']>=S]
    for r in rows: r['geometry']=shapely.to_geojson(shapely.from_wkb(r['geometry'])); r.pop('bbox')
    json.dump(rows,open(typ+'.json','w'),ensure_ascii=False,default=str); print(typ,len(rows),flush=True)
get(*{'building':('buildings','building',['height','num_floors','names','class','sources']),'segment':('transportation','segment',['class','names','subtype']),'place':('places','place',['names','categories']),'land_use':('base','land_use',['class','names','subtype'])}[sys.argv[1]])
