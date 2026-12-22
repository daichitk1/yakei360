import sys,json,os,time
from ras import *;from spots import *;import cv2
lc=ctypes.CDLL('/home/claude/cube.so');lc.cube.argtypes=[ctypes.c_void_p,ctypes.c_long,ctypes.c_void_p,ctypes.c_int,ctypes.c_int,ctypes.c_float,ctypes.c_void_p,ctypes.c_void_p]
N=2048
class City:
    def __init__(s,c):
        s.c=c;z=np.load(f'b_{c}_ras.npz');s.g=z['g'];s.w=z['w'].copy();s.r=z['r'];s.idr=z['idr'];s.us=z['us'];s.hs=z['hs'];s.X0,s.X1,s.Z0,s.Z1,s.m=z['box'];s.H,s.W=s.g.shape
        s.T=np.load(f'b_{c}_tris.npy',mmap_mode='r+')
        s.top=np.full((s.H,s.W),-1e9,np.float32);top(np.asarray(s.T),s.X0,s.Z0,s.m,s.W,s.H,s.top)
        b=(s.top>-1e8).astype(np.uint8)
        if c=='tokyo':
            xs=s.X0+np.arange(s.W)*s.m;zs=s.Z0+np.arange(s.H)*s.m;s.w[np.ix_(zs>7200,xs<-3000)]=0
            q=cv2.dilate(b,np.ones((5,5)));w=s.w&(1-q);n,lab,st,_=cv2.connectedComponentsWithStats(w,8);k=st[:,4]*s.m**2>60000;k[0]=False;s.w=k[lab].astype(np.uint8)
        s.g[s.w>0]=0
        # 自作する塔の場所にあるPLATEAUの箱は外す
        t=np.array(s.T);cx=t[:,0::3];cz=t[:,2::3];kill=np.zeros(len(t),bool)
        for lo,la,R,hh in {'yokohama':[(139.6509,35.44393,26,22)],'tokyo':[(139.745556,35.658611,62,24),(139.810722,35.710056,70,60)]}[c]:
            x,z=ll(c,lo,la);kill|=(np.hypot(cx-x,cz-z).min(1)<R)&(t[:,1::3].max(1)>hh)
        s.T=np.ascontiguousarray(t[~kill]);print('removed tower tris',kill.sum());del t,cx,cz
        if c=='yokohama':
            d=json.load(open('src/yokohama-osm-streets.json'));ox,oy=d['origin'];cov=cv2.dilate(s.r,np.ones((101,101)))
            wd={'motorway':16,'trunk':16,'primary':14,'secondary':11,'tertiary':9,'residential':5,'service':4,'unclassified':6,'living_street':4};lay=np.zeros_like(s.r)
            for q in d['carriageways']:
                n=d['highways'][q[0]].replace('_link','');P=np.array(q[6:],float).reshape(-1,2);x,z=ll(c,ox+P[:,0]*1e-6,oy+P[:,1]*1e-6);p=np.round(np.column_stack([(x-s.X0)/s.m,(z-s.Z0)/s.m])).astype(np.int32)
                cv2.polylines(lay,[p],False,1,max(1,int(round((q[2]/10 or wd.get(n,5))/s.m))))
            s.r=np.where((cov==0)&(s.w==0),lay,s.r).astype(np.uint8)
        s.lights()
        s.coarse=s.grid(s.X0,s.X1,s.Z0,s.Z1,30)
    def quick(s,e,a0=280,a1=435):
        n=256;iz=np.zeros((6,n,n),np.float32);ids=np.full((6,n,n),-1,np.int32);T=s.T;ee=np.array(e,np.float32)
        if getattr(s,'nk',None)!=(round(e[0]/600),round(e[2]/600)):
            s.nk=(round(e[0]/600),round(e[2]/600))
            c=T.reshape(-1,3,3).mean(1);s.near_=np.ascontiguousarray(T[(np.hypot(c[:,0]-e[0],c[:,2]-e[2])<4500)])
        lc.cube(s.near_.ctypes.data,len(s.near_),ee.ctypes.data,n,0,0.,iz.ctypes.data,ids.ctypes.data);lc.cube(s.coarse.ctypes.data,len(s.coarse),ee.ctypes.data,n,10**8,0.,iz.ctypes.data,ids.ctypes.data)
        a=np.radians(np.arange(a0,a1,1.5));d=0
        for el in(-1.5,-.5,1.): f,u,v,m=face_uv(np.sin(a),np.full(a.shape,np.tan(np.radians(el))),-np.cos(a),n);d=d+np.minimum(3500,1/np.maximum(iz[f,v,u],1/3500)).mean()
        return float(d)
    def ij(s,x,z): return np.clip(((np.asarray(z)-s.Z0)/s.m).astype(int),0,s.H-1),np.clip(((np.asarray(x)-s.X0)/s.m).astype(int),0,s.W-1)
    def gh(s,x,z):
        u=((np.asarray(x,np.float32)-s.X0)/s.m-.5).astype(np.float32);v=((np.asarray(z,np.float32)-s.Z0)/s.m-.5).astype(np.float32);sh=u.shape
        n=max(1,int(np.ceil(u.size/30000)));u=u.ravel();v=v.ravel();o=np.empty(u.size,np.float32)
        for i in range(0,u.size,30000): o[i:i+30000]=cv2.remap(s.g,u[i:i+30000][None],v[i:i+30000][None],cv2.INTER_LINEAR,borderValue=0)[0]
        return o.reshape(sh)
    def grid(s,x0,x1,z0,z1,d,hole=None):
        x=np.arange(x0,x1+.1,d,np.float32);z=np.arange(z0,z1+.1,d,np.float32);X,Z=np.meshgrid(x,z);P=np.stack([X,s.gh(X,Z),Z],-1)
        a,b,c,e=P[:-1,:-1],P[:-1,1:],P[1:,:-1],P[1:,1:];t=np.concatenate([np.stack([a,c,b],2),np.stack([b,c,e],2)]).reshape(-1,9)
        if hole: m=t.reshape(-1,3,3).mean(1);t=t[~((np.abs(m[:,0]-hole[0])<hole[2])&(np.abs(m[:,2]-hole[1])<hole[2]))]
        return t.astype(np.float32)
    def lights(s):
        # 道路の中心線に沿った街灯：距離変換の尾根を間引く
        r=s.r.copy();b=(s.top>-1e8);d=cv2.distanceTransform(r,cv2.DIST_L2,5)
        ridge=(d>=cv2.dilate(d,np.ones((3,3)))-.01)&(d>=1)&(s.w==0)
        y,x=np.nonzero(ridge);rng=np.random.default_rng(1);o=rng.permutation(len(y));y,x=y[o],x[o];wd=d[y,x]*s.m
        cell=np.where(wd>7,26,34);key=((y*s.m/cell).astype(np.int64)*100003+(x*s.m/cell).astype(np.int64))*2+(wd>7);_,i=np.unique(key,return_index=True)
        s.lx=s.X0+(x[i]+.5)*s.m;s.lz=s.Z0+(y[i]+.5)*s.m;s.lw=wd[i]
        # 建物のすき間の弱い灯り（道路データのない所も含む）
        gap=(~b)&(s.w==0)&(cv2.boxFilter(b.astype(np.float32),-1,(int(90/s.m),)*2)>.12)
        y,x=np.nonzero(gap&(rng.random(b.shape)<s.m*s.m/900));s.lx=np.concatenate([s.lx,s.X0+(x+.5)*s.m]);s.lz=np.concatenate([s.lz,s.Z0+(y+.5)*s.m]);s.lw=np.concatenate([s.lw,np.full(len(x),2.)])
        s.ly=s.gh(s.lx,s.lz)+np.where(s.lw>7,9,5)
def render(C,e,ex,extra,iz=None,ids=None):
    e=np.array(e,np.float32);iz=np.zeros((6,N,N),np.float32);ids=np.full((6,N,N),-1,np.int32);T=C.T
    b=len(T)
    if ex>0:
        k=np.hypot(T[:,0::3]-e[0],T[:,2::3]-e[2]).min(1)<ex;k&=T[:,1::3].max(1)>e[1]-120;i=np.nonzero(k)[0];sv=T[i].copy();T[i]=0
    lc.cube(T.ctypes.data,len(T),e.ctypes.data,N,0,0.,iz.ctypes.data,ids.ctypes.data)
    if ex>0: T[i]=sv
    for t in extra: lc.cube(t.ctypes.data,len(t),e.ctypes.data,N,b,0.,iz.ctypes.data,ids.ctypes.data);b+=len(t)
    return iz,ids
def face_uv(dx,dy,dz,N=N):
    a=np.stack([dx,-dx,dy,-dy,dz,-dz]);f=a.argmax(0);m=a.max(0);x=np.choose(f,[dz,-dz,dx,dx,-dx,dx]);y=np.choose(f,[dy,dy,dz,-dz,dy,dy]);h=N/2
    return f,np.clip((h+h*x/m).astype(int),0,N-1),np.clip((h-h*y/m).astype(int),0,N-1),m
def seen(iz,e,P,tol):
    d=P-np.array(e);f,u,v,m=face_uv(d[:,0],d[:,1],d[:,2]);z=1/np.maximum(iz[f,v,u],1e-9);r=np.linalg.norm(d,axis=1)/m;return (z*r)>=np.linalg.norm(d,axis=1)-tol
def eye(C,s):
    n,k,p,md,h,ex=s;x,z=p if k=='m' else ll(C.c,*p);x=float(x);z=float(z);i,j=C.ij(x,z);b=C.top>-1e8
    if md=='g':
        q=cv2.erode(((C.w==0)&~b).astype(np.uint8),np.ones((3,3)));R=60;sub=q[i-R:i+R+1,j-R:j+R+1];ys,xs=np.nonzero(sub)
        k=((ys-R)**2+(xs-R)**2).argmin();i2,j2=i-R+ys[k],j-R+xs[k];x2,z2=C.X0+(j2+.5)*C.m,C.Z0+(i2+.5)*C.m
        if (x2-x)**2+(z2-z)**2<1.5: x2,z2=x,z
        mv=np.hypot(x2-x,z2-z);x,z=float(x2),float(z2);y=float(C.gh([x],[z])[0])+h
    elif md=='f': mv=0;y=float(h)
    elif md=='s':
        best=(-1,);mv=0;a0,a1,gm,R=ex
        for ax in np.arange(-R,R+1,14):
            for az in np.arange(-R,R+1,14):
                X_,Z_=x+ax,z+az;a_,b_=C.ij(X_,Z_)
                if b[a_-3:a_+4,b_-3:b_+4].any() or C.g[a_,b_]<gm or C.w[a_,b_]: continue
                e_=(X_,float(C.g[a_,b_])+h,Z_);q_=C.quick(e_,a0,a1);best=max(best,(q_,e_))
        print('best',best);return best[1],0
    elif md=='r': mv=0;y=float(C.top[i-3:i+4,j-3:j+4].max())+h
    else: mv=0;i0,j0=C.ij(x,z);y=float(np.median(C.g[i0-30:i0+31,j0-30:j0+31]))+h
    return (x,y,z),mv
