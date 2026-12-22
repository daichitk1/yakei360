# 水面マスク：全リングの偶奇判定をラスタの行ごとに行う
import json,tarfile,numpy as np
from pyproj import Transformer
T=Transformer.from_crs(4326,6677,always_xy=True);I=Transformer.from_crs(6677,4326,always_xy=True)
O={'yokohama':(-17500.,-60800.),'tokyo':(-7000.,-37000.)}
R={'yokohama':(-6000,7000,-6000,6000,2.0),'tokyo':(-12000,14000,-13000,13000,4.0)}
d=json.load(tarfile.open('/home/claude/water/w1.tgz').extractfile('package/map.geo.json'))
rings=[np.asarray(r) for g in d['geometries'] for p in (g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]) for r in p]
del d
for c,(x0,x1,z0,z1,m) in R.items():
    ox,oy=O[c];W=int((x1-x0)/m);H=int((z1-z0)/m)
    la=[I.transform(ox+x,oy-z) for x in(x0,x1) for z in(z0,z1)];lon=[a[0] for a in la];lat=[a[1] for a in la];b=(min(lon)-.02,min(lat)-.02,max(lon)+.02,max(lat)+.02)
    A=[];Bv=[]
    for r in rings:
        if r[:,1].max()<b[1] or r[:,1].min()>b[3]: continue
        p,q=r[:-1],r[1:];k=(np.maximum(p[:,1],q[:,1])>=b[1])&(np.minimum(p[:,1],q[:,1])<=b[3])
        A.append(p[k]);Bv.append(q[k])
    A=np.concatenate(A);Bv=np.concatenate(Bv)
    # 範囲外の遠い辺は経度を保ったまま、行判定だけに使う（範囲の左にあるものだけが効く）
    k=np.minimum(A[:,0],Bv[:,0])<=b[2];A=A[k];Bv=Bv[k]
    far=np.maximum(A[:,0],Bv[:,0])<b[0]
    def proj(P):
        q=P.copy();q[:,0]=np.clip(q[:,0],b[0]-1,b[2]+1);x,y=T.transform(q[:,0],q[:,1]);return np.column_stack([x-ox,-(y-oy)])
    a,bb=proj(A),proj(Bv)
    cnt=np.zeros((H,W+1),np.int32);zc=z0+(np.arange(H)+.5)*m
    lo=np.minimum(a[:,1],bb[:,1]);hi=np.maximum(a[:,1],bb[:,1])
    r0=np.ceil((lo-z0)/m-.5).astype(int);r1=np.ceil((hi-z0)/m-.5).astype(int)
    r0=np.clip(r0,0,H);r1=np.clip(r1,0,H)
    for i in np.nonzero(r1>r0)[0]:
        rr=np.arange(r0[i],r1[i]);t=(zc[rr]-a[i,1])/(bb[i,1]-a[i,1]);x=a[i,0]+t*(bb[i,0]-a[i,0])
        cc=np.clip(np.ceil((x-x0)/m-.5).astype(int),0,W);cnt[rr,cc]+=1
    mask=(np.cumsum(cnt,1)[:,:W]&1).astype(np.uint8)
    np.save(f'/home/claude/water/{c}.npy',mask);print(c,mask.shape,mask.mean(),len(A))
