import sys
from ras import *;import cv2,json,gc
import pyarrow.parquet as pq,shapely,shapely.affinity,mapbox_earcut as ec
from pyproj import Transformer
from scipy import ndimage as nd
T=Transformer.from_crs(4326,6677,always_xy=True)
import time;T0=time.time();c=sys.argv[1];ox,oy=O[c]
X0,X1,Z0,Z1,m={'yokohama':(-3000,6400,-4200,5000,2.0),'tokyo':(-9500,9500,-10500,10500,3.0)}[c]
W=int((X1-X0)/m);H=int((Z1-Z0)/m)
loc=lambda lon,lat:(lambda a:(a[0]-ox,-(a[1]-oy)))(T.transform(lon,lat))
g=top(L(c,'terrain'),X0,Z0,m,W,H);has=g>-1e8
# ---- 水面 ----
if c=='tokyo':
    f=np.where(has,g,9);s=cv2.blur(f*f,(9,9))-cv2.blur(f,(9,9))**2
    w=has&(f>-.7)&(f<.45)&(s<.004);w=cv2.morphologyEx(w.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5)))
    w=cv2.dilate(w,np.ones((7,7)))&(f<.9).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(w,8);k=st[:,4]*m*m>40000;k[0]=False;w=k[lab].astype(np.uint8)
    w[~has]=1  # 地形のない海域
else:
    im=cv2.imread('/tmp/claude-tool-results/e9a18f7f-7b1c-5920-b40e-021f663a7ff3/mcp-remote-browser-blob-1797900190242-pl74nn-70271a3c.jpg').astype(int)
    wm=np.load('wm_y.npy');cx,cz=loc(139.65,35.452);mp=156543.03392*np.cos(np.radians(35.452))/2**15*1900/im.shape[1];dx=0;dy=19.8
    cv2.fillPoly(wm,[np.array([[1150,428],[1168,440],[1262,272],[1246,262]])],1);cv2.fillPoly(wm,[np.array([[1244,34],[1262,34],[1266,68],[1252,70]])],1)
    ys,xs=np.mgrid[0:H,0:W].astype(np.float32);u=((X0+(xs+.5)*m)-cx)/mp+im.shape[1]/2+dx;v=((Z0+(ys+.5)*m)-cz)/mp+im.shape[0]/2+dy
    big=cv2.remap(cv2.GaussianBlur(wm.astype(np.float32),(0,0),.8),u.astype(np.float32),v.astype(np.float32),cv2.INTER_CUBIC,borderValue=-1)
    w=(big>.5).astype(np.uint8);out=(v<34)|(v>im.shape[0]-2)|(u<1)|(u>im.shape[1]-2)
    # 画面の外：タイルがあれば地形から、なければ東と南は海、北は建物のある所だけ陸
    i2=cv2.imread('/tmp/claude-tool-results/e9a18f7f-7b1c-5920-b40e-021f663a7ff3/mcp-remote-browser-blob-1797902502507-zjdsmk-2de8203a.jpg').astype(int)
    w2=(np.abs(i2-np.array([255,210,189])).sum(2)<70).astype(np.uint8);w2=cv2.morphologyEx(w2,cv2.MORPH_CLOSE,np.ones((5,5)))
    n,lab,st,_=cv2.connectedComponentsWithStats(1-w2,8);sm2=st[:,4]<200;sm2[0]=False;w2[sm2[lab]]=1;n,lab,st,_=cv2.connectedComponentsWithStats(w2,8);sm2=st[:,4]<60;sm2[0]=False;w2[sm2[lab]]=0
    cx,cz=loc(139.66,35.452);mp*=2*1521/1900;px=(X0+(xs+.5)*m);pz=Z0+(ys+.5)*m
    b2=cv2.remap(w2.astype(np.float32),((px-cx)/mp+300).astype(np.float32),((pz-cz)/mp+450).astype(np.float32),cv2.INTER_LINEAR,borderValue=-1)
    w[out]=0;w[out&(b2>.5)]=1;w[out&(b2<0)&~has&(px>3600)]=1
# ---- 道路 ----
r=(top(L(c,'roads'),X0,Z0,m,W,H)>-1e8).astype(np.uint8)
print('ras',round(time.time()-T0),flush=True)
# ---- 2023/24年の建物 ----
idr=np.zeros((H,W),np.int32);h23=np.zeros((H,W),np.float32);us=[0];hs=[0];P=[None];k=1
code={'residential':1,'commercial':2,'public':3,'educational':3,'industrial':4}
import glob
fs=sorted(glob.glob('/home/claude/plateau/x/14100/*.parquet' if c=='yokohama' else '/home/claude/plateau/x/13*/buildings.parquet'))
for f in fs:
    pf=pq.ParquetFile(f)
    for b in pf.iter_batches(60000,columns=['geometry','measuredHeight','height','usage','centroid_lon','centroid_lat']):
        x,z=loc(b['centroid_lon'].to_numpy(),b['centroid_lat'].to_numpy());ok=np.nonzero((x>X0+20)&(x<X1-20)&(z>Z0+20)&(z<Z1-20))[0]
        if not len(ok): continue
        hh=b['height'].to_numpy(zero_copy_only=False);uu=b['usage'].to_pylist();G=shapely.from_wkb(b['geometry'].take(ok).to_numpy(zero_copy_only=False))
        G=shapely.transform(G,lambda q:np.column_stack(loc(q[:,0],q[:,1])))
        for i,ge in zip(ok,G):
            h=float(hh[i]) if hh[i]==hh[i] else 6.
            if h<=0 or h>700: h=6.
            if c=='yokohama' and h>250 and x[i]<-900: h=158.
            for po in getattr(ge,'geoms',[ge]):
                if po.area<1: continue
                a=np.round((shapely.get_coordinates(po.exterior)-[X0,Z0])/m*16).astype(np.int32);cv2.fillPoly(idr,[a],k,shift=4);
            if h>12 or c=='yokohama':
                q=[po for po in getattr(ge,'geoms',[ge]) if po.area>1.5]
                if q:
                    q.sort(key=lambda p:-p.area);ge=q[0] if sum(p.area for p in q)<q[0].area*2.02 and (len(q)==1 or abs(q[1].area-q[0].area)<.02*q[0].area) else shapely.unary_union([p if p.is_valid else p.buffer(0) for p in q])
                else: ge=None
            us.append(code.get(uu[i],0));hs.append(h);P.append(ge if (h>12 or c=='yokohama') else None);k+=1
import resource,time;mem=lambda n:print(n,resource.getrusage(resource.RUSAGE_SELF).ru_maxrss//1024,'MB',round(time.time()-T0),'s',flush=True);mem('attr')
hs=np.array(hs,np.float32);us=np.array(us,np.uint8);h23=hs[idr];print('attr bldg',k)
if c=='yokohama': w[(cv2.dilate((idr>0).astype(np.uint8),np.ones((61,61)))>0)&out]=0
# ---- DEM ----
gg=np.where(has,g,0).astype(np.float32);land_missing=~has&(w==0)
if land_missing.any():
    s=60;sm=lambda a:cv2.resize(cv2.GaussianBlur(cv2.resize(a,(W//10,H//10),interpolation=cv2.INTER_AREA),(0,0),25),(W,H))
    kn=(has&(w==0)).astype(np.float32);num=sm(gg*kn);den=sm(kn);fill=(num+3*.03)/(den+.03);gg[land_missing]=np.minimum(fill,2.6+np.maximum(0,cv2.distanceTransform((w==0).astype(np.uint8),cv2.DIST_L2,5)*m-60)*.012)[land_missing]
gg[w>0]=0
mem('dem')
# ---- 2020年の立体 ----
h20=np.full((H,W),-1e9,np.float32)
for n in('buildings_lod1','buildings_lod2'): top(L(c,n),X0,Z0,m,W,H,h20)
b20=h20>-1e8;a20=np.where(b20,h20-gg,0)
add=[];ids=[];cover=cv2.dilate((idr>0).astype(np.uint8),np.ones((41,41)))
mem('h20');sl=nd.find_objects(idr);mem('fo');skip={'tokyo':[loc(139.7455,35.6586),loc(139.8107,35.7101)],'yokohama':[loc(139.6509,35.44393)]}[c]
for i in range(1,k):
    q=sl[i-1] if i-1<len(sl) else None
    if q is None or P[i] is None: continue
    if i%5000==0: mem(i)
    M=idr[q]==i;h=hs[i];cur=a20[q][M];miss=(cur<=0).mean()
    new=(miss>.6 and (h>(12 if c=='tokyo' else 2.5))) or (h>28 and np.percentile(cur,97)<h*.62)
    if not new: continue
    ctr=P[i].centroid
    if any((ctr.x-a)**2+(ctr.y-b)**2<70**2 and h>90 for a,b in skip): continue
    fp=P[i].buffer(.25,quad_segs=1,join_style=2).buffer(-.25,quad_segs=1,join_style=2).simplify(.5);base=float(np.percentile(gg[q][M],10));tg=1800+h*10
    if h>60 and fp.area>tg*1.3:
        big=max(getattr(fp,'geoms',[fp]),key=lambda p:p.area);f=(tg/big.area)**.5;parts=[(fp,min(28.,h*.25)),(shapely.affinity.scale(big.convex_hull if big.area/big.convex_hull.area>.75 else big,f,f,origin=big.representative_point() if not big.contains(big.centroid) else big.centroid),h)]
    else: parts=[(fp,h)]
    for po,h in [(p,hh) for f_,hh in parts for p in getattr(f_,'geoms',[f_])]:
        if po.geom_type!='Polygon' or po.area<8: continue
        po=shapely.geometry.polygon.orient(po,1);rings=[np.array(po.exterior.coords)[:-1]]+[np.array(v.coords)[:-1] for v in po.interiors]
        v=np.concatenate(rings);t=ec.triangulate_float64(v,np.cumsum([len(x) for x in rings]).astype(np.uint32)).reshape(-1,3)
        yt=base+h;rf=np.empty((len(t),3,3),np.float32);rf[...,0]=v[t][...,0];rf[...,2]=v[t][...,1];rf[...,1]=yt
        n=np.cross(rf[:,1]-rf[:,0],rf[:,2]-rf[:,0])[:,1]<0;rf[n]=rf[n][:,::-1];add.append(rf)
        for R in rings:
            A,B=R,np.roll(R,-1,0);y0=np.full(len(A),base-2);y1=np.full(len(A),yt)
            q1=np.stack([np.stack([A[:,0],y0,A[:,1]],1),np.stack([A[:,0],y1,A[:,1]],1),np.stack([B[:,0],y1,B[:,1]],1)],1)
            q2=np.stack([np.stack([A[:,0],y0,A[:,1]],1),np.stack([B[:,0],y1,B[:,1]],1),np.stack([B[:,0],y0,B[:,1]],1)],1);add+= [q1.astype(np.float32),q2.astype(np.float32)]
    ids.append(i)
add=np.concatenate(add).reshape(-1,9);print('tall new',[(int(P[i].centroid.x),int(P[i].centroid.y),int(hs[i]),round(P[i].area)) for i in sorted(ids,key=lambda i:-hs[i])[:16]]);print('added',len(ids),'bldgs',len(add),'tris; tall:',sorted(np.round(hs[ids]).astype(int).tolist())[-14:])
# ---- 取り壊し ----
gone=((a20>30)&(idr==0)&(cover>0)).astype(np.uint8);keep=np.zeros_like(gone)
if c=='tokyo':
    for lo,la,rr in((139.7567,35.6556,60),(139.7836,35.6263,130)):
        a,b_=loc(lo,la);cv2.circle(keep,(int((a-X0)/m),int((b_-Z0)/m)),int(rr/m),1,-1)
gone=gone*keep;gone=cv2.morphologyEx(gone,cv2.MORPH_OPEN,np.ones((5,5)))
n,lab,st,ce=cv2.connectedComponentsWithStats(gone,8);kk=(st[:,4]*m*m>700);kk[0]=False;gone=cv2.dilate(kk[lab].astype(np.uint8),np.ones((5,5)))
print('removed',kk.sum(),[(int(X0+ce[i][0]*m),int(Z0+ce[i][1]*m),int(a20[lab==i].max())) for i in np.nonzero(kk)[0][np.argsort(-st[kk,4])][:12]])
TR=[]
for n in('buildings_lod1','buildings_lod2'):
    t=np.array(L(c,n));ci=((t[:,0::3].mean(1)-X0)/m).astype(int);ck=((t[:,2::3].mean(1)-Z0)/m).astype(int);ok=(ci>=0)&(ci<W)&(ck>=0)&(ck<H);t=t[ok];ci=ci[ok];ck=ck[ok]
    t=t[gone[ck,ci]==0];TR.append(t)
TR.append(add);t=np.concatenate(TR);np.save(f'b_{c}_tris.npy',t);print('tris',t.shape)
np.savez(f'b_{c}_ras.npz',g=gg.astype(np.float32),w=w,r=r,idr=idr,us=us,hs=hs,box=np.array([X0,X1,Z0,Z1,m]))
v=np.zeros((H,W,3),np.uint8);v[...]=30;v[w>0]=(110,70,20);v[r>0]=(90,90,90);h=np.full((H,W),-1e9,np.float32);top(t,X0,Z0,m,W,H,h);k2=h>-1e8;v[k2]=np.clip(70+(h-gg)[k2]*1.1,0,255)[:,None]*np.array((.4,.9,1));ha=np.full((H,W),-1e9,np.float32);top(add,X0,Z0,m,W,H,ha);v[(ha>-1e8),0]=255
cv2.imwrite(f'b_{c}.png',cv2.resize(v,None,fx=.28 if c=='yokohama' else .2,fy=.28 if c=='yokohama' else .2,interpolation=cv2.INTER_AREA))
