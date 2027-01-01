# Turn a photograph of a mosaic into a cartoon: colours over a mask of what is gold.
import cv2,sys,os,numpy as np
S,O=sys.argv[1],sys.argv[2]; only=sys.argv[3:]
ell=lambda m,c,a,v:cv2.ellipse(m,c,a,0,0,360,v,-1)
def hsv(a): return [x.astype(float) for x in cv2.split(cv2.cvtColor(a,cv2.COLOR_BGR2HSV))]
def smooth(a,m,d=9,sc=40): # median closes the old joints, then flats are evened
    a=cv2.medianBlur(a,m)
    for _ in range(2): a=cv2.bilateralFilter(a,d,sc,d)
    return a
def levels(a,lo,hi,g=1.,sat=1.):
    l=a.astype(float).max(2); p,q=np.percentile(l,lo),np.percentile(l,hi)
    x=np.clip((a-p)/(q-p),0,1)**g; m=x.mean(2,keepdims=True); return (np.clip(m+(x-m)*sat,0,1)*255).astype(np.uint8)
def clean(g,o=3,c=5):
    g=g.astype(np.uint8)*255; k=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
    g=cv2.morphologyEx(g,cv2.MORPH_CLOSE,k(c)); g=cv2.morphologyEx(g,cv2.MORPH_OPEN,k(o)); return g
def hue(a,h0,h1,s,v): H,Sx,V=hsv(a); return (H>=h0)&(H<=h1)&(Sx>s*255)&(V>v*255)
def size(a,w): return cv2.resize(a,(w,round(a.shape[0]*w/a.shape[1])),interpolation=cv2.INTER_AREA)
GOLD=np.array([0x6c,0xbd,0xe6],float)
def finish(n,a,g,tone=.35):
    # gold stones take the library's gold, keeping a little of their light and shade
    l=cv2.GaussianBlur(a,(0,0),2).astype(float).mean(2); ref=np.median(l[g>128]) if (g>128).any() else 1
    t=np.clip(1+tone*(l/ref-1),.6,1.15)[...,None]; w=(cv2.GaussianBlur(g,(0,0),.8)/255.)[...,None]
    a=(a*(1-w)+np.clip(GOLD*t,0,255)*w).astype(np.uint8)
    h=a.shape[0]-a.shape[0]%2; a,g=a[:h],g[:h]
    out=np.vstack([a,cv2.cvtColor(g,cv2.COLOR_GRAY2BGR)]); os.makedirs(O,exist_ok=True)
    cv2.imwrite(f'{O}/{n}.webp',out,[cv2.IMWRITE_WEBP_QUALITY,88]); cv2.imwrite(f'/tmp/c-{n}.png',np.hstack([a,cv2.cvtColor(g,cv2.COLOR_GRAY2BGR)])); print(n,a.shape,(g>128).mean().round(2),os.path.getsize(f'{O}/{n}.webp')//1024,'KB')
def read(n): return cv2.imread(f'{S}/{n}.png')
def shepherd():
    a=size(read('shepherd'),1500); a=levels(smooth(a,5,7,35),1,99.3,.85,1.05); g=clean(hue(a,17,29,.5,.5),3,5); finish('shepherd',a,g,.5)
def sophia():
    a=read('sophia')[:1050]; raw=smooth(a,7); H,Sx,V=hsv(cv2.GaussianBlur(a,(0,0),9))
    loss=clean((Sx<70)&(V>120),9,9)
    # only the wall around the figure is lost plaster, never the flesh
    keep=np.zeros(loss.shape,np.uint8); keep[640:,:360]=1; keep[:70,0:420]=1; keep[:110,980:]=1; loss[:115,1385:]=255
    loss=cv2.dilate(loss*keep,np.ones((15,15),np.uint8))
    g=hue(raw,8,27,.55,.35); fig=np.zeros(loss.shape,np.uint8); cv2.fillPoly(fig,[np.array([(770,186),(880,205),(960,270),(1005,350),(1022,440),(1012,520),(960,620),(950,650),(900,700),(640,700),(600,670),(560,600),(520,510),(512,420),(535,330),(585,250),(670,200)])],1); cv2.fillPoly(fig,[np.array([[640,690],[900,690],[1160,800],[1290,1050],[255,1050],[345,930],[400,850],[470,790]])],1)
    a=levels(raw,.5,99.5,.85,1.05); wall=(fig==0); H,Sx,V=hsv(raw)
    ink=clean((V<95)|((H>70)&(H<140)&(Sx>70)),3,3)>0
    ground=wall&~ink; ground|=loss>0
    # gold threads of the robe
    low=np.zeros_like(wall); low[680:]=True
    g=clean(ground|(g&(fig>0)&low&(V>120)&~ink),3,5); g[loss>0]=255
    n,lab,st,_=cv2.connectedComponentsWithStats((g==0).astype(np.uint8))
    for i in range(1,n):
        if st[i,4]<400 or st[i,1]<6: g[(lab==i)&wall]=255
    # the wall is gilded afresh, and the broken ring of the halo drawn whole
    w=(cv2.GaussianBlur(((g>0)&wall).astype(np.uint8)*255,(0,0),1)/255.)[...,None]; a=(a*(1-w)+np.median(a[(g>0)&wall],0)*w).astype(np.uint8)
    ring=np.zeros(g.shape,np.uint8); cv2.circle(ring,(773,449),431,255,11,cv2.LINE_AA); 
    for q in ([(665,195),(663,75),(620,45)],[(862,205),(875,75),(918,45)],[(548,308),(410,300),(380,262)],[(513,485),(385,483),(348,522)],[(996,312),(1135,300),(1165,268)],[(1022,490),(1170,490),(1198,520)]): cv2.polylines(ring,[np.array(q)],False,255,9,cv2.LINE_AA)
    ring[fig>0]=0; a[ring>90]=(92,52,40); g[ring>90]=0
    finish('sophia',a,g,.45)
def outside(shape,pts): m=np.full(shape[:2],255,np.uint8); cv2.fillPoly(m,[curve(pts)],0); return m
def curve(p):
    p=np.array(p,float); n=len(p); o=[]
    for i in range(n):
        a,b,c,d=p[i-1],p[i],p[(i+1)%n],p[(i+2)%n]
        for t in np.linspace(0,1,12,endpoint=False): o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.round(o).astype(np.int32)
def cefalu():
    a=read('cefalu')[:1412]; r=smooth(a,3,7,25); m=np.full(a.shape[:2],255,np.uint8)
    top=[[-60,215],[0,182],[150,105],[300,45],[450,2],[520,-20],[940,-20],[1040,10],[1200,62],[1350,135],[1456,205],[1520,240]]
    low=[[1520,1120],[1456,1165],[1300,1260],[1150,1325],[940,1385],[725,1406],[500,1385],[250,1312],[110,1240],[0,1172],[-60,1135]]
    cv2.fillPoly(m,[np.array(top+low)],0); a=levels(r,1,99.6,.72,1.2); g=hue(a,14,27,.42,.3); f=np.zeros(m.shape,np.uint8); cv2.fillPoly(f,[np.array([(735,217),(830,237),(890,290),(915,370),(940,470),(930,560),(925,640),(985,722),(900,725),(560,672),(548,560),(537,470),(555,390),(575,310),(640,245)])],1)
    for q in ([(60,800),(120,735),(165,735),(160,775),(125,800),(135,840),(185,870),(205,930),(195,1030),(140,1030),(75,950),(60,850)],[(1170,1100),(1180,1070),(1225,1030),(1270,1000),(1318,1010),(1315,1070),(1260,1120),(1200,1165),(1165,1170)],[(600,640),(840,640),(830,780),(700,820),(540,735)]): cv2.fillPoly(f,[np.array(q)],1)
    g=clean(g&(f==0),3,5); g[m>0]=255; a[m>0]=GOLD; finish('cefalu',a,g,.5)
def maggiore():
    a=read('maggiore')[178:1386,:1410]; a=levels(smooth(a,3,7,28),.5,99.5,.8,1.15); b=cv2.GaussianBlur(a,(0,0),2.5); g=clean(hue(b,16,41,.27,.27),3,3); finish('maggiore',a,g,.6)
def cavallini():
    a=read('cavallini')[4:818,4:1344]; r=smooth(a,5,7,40); r=np.clip(r*np.array([1.,.97,1.05]),0,255).astype(np.uint8); H,Sx,V=hsv(r); b=cv2.GaussianBlur(r,(0,0),7); G=np.zeros(H.shape,bool); G[60:690]=True; G[60:,690:1235]=False
    g=clean(hue(r,11,26,.68,.5)|(G&hue(b,10,24,.6,.35)&(V>90)&(H>4)&(H<30)),5,9); finish('cavallini',levels(r,.5,99.5,1,.9),g,.5)
def martyrs():
    a=size(read('martyrs')[40:1470,4:1950],1500); r=levels(smooth(a,3,7,30),.5,99.5,.9,1.15); g=clean(hue(r,13,28,.42,.35),3,5); finish('martyrs',r,g,.6)
def clemente():
    a=read('clemente'); r=smooth(a,3,7,28).astype(float); l=r.mean(2); big=cv2.GaussianBlur(l,(0,0),130); r=np.clip(r*(np.clip(85/big,.7,2.2))[...,None],0,255).astype(np.uint8)
    L=[[72,1090],[92,1000],[135,840],[190,725],[280,570],[390,420],[590,280],[800,172],[1000,122],[1110,114],[1250,122],[1456,182],[1656,262],[1806,382],[1956,555],[2056,705],[2120,830],[2160,1000],[2175,1120]]
    B=[[2056,1215],[1756,1325],[1456,1396],[1110,1425],[700,1387],[400,1318],[200,1218]]
    m=np.full(l.shape,255,np.uint8); cv2.fillPoly(m,[np.array(L+B)],0)
    m=(cv2.GaussianBlur(m,(0,0),14)>127).astype(np.uint8)*255; a=levels(r,1,99.3,.8,1.3); g=clean(hue(a,7,26,.45,.3),3,3); a=levels(r,2,98.6,.72,2.1); g[m>0]=255; a[m>0]=GOLD; c=np.s_[95:1445,55:2195]; finish('clemente',size(a[c],1600),size(g[c],1600),.2)
if __name__=='__main__':
    for n in only: globals()[n]()
