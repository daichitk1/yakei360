# 配布用にまとめる：a=骨格と灯り, b=低い建物, o=区の外側の低い建物
import sys,json,pickle,io,struct,gzip,numpy as np,cv2,shapely,shapely.affinity,time,base64
import mapbox_earcut as ec
from PIL import Image
from lib import O
import re
T0=time.time();c=sys.argv[1];log=lambda *a:print(*a,round(time.time()-T0),'s',flush=True)
z=np.load(f'b_{c}_ras.npz');X0,X1,Z0,Z1,m=[float(v) for v in z['box']];g=z['g'];idr=z['idr'];Hh,Ww=g.shape
D=pickle.load(open(f'c1_{c}.pkl','rb'));K,H,A,F=D['K'],D['H'].copy(),D['A'],D['F'];n=len(K);C2=np.load(f'c2_{c}.npz');busy4=C2['busy4'];TS=1000.
def pack(d):
    meta,blob,off={},b'',0;parts=[]
    for k,v in d.items():
        if v is None: continue
        b=v if isinstance(v,(bytes,bytearray)) else np.ascontiguousarray(v).tobytes();pad=(-off)%4;parts.append(b'\0'*pad);off+=pad
        meta[k]=[off,len(b)] if isinstance(v,(bytes,bytearray)) else [off,int(v.size),v.dtype.str[1:]];parts.append(b);off+=len(b)
    return meta,b''.join(parts)
def save(name,d,**hd):
    meta,blob=pack(d);h=json.dumps(dict(m=meta,**hd),separators=(',',':')).encode();h+=b' '*((-len(h))%4);gz=gzip.compress(struct.pack('<I',len(h))+h+blob,9);open(f'app/data/{name}.bin','wb').write(gz);log(name,len(gz)//1000,'KB',{k:v[1] for k,v in meta.items()})
gs=lambda x,zz:g[((zz-Z0)/m).astype(int).clip(0,Hh-1),((x-X0)/m).astype(int).clip(0,Ww-1)]
bs=lambda x,zz:busy4[((zz-Z0)/m/4).astype(int).clip(0,busy4.shape[0]-1),((x-X0)/m/4).astype(int).clip(0,busy4.shape[1]-1)]
mk=json.loads(re.search(r'=\s*(\{.*\})',open('app/marks.js').read().replace('\n',' '),re.S)[1]) if False else None
from spots import ll
skip={'tokyo':[(139.7455,35.6586,75,60),(139.8107,35.7101,70,150)],'yokohama':[(139.6509,35.44393,28,50),(139.6368,35.4554,55,30)]}[c]
G=pickle.load(open(f'c1_{c}_g.pkl','rb'));G=np.array([shapely.Point(0,0) if q is None else q for q in G],dtype=object)
ob=shapely.oriented_envelope(G);oa=shapely.area(ob);ce=shapely.centroid(G);cx=shapely.get_x(ce);cz=shapely.get_y(ce);log('obb')
ok=(A>7)&(H>2.2);ok[0]=False
for lo,la,rr,hh in skip:
    x,zz=ll(c,lo,la);ok&=~((np.hypot(cx-x,cz-zz)<rr)&(H>hh))
# 立体のまま使う建物（高層と名建築）
sel=np.zeros(n,bool);tall=125 if c=='tokyo' else 60;sel|=(H>tall)&(A>300)
sp={'tokyo':[(139.7661,35.6811,190),(139.7448,35.6759,110),(139.6922,35.6896,150),(139.7006,35.6590,90),(139.7755,35.6268,90),(139.7937,35.6300,170)],'yokohama':[(139.6428,35.4524,95),(139.6326,35.4583,70),(139.6313,35.4549,80),(139.6418,35.4470,60),(139.6400,35.4485,50)]}[c]
for lo,la,rr in sp:
    x,zz=ll(c,lo,la);sel|=(np.hypot(cx-x,cz-zz)<rr)&(H>8)&(A>200)
sel&=ok
t=np.load(f'b_{c}_tris.npy',mmap_mode='r');keep=[];kid=[]
for i in range(0,len(t),3000000):
    a=np.array(t[i:i+3000000]);ci=((a[:,0::3].mean(1)-X0)/m).astype(int).clip(0,Ww-1);ck=((a[:,2::3].mean(1)-Z0)/m).astype(int).clip(0,Hh-1);k=idr[ck,ci];q=sel[k];keep.append(a[q]);kid.append(k[q])
t=np.concatenate(keep);kid=np.concatenate(kid);nt=np.bincount(kid,minlength=n);ym=np.full(n,-1e9);np.maximum.at(ym,kid,t[:,1::3].max(1));base=gs(cx,cz)
mesh=sel&(nt>=(18 if c=='yokohama' else 26))&(nt<(9000 if c=='yokohama' else 2600))&((ym-base)>H*.8)&((ym-base)<H*1.25);q=mesh[kid];t=t[q];kid=kid[q];log('mesh bldg',mesh.sum(),'tri',len(t))
v=t.reshape(-1,3);vi=np.repeat(kid,3);qv=np.column_stack([np.round(v[:,0]*3),np.round(v[:,1]*10),np.round(v[:,2]*3),vi]).astype(np.int64);uq,inv=np.unique(qv,axis=0,return_inverse=True);idx=inv.reshape(-1,3);good=(idx[:,0]!=idx[:,1])&(idx[:,1]!=idx[:,2])&(idx[:,0]!=idx[:,2]);idx=idx[good].astype(np.uint32)
vk=uq[:,3];mp=uq[:,:3].astype(np.int16);mb=np.round(np.minimum(base[vk],9999)*10).astype(np.int16);mp=np.column_stack([mp,mb]);ma=np.column_stack([K[vk],np.clip(bs(cx[vk],cz[vk])*255,0,255),(vk*37)%251,np.clip(H[vk]/2,0,255)]).astype(np.uint8)
ok&=~mesh
# 箱：向き・寸法
co=shapely.get_coordinates(ob[ok]);nc=shapely.get_num_coordinates(ob[ok]);fi=np.nonzero(ok)[0];g5=nc==5;st=np.cumsum(np.r_[0,nc[:-1]])
P0=co[st];P1=co[np.minimum(st+1,len(co)-1)];P2=co[np.minimum(st+2,len(co)-1)];e1=P1-P0;e2=P2-P1;l1=np.hypot(*e1.T);l2=np.hypot(*e2.T);an=np.arctan2(e1[:,1],e1[:,0]);ratio=A[fi]/np.maximum(oa[fi],1e-3)
isbox=g5&(((A[fi]<190)&(H[fi]<14))|(ratio>.88))&(np.maximum(l1,l2)<126)&~((H[fi]>60)&(A[fi]>1.3*(1800+H[fi]*10)))
s=np.sqrt(np.clip(ratio,.45,1));bi=fi[isbox];B=dict(x=cx[bi],z=cz[bi],w=(l1*s)[isbox],d=(l2*s)[isbox],a=an[isbox],h=H[bi],y=base[bi],k=K[bi]);log('boxes',len(bi),'poly',(~isbox).sum())
pi_=fi[~isbox];V=[];VN=[];PB=[];PT=[];RI=[];RN=[]
for i in pi_:
    ge=G[i];ge=max(getattr(ge,'geoms',[ge]),key=lambda p:p.area)
    if ge.geom_type!='Polygon': continue
    ge=shapely.geometry.Polygon(ge.exterior).simplify(.8 if A[i]<3000 else 1.4)
    if ge.is_empty or ge.geom_type!='Polygon' or ge.area<8: continue
    h=float(H[i]);tg=1800+h*10;parts=[(ge,0.,h)]
    if h>60 and ge.area>tg*1.3:
        f=(tg/ge.area)**.5;hu=ge.convex_hull if ge.area/ge.convex_hull.area>.75 else ge;pd=min(28.,h*.25);parts=[(ge,0.,pd),(shapely.affinity.scale(hu,f,f,origin='centroid').simplify(1.),pd-1,h)]
    for po,y0,h1 in parts:
        q=np.array(shapely.geometry.polygon.orient(po,1).exterior.coords)[:-1]
        if len(q)<3 or len(q)>250: continue
        tr=ec.triangulate_float64(q,np.array([len(q)],np.uint32));V.append(q);VN.append(len(q));PB.append((base[i]+y0,h1-y0,h1));PT.append((K[i],bs(cx[i:i+1],cz[i:i+1])[0]*255,(i*37)%251,0));RI.append(tr.astype(np.uint8));RN.append(len(tr)//3)
log('poly',len(V),'verts',sum(VN))
order=np.argsort([int((v[:,1].mean()-Z0)//TS)*100+int((v[:,0].mean()-X0)//TS) for v in V],kind='stable') if V else []
pick=lambda L:[L[i] for i in order]
V,VN,PB,PT,RI,RN=map(pick,(V,VN,PB,PT,RI,RN));ptile=np.array([int((v[:,1].mean()-Z0)//TS)*100+int((v[:,0].mean()-X0)//TS) for v in V],np.uint16)
def boxes(B,sel):
    B={k:v[sel] for k,v in B.items()};tl=((B['z']-Z0)//TS).astype(int)*100+((B['x']-X0)//TS).astype(int);o=np.lexsort((-B['h'],tl));B={k:v[o] for k,v in B.items()};tl=tl[o]
    u,cn=np.unique(tl,return_counts=True)
    return dict(bc=np.column_stack([np.round(B['x']*3),np.round(B['y']*10),np.round(B['z']*3),np.round(B['h']*10)]).clip(-32767,32767).astype(np.int16),bd=np.column_stack([np.clip(np.round(B['w']*2),3,255),np.clip(np.round(B['d']*2),3,255),np.round(B['a']/np.pi*127.5)%256,B['k']]).astype(np.uint8),bs=np.clip(bs(B['x'],B['z'])*255,0,255).astype(np.uint8),bt=np.column_stack([u,cn]).astype(np.uint32))
lo=B['h']<15.
if c=='tokyo': # 区の外側：2020年の屋根から
    t=np.load('out_tokyo.npy');v1=t[:,3:6]-t[:,:3];v2=t[:,6:]-t[:,:3];ar=.5*np.abs(v1[:,0]*v2[:,2]-v1[:,2]*v2[:,0]);y=t[:,1];cX=t[:,0::3].mean(1);cZ=t[:,2::3].mean(1)
    br=np.r_[True,(np.abs(np.diff(y))>.02)|(np.hypot(np.diff(cX),np.diff(cZ))>90)];k=np.cumsum(br)-1;N=k[-1]+1;W=np.bincount(k,ar,N)+1e-6;mx=np.bincount(k,ar*cX,N)/W;mz=np.bincount(k,ar*cZ,N)/W
    def mom(a,b,ma,mb): # 三角形の二次モーメント
        s=np.zeros(len(t));A_=[a[:,i]-ma[k] for i in range(3)];B_=[b[:,i]-mb[k] for i in range(3)]
        for i in range(3):
            for j in range(3): s+=A_[i]*B_[j]*(2 if i==j else 1)
        return np.bincount(k,s*ar/12,N)/W
    xx=mom(t[:,0::3],t[:,0::3],mx,mx);zz_=mom(t[:,2::3],t[:,2::3],mz,mz);xz=mom(t[:,0::3],t[:,2::3],mx,mz);th=.5*np.arctan2(2*xz,xx-zz_);r=np.sqrt(((xx-zz_)/2)**2+xz**2);a=np.sqrt(12*np.maximum((xx+zz_)/2+r,1));b=np.sqrt(12*np.maximum((xx+zz_)/2-r,.6));f=np.sqrt(np.clip(W/(a*b),.4,1));yy=y[np.r_[0,np.nonzero(br[1:])[0]+1]];gy=gs(mx,mz);h=yy-gy
    q=(h>2.4)&(W>12)&(h<250)&(np.maximum(a,b)<126)&(mx>X0+30)&(mx<X1-30)&(mz>Z0+30)&(mz<Z1-30)&(np.hypot(mx,mz)<11800);rr=np.random.default_rng(3).random(N)
    kk=np.where(W>900,np.where(h>14,2,6),np.where(h<10,1,2));kk=np.where((h>18)&(rr<.18),0,kk);kk=np.where((h>8)&(h<18)&(rr>.9),3,kk);OB=dict(x=mx[q],z=mz[q],w=(a*f)[q],d=(b*f)[q],a=th[q],h=h[q],y=gy[q],k=kk[q].astype(np.uint8));log('outer',q.sum())
    big=OB['h']>=15;B={k_:np.concatenate([B[k_],OB[k_][big]]) for k_ in B};lo=B['h']<15;save(f'sky-{c}-o',boxes(OB,~big))
save(f'sky-{c}-b',boxes(B,lo))
# 地面
gd=48.;nx=int((X1-X0)/gd);nz=int((Z1-Z0)/gd);gg=cv2.GaussianBlur(g,(0,0),6/m);xs=X0+np.arange(nx+1)*gd;zs=Z0+np.arange(nz+1)*gd;gy=gg[((zs-Z0)/m).astype(int).clip(0,Hh-1)][:,((xs-X0)/m).astype(int).clip(0,Ww-1)]
E=np.load(f'c2_{c}_E.npy',mmap_mode='r');S=max(X1-X0,Z1-Z0)
def tex(x0,z0,S,px,q,mq=None):
    k=S/px;M_=np.float32([[k/m,0,(x0-X0)/m+k/m/2-.5],[0,k/m,(z0-Z0)/m+k/m/2-.5]]);f=lambda a,s:cv2.warpAffine(cv2.GaussianBlur(a.astype(np.float32),(0,0),max(.01,s)) if s>.35 else a.astype(np.float32),M_,(px,px),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=0)
    sg=max(0,(k/m-1)*.45);L=np.dstack([f(E[...,i],sg) for i in range(3)]);L=np.sqrt(np.clip(L/7.,0,1))*255
    M2=np.dstack([f(C2['r'],sg)*255,f(C2['w'],sg)*255,f(np.maximum(C2['dark'],0),sg)])
    o=[]
    for a,qq in((L,q),(M2 if mq is None else cv2.resize(M2,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA),mq or 45)): b=io.BytesIO();Image.fromarray(a.clip(0,255).astype(np.uint8)).save(b,'WEBP',quality=qq,method=4);o.append(b.getvalue())
    return o
px=4096;l0,m0=tex(X0,Z0,S,px,72,55 if c=='tokyo' else None);log('tex',len(l0)//1000,len(m0)//1000);ins=None;l1=m1=None
if c=='tokyo': ins=[-5600.,-4800.,8600.];l1,m1=tex(*ins,3072,74);log('inset',len(l1)//1000,len(m1)//1000)
# 灯り：1kmごと、強い順
P=C2['P'];P=P[(P[:,4]>.05)];tl=((P[:,2]-Z0)//TS).astype(int)*100+((P[:,0]-X0)//TS).astype(int);o=np.lexsort((-P[:,4],tl));P=P[o];u,cn=np.unique(tl[o],return_counts=True)
pp=np.column_stack([np.round(P[:,0]*3),np.round(P[:,1]*10),np.round(P[:,2]*3)]).clip(-32767,32767).astype(np.int16);pc=np.column_stack([P[:,3]+16*P[:,5],np.clip(P[:,4]*50,1,255)]).astype(np.uint8)
PA=pickle.load(open(f'c2_{c}_paths.pkl','rb'));pt=np.concatenate([p[2] for p in PA]);pa=np.array([[len(p[2]),p[0],int(p[1]*10)] for p in PA],np.uint16)
hi=boxes(B,~lo)
save(f'sky-{c}-a',dict(**hi,mp=mp.astype(np.int16),ma=ma,mi=idx,pv=np.round(np.concatenate(V)*3).astype(np.int16),pn=np.array(VN,np.uint8),pb=np.round(np.array(PB)*10).astype(np.int16),pt=np.array(PT).clip(0,255).astype(np.uint8),pr=np.concatenate(RI),pk=np.array(RN,np.uint8),pl=ptile,gh=np.round(gy*10).astype(np.int16),l0=l0,m0=m0,l1=l1,m1=m1,lp=pp,lc=pc,lt=np.column_stack([u,cn]).astype(np.uint32),wt=np.round(pt*np.array([3,10,3])).clip(-32767,32767).astype(np.int16),wa=pa),box=[X0,Z0,X1-X0,Z1-Z0],S=S,ins=ins,gd=[gd,nx,nz],ts=TS)
