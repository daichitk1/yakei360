# 地図用：建物を向き付きの箱にし、地面の画像を作る
from bake3 import *
def run(c):
    C=City(c);C.glow=None;idr=C.idr;n=len(C.hs);y,x=np.nonzero(idr);k=idr[y,x];X=C.X0+(x+.5)*C.m;Z=C.Z0+(y+.5)*C.m
    ct=np.bincount(k,minlength=n).astype(float);mx=np.bincount(k,X,n)/np.maximum(ct,1);mz=np.bincount(k,Z,n)/np.maximum(ct,1);dx=X-mx[k];dz=Z-mz[k]
    xx=np.bincount(k,dx*dx,n)/np.maximum(ct,1);zz=np.bincount(k,dz*dz,n)/np.maximum(ct,1);xz=np.bincount(k,dx*dz,n)/np.maximum(ct,1)
    th=.5*np.arctan2(2*xz,xx-zz);r=np.sqrt(((xx-zz)/2)**2+xz**2);a=np.sqrt(12*((xx+zz)/2+r));b=np.sqrt(np.maximum(12*((xx+zz)/2-r),4))
    b=np.minimum(b,ct*C.m**2/np.maximum(a,1)*1.15);hm={'yokohama':7,'tokyo':22}[c];box={'yokohama':(-2900,3600,-2600,2600),'tokyo':(-8200,7200,-7800,6800)}[c]
    ok=(ct>0)&(C.hs>=hm)&(a>5)&(mx>box[0])&(mx<box[1])&(mz>box[2])&(mz<box[3])&(C.hs<330)
    if c=='yokohama': ok&=(C.hs>12)|(ct*C.m**2>350)
    i=np.nonzero(ok)[0];print(c,'boxes',len(i))
    q=1 if c=='tokyo' else .5
    p=np.column_stack([mx[i]/q,mz[i]/q]).round().astype(np.int16);d=np.column_stack([np.clip(a[i],0,255),np.clip(b[i],0,255),np.clip(C.hs[i]/1.4,0,255),(th[i]/np.pi*127).round()+128]).astype(np.uint8);u=C.us[i].astype(np.uint8)
    pad=1200;x0,x1,z0,z1=box;S_=max(x1-x0,z1-z0)+2*pad;cx=(x0+x1)/2;cz=(z0+z1)/2
    bb=(C.top>-1e8).astype(np.float32);px=4096;m=S_/px
    def smp(a,k=1):
        if k>1: a=cv2.blur(a,(k,k))
        return cv2.warpAffine(a,np.float32([[m/C.m,0,(cx-S_/2-C.X0)/C.m],[0,m/C.m,(cz-S_/2-C.Z0)/C.m]]),(px,px),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=0)
    kk=max(1,int(round(m/C.m)));r_=C.r.astype(np.float32);wide=cv2.dilate(cv2.erode(C.r,np.ones((int(9/C.m)|1,)*2)),np.ones((int(9/C.m)|1,)*2)).astype(np.float32)
    ras=np.dstack([np.maximum(smp(r_,kk)*110,smp(wide,kk)*255),smp(C.w.astype(np.float32),kk)*255,smp(bb*np.clip(60+(C.top-C.g)*2.2,0,255),kk)]).clip(0,255).astype(np.uint8)
    f=io.BytesIO();Image.fromarray(ras).save(f,'WEBP',quality=70,method=6)
    meta,blob=pack(dict(p=p,d=d,u=u,t=f.getvalue()));hd=json.dumps(dict(m=meta,q=q,box=[cx-S_/2,cz-S_/2,S_],view=box),separators=(',',':')).encode();hd+=b' '*((-len(hd))%4)
    gz=gzip.compress(struct.pack('<I',len(hd))+hd+blob,9);open(f'app/data/map-{c}.bin','wb').write(gz);print('map',c,len(gz)//1000,'KB tex',len(f.getvalue())//1000)
    cv2.imwrite(f'mapt_{c}.png',cv2.resize(ras,(900,900),interpolation=cv2.INTER_AREA))
run(sys.argv[1])
