# 스킬 그림(vfx-<속성>.webp) 칸마다 그림이 있는 자리를 재서 public/modules/arena-vfx.js의 INK에 적는다. docs/arena-vfx-bake.py를 돌린 뒤 꼭 다시 돌린다.
#   python3 docs/arena-vfx-ink.py
import re
from PIL import Image
import numpy as np
C={'burst':(0,576,256,256,4,8),'pillar':(0,1088,170,320,6,6),'ball':(0,1408,160,112,6,6),'ring':(0,1520,256,256,1,1),'scar':(256,1520,192,192,1,1),'hot':(448,1520,192,192,1,1),'bit':(640,1520,64,64,2,4),'swirl':(768,1520,256,256,1,1),'lamp':(640,1648,128,128,1,1)}
D='0123456789abcdefghijklmnopqrstuvw'; out=[];save=[0,0]
for el in ['flame','water','star','leaf','ice','toxic','earth','wind']:
    a=np.array(Image.open(f'public/assets/arena/vfx-{el}.webp').convert('RGBA'))[...,3]; row=[]
    for k,(x,y,w,h,c,n) in C.items():
        s=''
        for i in range(n):
            t=a[y+i//c*h:y+i//c*h+h, x+i%c*w:x+i%c*w+w]>10; ys,xs=np.where(t)
            b=[int(xs.min()/w*32),int(ys.min()/h*32),int(np.ceil((xs.max()+1)/w*32)),int(np.ceil((ys.max()+1)/h*32))]
            s+=''.join(D[v] for v in b); save[0]+=w*h; save[1]+=(b[2]-b[0])*(b[3]-b[1])/1024*w*h
        row.append(f"{k}: '{s}'")
    out.append(f"  {el}: {{ {', '.join(row)} }}")
print(save[1]/save[0]); txt="export const INK = {\n"+",\n".join(out)+"\n};"
p='public/modules/arena-vfx.js'; s=open(p).read()
if 'export const INK' in s: s=re.sub(r"export const INK = \{\n.*?\n\};",lambda m:txt,s,flags=re.S)
else: s=s.replace("export const SHEET","// 칸마다 그림이 있는 자리(왼 · 위 · 오른 · 아래, 32등분, 0~w). 투명한 여백은 칠하지 않는다. docs/arena-vfx-ink.py가 다시 적는다.\n"+txt+"\nexport const SHEET",1)
open(p,'w').write(s)
