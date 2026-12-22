import cv2,numpy as np,pickle,sys,io,json,struct,gzip,base64
from PIL import Image
from scipy import ndimage as nd
c,X0,Z0,S=sys.argv[1],*map(float,sys.argv[2:5]);o=cv2.imread(f'ortho/{c}.png');PX=o.shape[0];p=S/PX;ok=o.max(2)>0
z=np.load(f'b_{c}_ras.npz');x0,x1,z0,z1,m=[float(v) for v in z['box']];H=pickle.load(open(f'c1_{c}.pkl','rb'))['H']
A=np.float32([[p/m,0,(X0-x0)/m],[0,p/m,(Z0-z0)/m]]);f=cv2.INTER_NEAREST|cv2.WARP_INVERSE_MAP;r=cv2.warpAffine(z['idr'].astype(np.float32),A,(PX,PX),flags=f).astype(int);h=np.where(r>0,H[np.clip(r,0,len(H)-1)],0)
import c_water as cw
wat=cw.water(c,X0,Z0,S,PX)
lin=(o.astype(np.float32)/255)**2.2;Y=lin@np.float32([.11,.59,.30])
# 緑の判定（木）: 緑が赤青より強く、ざらつきがある
hsv=cv2.cvtColor(o,cv2.COLOR_BGR2HSV);b,g,rr=[o[...,i].astype(int) for i in range(3)];ex=2*g-rr-b
grn=(ex>9)&(g>=rr)&(o.max(2)<150)&~wat&(r==0);rough=cv2.blur((Y-cv2.blur(Y,(7,7)))**2,(9,9)).clip(0)**.5/np.maximum(cv2.blur(Y,(9,9)),.01)
gr=(2*g-rr-b)/np.maximum(rr+g+b,20);Yb=cv2.blur(Y,(5,5));tree=grn&(g-b>6)&(((gr>.045)&(rough>.24))|((gr>.075)&(Yb<.155)));wd=cv2.dilate(wat.astype(np.uint8),np.ones((7,7)))>0;tree&=~(wd&(g-b<12));tree=cv2.morphologyEx(tree.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3)));tree=cv2.morphologyEx(tree,cv2.MORPH_CLOSE,np.ones((3,3)))
# 影を持ち上げ、昼の光の強弱を外して「色」だけにする
T=.17;k=np.where(Y<T,T*np.power(np.maximum(Y,.004)/T,.42)/np.maximum(Y,.004),1.);al=lin*k[...,None];hi=al.max(2);al*=np.where(hi>.55,(.55+(hi-.55)*.35)/np.maximum(hi,.01),1)[...,None]
gm=al.mean(2,keepdims=True);al=gm+(al-gm)*1.25;neu=np.float32([.27,.28,.285]);bad=(~ok)|wat|(h>70);bad=cv2.dilate(bad.astype(np.uint8),np.ones((3,3)));al[bad>0]=neu
# 欠けの境目をなじませる
eg=cv2.GaussianBlur((~ok).astype(np.float32),(0,0),12)[...,None];eg=np.clip(eg*2,0,1);al=al*(1-eg)+neu*eg
out=(np.clip(al,0,1)**(1/2.2)*255).astype(np.uint8);cv2.imwrite(f'ortho/{c}_al.png',out)
def enc(im,q): B=io.BytesIO();Image.fromarray(im[...,::-1]).save(B,'WEBP',quality=q,method=5);return B.getvalue()
big=enc(out,62);sm=enc(cv2.resize(out,(PX//2,PX//2),interpolation=cv2.INTER_AREA),64);print('KB',len(big)//1000,len(sm)//1000)
# 木の位置：緑の塊の中を、およそ6m間隔で
rng=np.random.default_rng(3);dt=cv2.distanceTransform(tree,cv2.DIST_L2,3)*p;P=[]
occ=np.zeros((PX,PX),np.uint8);ys,xs=np.nonzero(dt>1.2);ordr=np.argsort(-(dt[ys,xs]+rng.random(len(ys))*2.5))
for i in ordr:
    y,x=ys[i],xs[i]
    if occ[y,x]: continue
    d=dt[y,x];R=float(np.clip(d*.9+1.2,2.0,5.2)*(.8+.4*rng.random()));P.append((X0+(x+.5)*p,Z0+(y+.5)*p,R));cv2.circle(occ,(int(x),int(y)),max(1,int(R*1.35/p)),1,-1)
P=np.array(P);print('trees',len(P));np.save(f'ortho/{c}_trees.npy',P)
for nm,w in((f'photo-{c}',big),(f'photo-{c}-s',sm)):
    t=P if not nm.endswith('-s') else P[::2];d={'t':w,'tr':np.round(np.c_[t[:,0]*3,t[:,1]*3,t[:,2]*20]).astype(np.int16)};meta,bl,off={},b'',0
    for kk,v in d.items(): q=v if isinstance(v,bytes) else v.tobytes();pad=(-off)%4;bl+=b'\0'*pad;off+=pad;meta[kk]=[off,len(q)] if isinstance(v,bytes) else [off,int(v.size),'i2'];bl+=q;off+=len(q)
    hd=json.dumps(dict(m=meta,b=[X0,Z0,S]),separators=(',',':')).encode();hd+=b' '*((-len(hd))%4);open(f'app/data/{nm}.bin','wb').write(gzip.compress(struct.pack('<I',len(hd))+hd+bl,6))
v=out.copy();v[tree>0]=(0,255,0);print('緑',tree.mean());cv2.imwrite('ortho/v.jpg',np.hstack([out[1500:2200,500:1500],v[1500:2200,500:1500]]) if c=='tokyo' else v[2300:3000,1700:2700])
