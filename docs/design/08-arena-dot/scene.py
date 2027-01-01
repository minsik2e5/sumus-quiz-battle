from PIL import Image, ImageDraw, ImageFont
import numpy as np, math, random, subprocess
W,H,K,FPS=216,312,4,30; R=random.Random(5); NR=np.random.default_rng(5)
F=lambda n,s: ImageFont.truetype(f'font/package/dist/{n}.ttf',s)
f11,f11b,f14=F('Galmuri11',12),F('Galmuri11-Bold',12),F('Galmuri14',15)
SP={(k,d,f):Image.open(f'px/{k}_{d}_{f}.png') for k in('bear','dragon') for d in range(8) for f in range(8)}
# ---- 바닥(돌판) ----
MW,MH=420,460
def floor():
    a=np.zeros((MH,MW,3)); base=np.array([62,66,84.]); G=24; gw,gh=MW//G+1,MH//G+1; used=np.zeros((gh,gw),bool)
    for gy in range(gh):
        for gx in range(gw):
            if used[gy,gx]: continue
            w,h=R.choice([(1,1),(2,2),(2,2),(2,1),(1,2),(3,2),(2,3)])
            while w>1 and (gx+w>gw or used[gy,gx:gx+w].any()): w-=1
            while h>1 and (gy+h>gh or used[gy:gy+h,gx:gx+w].any()): h-=1
            used[gy:gy+h,gx:gx+w]=1; x0,y0=gx*G,gy*G; x1,y1=min(MW,x0+w*G),min(MH,y0+h*G)
            if x1-x0<12 or y1-y0<12: continue
            c=base*(.88+.2*R.random())+np.array([R.random()*4,0,R.random()*6]); a[y0:y1,x0:x1]=c
            a[y0:y1,x0:x1]=(22,23,33); a[y0+1:y1-1,x0+1:x1-1]=c; a[y0+1,x0+1:x1-2]=c*1.5; a[y0+1:y1-2,x0+1]=c*1.3; a[y1-2,x0+1:x1-1]=c*.7; a[y0+1:y1-1,x1-2]=c*.76
            for _ in range(w*h*9):
                px,py=R.randint(x0+3,x1-4),R.randint(y0+3,y1-4); a[py,px:px+R.randint(1,5)]*=R.choice([.82,.9,1.1,1.18])
            if R.random()<.3:
                px,py=R.randint(x0+4,x1-4),y0+2
                for _ in range(R.randint(8,h*G)):
                    if x0+2<px<x1-3 and py<y1-3: a[py,px]=(24,25,36); a[py,px+1]*=1.2
                    px+=R.choice([-1,0,1]); py+=R.choice([0,1,1])
            for _ in range(R.choice([0,0,1,3])): px,py=R.choice([x0+1,x1-3]),R.randint(y0+2,y1-4); a[py:py+2,px:px+2]=(150,156,186)
    im=Image.fromarray(a.clip(0,255).astype('uint8')); d=ImageDraw.Draw(im)
    for r,w in((112,3),(34,2)):
        d.ellipse([MW/2-r,MH/2-r*.8,MW/2+r,MH/2+r*.8],outline=(30,31,45),width=w); d.arc([MW/2-r+1,MH/2-r*.8+w,MW/2+r+1,MH/2+r*.8+w],0,180,fill=(104,110,136))
    d.line([0,MH/2,MW/2-34,MH/2],fill=(30,31,45),width=2); d.line([MW/2+34,MH/2,MW,MH/2],fill=(30,31,45),width=2)
    return im
GROUND=floor()
# ---- 둥근 덩어리(불 · 연기) 도트 ----
PAL={'core':[(255,255,240),(255,248,190),(255,214,92),(255,150,40)],'hot':[(255,240,150),(255,186,60),(246,112,30),(176,42,20)],'red':[(255,150,60),(226,74,30),(160,34,24),(92,18,24)],'dark':[(150,52,36),(98,30,34),(62,22,32),(34,14,24)],'smoke':[(120,116,128),(90,86,100),(66,62,78),(44,40,54)],'rock':[(176,150,118),(136,108,80),(98,74,56),(58,42,38)],'dust':[(198,182,158),(162,144,122),(126,108,92),(92,78,70)]}
CA={}
def blob(r,p):
    r=max(1,int(round(r)));k=(r,p)
    if k in CA: return CA[k]
    n=2*r+1; y,x=np.mgrid[-r:r+1,-r:r+1]; d=np.hypot(x,y); m=d<=r+.2; l=np.hypot(x+r*.32,y+r*.36)/max(r,1)
    i=np.digitize(l,[.38,.78,1.12]); o=np.zeros((n,n,4),'uint8'); P=np.array(PAL[p],'uint8'); o[m,:3]=P[i][m]; o[m,3]=255; CA[k]=Image.fromarray(o); return CA[k]
class Ent: pass
def ent(k,x,y): e=Ent(); e.k=k;e.x=x;e.y=y;e.z=0;e.d=0;e.f=0;e.flash=0;e.hp=1.;e.wk=0;e.pose=None;e.kx=e.ky=0;return e
A=ent('dragon',150,270); B=ent('bear',275,205)
blobs=[]; flames=[]; marks=[]; ghosts=[]; rocks=[]; nums=[]; sparks=[]; beam=[]
def face(e,dx,dy): e.d=int(round(math.atan2(dx,dy)/(math.pi/4)))%8
def mark(x,y,r,c=(30,20,24)): marks.append((x,y,r,c,R.randint(0,999)))
def burst(x,y,t,n,pw,pal=('core','hot','red','dark'),up=1.,rm=9,life=.7):
    for _ in range(n):
        an=R.random()*6.283; v=pw*R.random()**.6; blobs.append(dict(x=x,y=y,z=4,vx=math.cos(an)*v,vy=math.sin(an)*v*.6,vz=(18+R.random()*55)*up,r=rm*(.5+.6*R.random()),t=t+R.random()*.10,l=life*(.7+.6*R.random()),p=pal))
T=9.2; frames=[]; camx,camy=MW/2,MH/2; shake=0; tint=[0,0,0,0.]; dark=0; txt=None
ff=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W*K}x{H*K}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','dot.mp4'],stdin=subprocess.PIPE)
def sm(a,b,t): t=max(0,min(1,(t-a)/(b-a))); return t*t*(3-2*t)
done=set()
def once(k): 
    if k in done: return False
    done.add(k); return True
for n in range(int(T*FPS)):
    t=n/FPS; dt=1/FPS; pa=(A.x,A.y); pb=(B.x,B.y)
    A.pose=B.pose=None; glowA=0
    if t<2.0:
        u=t/2; A.x=150+34*math.sin(u*2.6); A.y=282-46*u; B.x=292-26*math.sin(u*3.1); B.y=176+44*u
    elif t<2.45: A.pose=6; glowA=1; B.x-=.5;B.y+=.25
    elif t<4.0:
        A.pose=7; A.x+=.12; A.y-=.22; glowA=1
        if t<3.05: B.x+=.55; B.y-=.55
    elif t<4.9: B.x+=.0
    elif t<5.5: B.pose=6; A.x-=.9; A.y+=.2
    elif t<6.15:
        u=(t-5.5)/.65
        if once('j'): J=(B.x,B.y)
        B.x=J[0]+(A.x+30-J[0])*u; B.y=J[1]+(A.y-6-J[1])*u; B.z=58*math.sin(math.pi*u); B.pose=7
        if n%2==0: ghosts.append((B.k,B.d,7,B.x,B.y,B.z,t,(240,150,60)))
    elif t<7.3: B.z=0; B.pose=7 if t<6.5 else None
    elif t<8.5:
        u=sm(7.3,8.4,t)
        if once('dash'): D0=(A.x,A.y)
        A.x=D0[0]+8*math.sin(u*3.14)-20*u; A.y=D0[1]+78*u; A.x+=34*math.sin(u*9.4)
        if n%2==0: ghosts.append((A.k,A.d,n//3%6,A.x,A.y,0,t,(90,230,240)))
    # 밀려남
    for e in(A,B):
        e.x+=e.kx*dt; e.y+=e.ky*dt; e.kx*=.86; e.ky*=.86; e.flash=max(0,e.flash-dt); e.x=min(345,max(70,e.x)); e.y=min(345,max(110,e.y))
    for e,o,p in((A,B,pa),(B,A,pb)):
        mv=math.hypot(e.x-p[0],e.y-p[1]); e.wk+=mv*.16
        if t<2 or (e is A and 7.3<t<8.5): face(e,e.x-p[0],e.y-p[1]) if mv>.1 else None
        else: face(e,o.x-e.x,o.y-e.y)
        e.f=e.pose if e.pose is not None else int(e.wk)%6 if mv>.15 else 0
    an=math.atan2(B.y-A.y,B.x-A.x)
    # 불 뿜기: 입에서 덩어리가 계속 나가 커진다
    if 2.0<t<2.5 and n%1==0:
        q=R.random()*6.28; rr=20+14*R.random(); sparks.append([A.x+math.cos(q)*rr,A.y-12+math.sin(q)*rr*.7,-math.cos(q)*rr*2.6,-math.sin(q)*rr*1.8,t,.34,(255,200,90)])
    if 2.5<t<3.95:
        for _ in range(3):
            j=an+R.uniform(-.07,.07); v=R.uniform(150,172); beam.append([A.x+math.cos(an)*23,A.y-17+math.sin(an)*12,math.cos(j)*v,math.sin(j)*v,t-R.random()/FPS,.78])
    for b in beam:
        b[0]+=b[2]*dt; b[1]+=b[3]*dt; b[2]*=.985; b[3]*=.985
        if (b[0]-B.x)**2+(b[1]-B.y+14)**2<16**2 and t-b[4]>.15: b[5]=min(b[5],t-b[4]+.06)
    if 2.95<t<3.95 and n%4==0:
        B.flash=.07; B.kx+=math.cos(an)*16; B.ky+=math.sin(an)*16; B.hp-=.022; shake=max(shake,1.6); burst(B.x,B.y-8,t,3,38,up=.7,rm=7,life=.45)
        nums.append([B.x+R.choice([-26,-20,24,28]),B.y-44+R.uniform(-5,5),str(R.randint(6,9)),t,(255,255,255),0])
    if t>3.95 and once('boom'):
        mark(B.x,B.y+4,30); shake=6; B.flash=.16; B.kx=math.cos(an)*120; B.ky=math.sin(an)*120; B.hp-=.2; tint=[255,120,40,.34]
        for i in range(13): burst(B.x+R.uniform(-9,9),B.y+3-i*0.2,t+i*.05,10,40,up=.3+.36*i,rm=17-.6*i,life=.8)
        for i in range(5): burst(B.x,B.y+2,t+.35+i*.09,4,20,pal=('dark','smoke','smoke','smoke'),up=1.6+.5*i,rm=12,life=1.2)
        for i in range(34):
            q=R.random()*6.28; rr=42*R.random()**.5; flames.append([B.x+math.cos(q)*rr,B.y+5+math.sin(q)*rr*.55,t+.1+R.random()*.2,1.9+R.random()*1.3,R.random()])
        nums.append([B.x-34,B.y-62,'70',t,(255,226,90),1]); txt=('효과가 굉장했다!',t)
        for _ in range(26): q=R.random()*6.28; v=R.uniform(60,190); sparks.append([B.x,B.y-10,math.cos(q)*v,math.sin(q)*v*.7,t,.5,(255,190,80)])
    if t>6.15 and once('slam'):
        x,y=B.x-12,B.y+4; mark(x,y,28,(36,28,28)); shake=8; tint=[255,244,220,.5]; A.flash=.16; A.kx=-190; A.ky=40; A.hp-=.34
        burst(x,y,t,30,90,pal=('dust','dust','dust','smoke'),up=.25,rm=9,life=.8)
        for i in range(15):
            q=i/15*6.283+R.uniform(-.1,.1); rr=R.uniform(20,40); rocks.append([x+math.cos(q)*rr*1.1,y+math.sin(q)*rr*.65,R.uniform(13,30),R.uniform(4,7),t+rr*.0022,.95+R.random()*.35])
        for _ in range(34): q=R.random()*6.28; v=R.uniform(40,170); sparks.append([x,y-6,math.cos(q)*v,math.sin(q)*v*.6-60,t,.6,(176,150,118)])
        nums.append([A.x-10,A.y-66,'96',t,(255,255,255),1]); txt=('급소에 맞았다!',t)
    # ---- 그리기 ----
    cx=(A.x+B.x)/2; cy=(A.y+B.y)/2+6
    camx+=(cx-camx)*.07; camy+=(cy-camy)*.07; shake*=.86
    ox=int(round(camx-W/2+R.uniform(-shake,shake))); oy=int(round(camy-H/2+14+R.uniform(-shake,shake)))
    im=GROUND.crop((ox,oy,ox+W,oy+H)).convert('RGBA'); d=ImageDraw.Draw(im)
    for x,y,r,c,sd in marks:
        q=random.Random(sd)
        for i in range(10):
            a=i/10*6.283+q.random()*.4; L=r*(.9+.7*q.random()); px,py=x-ox,y-oy
            for s in range(4):
                nx=px+math.cos(a)*L/4+q.uniform(-2,2); ny=py+math.sin(a)*L/4*.6+q.uniform(-1,1); d.line([px,py,nx,ny],fill=c,width=2 if s<2 else 1); px,py=nx,ny
        d.ellipse([x-ox-r*.8,y-oy-r*.46,x-ox+r*.8,y-oy+r*.46],fill=c); d.ellipse([x-ox-r*.55,y-oy-r*.30,x-ox+r*.55,y-oy+r*.34],fill=tuple(int(v*.6) for v in c)); d.arc([x-ox-r*.8,y-oy-r*.46,x-ox+r*.8,y-oy+r*.46],20,160,fill=(108,104,118))
    arr=np.asarray(im.convert('RGB')).astype(float); yy,xx=np.mgrid[0:H,0:W]
    def lamp(x,y,r,c,k):
        global arr
        dd=np.hypot(xx-(x-ox),(yy-(y-oy))*1.5)/r; s=np.select([dd<.42,dd<.72,dd<1],[1,.6,.28],0)[...,None]*k; arr=arr+np.array(c)*s
    fl=.9+.1*math.sin(t*40)
    if glowA: lamp(A.x+math.cos(an)*12*(t>2.45),A.y+2,46 if t>2.45 else 20+60*(t-2),(150,70,10),.75*fl)
    nb=[b for b in beam if t-b[4]<b[5]]
    if nb: lamp(sum(b[0] for b in nb)/len(nb),sum(b[1] for b in nb)/len(nb)+16,62,(150,62,8),.7*fl)
    if flames and any(t-f[2]<f[3] for f in flames): lamp(marks[0][0],marks[0][1],70,(140,54,6),.7*fl*min(1,max(0,6.6-t)/1.2))
    im=Image.fromarray(arr.clip(0,255).astype('uint8')).convert('RGBA'); d=ImageDraw.Draw(im)
    def ring(e,c): d.ellipse([e.x-ox-15,e.y-oy-6,e.x-ox+15,e.y-oy+7],fill=(24,22,34,255)); d.arc([e.x-ox-17,e.y-oy-8,e.x-ox+17,e.y-oy+8],0,360,fill=c)
    ring(A,(90,190,255)); ring(B,(255,96,104))
    L=[]
    for e in(A,B):
        s=SP[(e.k,e.d,e.f)]
        if e.flash>0: a=np.asarray(s).copy(); m=a[...,3]>0; a[m,:3]=255; s=Image.fromarray(a)
        L.append((e.y+2,s,int(e.x-ox-s.width/2),int(e.y-oy-s.height/2-14-e.z)))
    for k,dd,f,x,y,z,t0,c in ghosts:
        q=(t-t0)/.34
        if 0<q<1:
            a=np.asarray(SP[(k,dd,f)]).copy(); m=a[...,3]>0; a[m,:3]=(a[m,:3]*.35+np.array(c)*.65).astype('uint8'); a[m,3]=int(150*(1-q)); s=Image.fromarray(a); L.append((y-6,s,int(x-ox-s.width/2),int(y-oy-s.height/2-14-z)))
    for b in blobs:
        q=(t-b['t'])/b['l']
        if 0<=q<1:
            x=b['x']+b['vx']*q*b['l']; y=b['y']+b['vy']*q*b['l']; z=b['z']+b['vz']*q*b['l']; r=b['r']*(.55+.7*min(1,q*3)) if q<.6 else b['r']*1.25*(1-(q-.6)/.45); p=b['p'][min(3,int(q*4.2))]; s=blob(r,p); L.append((y+ (3 if b['vy']>0 else -3),s,int(x-ox-s.width/2),int(y-oy-z-s.height/2)))
    for b in beam:
        q=(t-b[4])/b[5]
        if 0<=q<1:
            r=2.2+10.5*q**.8; p='core' if q<.34 else 'hot' if q<.72 else 'red'; s=blob(r,p); L.append((b[1]+16,s,int(b[0]-ox-s.width/2),int(b[1]-oy-s.height/2)))
    for x,y,h,w,t0,l in rocks:
        q=(t-t0)/l
        if 0<q<1:
            g=min(1,q*9) if q<.8 else 1-(q-.8)/.2; hh=int(h*g)
            if hh>2:
                s=Image.new('RGBA',(int(w*2)+3,hh+3)); dd=ImageDraw.Draw(s); m=w+1; dd.polygon([(0,hh),(m-1,0),(m+w,hh)],fill=(58,42,38,255)); dd.polygon([(1,hh),(m-1,2),(m,hh)],fill=(176,150,118,255)); dd.polygon([(m,hh),(m,3),(m+w-1,hh)],fill=(112,86,66,255)); L.append((y,s,int(x-ox-w),int(y-oy-hh)))
    for x,y,t0,l,s0 in flames:
        q=(t-t0)/l
        if 0<q<1:
            g=min(1,q*8)*(1 if q<.7 else (1-q)/.3); h=(9+9*s0)*g*(1+.22*math.sin(t*22+s0*40)); w=3+2*s0; s=Image.new('RGBA',(12,24)); dd=ImageDraw.Draw(s); k=math.sin(t*17+s0*30)*2
            if h>2:
                for c,m in(((196,52,20,255),1),((250,130,34,255),.72),((255,226,110,255),.42)): dd.polygon([(6-w*m,23),(6-w*m*.9,23-h*m*.4),(6+k*m,23-h*m),(6+w*m*.9,23-h*m*.36),(6+w*m,23)],fill=c)
                L.append((y,s,int(x-ox-6),int(y-oy-22)))
    for _,s,x,y in sorted(L,key=lambda q:q[0]): im.alpha_composite(s,(max(0,x),max(0,y)),(max(0,-x),max(0,-y))) if x<W and y<H and x+s.width>0 and y+s.height>0 else None
    d=ImageDraw.Draw(im)
    for s in sparks:
        q=(t-s[4])/s[5]
        if 0<=q<1:
            s[0]+=s[2]*dt; s[1]+=s[3]*dt; s[3]+=(160*dt if s[6][0]==176 else 0); x,y=s[0]-ox,s[1]-oy; r=1 if q<.6 else 0; d.rectangle([x,y,x+r,y+r],fill=s[6])
    if tint[3]>.02:
        a=np.asarray(im.convert('RGB')).astype(float); a=a*(1-tint[3])+np.array(tint[:3])*tint[3]; im=Image.fromarray(a.astype('uint8')).convert('RGBA'); tint[3]*=.80; d=ImageDraw.Draw(im)
    def text(x,y,s,f,c,o=(18,16,26)):
        w=d.textlength(s,font=f); x=int(x-w/2)
        for i in(-1,0,1):
            for j in(-1,0,1,2): d.text((x+i,y+j),s,font=f,fill=o)
        d.text((x,y),s,font=f,fill=c)
    d.fontmode='1'
    for e,nm in((A,'용이'),(B,'든든')):
        x,y=int(e.x-ox),int(e.y-oy-58-e.z); d.rectangle([x-15,y+12,x+15,y+16],fill=(18,16,26)); d.rectangle([x-14,y+13,x-14+int(28*max(0,e.hp)),y+15],fill=(96,220,110) if e.hp>.5 else (246,196,60) if e.hp>.25 else (236,70,70)); text(x,y-2,nm,f11,(255,255,255))
    for x,y,s,t0,c,big in nums:
        q=(t-t0)/(1.0 if big else .55)
        if 0<=q<1: 
            f=ImageFont.truetype('font/package/dist/Galmuri11-Bold.ttf',24) if big else f11; text(x-ox,max(62 if big else 50,y-oy-20*min(1,q*3)-(6 if big else 0)),s,f,c)
    if txt and t-txt[1]<1.1: text(W/2,36+max(0,6-(t-txt[1])*60),txt[0],f14,(255,222,84))
    # 위 체력 · 아래 기술 칸
    d.rectangle([0,0,W,30],fill=(26,25,38)); d.line([0,30,W,30],fill=(92,90,120))
    for e,nm,x in((A,'용이',6),(B,'든든',W-88)):
        d.text((x,3),nm+' Lv.20',font=f11,fill=(235,235,245)); d.rectangle([x,18,x+82,25],fill=(10,10,16)); d.rectangle([x+1,19,x+1+int(80*max(0,e.hp)),24],fill=(96,220,110) if e.hp>.5 else (246,196,60) if e.hp>.25 else (236,70,70)); d.line([x+1,20,x+int(80*max(0,e.hp)),20],fill=(190,255,190))
    d.ellipse([10,H-66,62,H-14],outline=(150,154,186),width=2); mv=(A.x-pa[0],A.y-pa[1]); ml=math.hypot(*mv) or 1; kx,ky=(36+mv[0]/ml*13,H-40+mv[1]/ml*13) if math.hypot(*mv)>.3 else (36,H-40); d.ellipse([kx-11,ky-11,kx+11,ky+11],fill=(206,210,232),outline=(40,40,60))
    for bx,by,br,c,on in((W-30,H-34,20,(232,96,40),False),(W-70,H-26,13,(246,160,50),2.3<t<4),(W-66,H-60,13,(90,190,240),7.3<t<8.4),(W-32,H-74,13,(250,214,80),False)):
        d.ellipse([bx-br,by-br,bx+br,by+br],fill=(30,29,44),outline=c if not on else (255,255,255),width=2); d.ellipse([bx-br*.5,by-br*.5,bx+br*.5,by+br*.5],fill=c if not on else (255,255,255))
    tt=f'1:{58-int(t):02d}'; d.text((W/2-d.textlength(tt,font=f11b)/2,8),tt,font=f11b,fill=(255,255,255))
    ff.stdin.write(im.convert('RGB').resize((W*K,H*K),0).tobytes())
ff.stdin.close(); ff.wait()
