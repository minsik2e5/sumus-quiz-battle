import re,base64
R='../../../../public/'; b=lambda p,t:'data:%s;base64,'%t+base64.b64encode(open(R+p,'rb').read()).decode()
s=open('sketch.html').read().replace('PRET',b('clay/fonts/Pretendard-ExtraBold.woff2','font/woff2')).replace('CAFE',b('clay/fonts/Cafe24Ssurround.woff2','font/woff2')).replace('IDLE',b('img/baked/av/idle.webp','image/webp')).replace('TOWN',open('town.json').read()).replace('1500/CO','125').replace('1530/RO','153')
who=[(1010,884,2,1,0,'민지'),(1090,922,5,5,0,'도윤'),(1216,850,1,0,0,'서아'),(1206,866,8,1,0,'하준'),(1116,1012,10,8,0,'지호'),(1150,905,0,6,0,'예린'),(1008,964,11,3,1,'시우'),(1210,1000,6,3,1,'건우'),(1290,880,3,4,0,'수아'),(925,870,4,2,0,'다은'),(1070,848,9,9,0,'유준'),(1150,1024,7,3,1,'은우')]
s=s.replace(' WHO\n',' '+''.join(f"who({x},{y},{i},{j},{z},'{n}');" for x,y,i,j,z,n in who)+'\n'); open('out.html','w').write(s)
