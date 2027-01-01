from PIL import Image, ImageEnhance
import numpy as np, glob
for k,nc in(('bear',15),('dragon',18)):
    fs=sorted(glob.glob(f'raw/{k}_*.png')); ims=[]
    for f in fs:
        im=Image.open(f).convert('RGBA'); a=np.asarray(im).astype(float); h=a.shape[0]//2
        al=a[...,3:]/255; p=(a[...,:3]*al).reshape(h,2,h,2,3).sum((1,3)); w=al.reshape(h,2,h,2,1).sum((1,3)); rgb=p/np.maximum(w,1e-3); ims.append((rgb,w[...,0]>1.9))
    px=np.concatenate([r[m] for r,m in ims]); strip=Image.fromarray(px[:len(px)//400*400].reshape(-1,400,3).clip(0,255).astype('uint8'))
    strip=ImageEnhance.Contrast(ImageEnhance.Color(strip).enhance(1.25)).enhance(1.05); pal=strip.quantize(nc,Image.Quantize.MAXCOVERAGE if 0 else Image.Quantize.MEDIANCUT,kmeans=3)
    for f,(r,m) in zip(fs,ims):
        q=Image.fromarray(r.clip(0,255).astype('uint8')); q=ImageEnhance.Contrast(ImageEnhance.Color(q).enhance(1.25)).enhance(1.05)
        q=np.asarray(q.quantize(palette=pal,dither=0).convert('RGB')).copy()
        pad=np.pad(m,1); n=pad[:-2,1:-1]|pad[2:,1:-1]|pad[1:-1,:-2]|pad[1:-1,2:]; line=n&~m
        o=np.zeros((*m.shape,4),'uint8'); o[m,:3]=q[m]; o[m,3]=255; o[line]=(22,16,26,255); Image.fromarray(o).save(f.replace('raw','px'))
ims=[[Image.open(f'px/{k}_{d}_{f}.png') for d in range(8)] for k,f in(('bear',1),('bear',7),('dragon',1),('dragon',7))]
W=114; s=Image.new('RGB',(W*8,W*4),(62,66,82))
for y,r in enumerate(ims):
    for x,i in enumerate(r): s.paste(i,(x*W+(W-i.width)//2,y*W+(W-i.height)//2),i)
s.resize((W*24,W*12),0).save('sprites.png')
