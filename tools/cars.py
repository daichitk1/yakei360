# 道路から車の灯り、公園から木の位置をつくり、各スポットの .bin に足す
import sys,os,json,gzip,struct,numpy as np,cv2
from scipy.ndimage import distance_transform_edt
def cars(c,R):
    p=f'cars_{c}.npz'
    if os.path.exists(p): return np.load(p)['a']
    g,w,r,idr,b=R;m=b[4];r=((r>0)&(idr==0)&(w==0)).astype(np.uint8)
    k=int(round(5/m))*2+1;maj=cv2.morphologyEx(r,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)));maj=cv2.dilate(maj,np.ones((3,3),np.uint8))&r
    print(c,'cell',m,'road share',r.mean(),'major',maj.mean())
    dt=cv2.distanceTransform(maj,cv2.DIST_L2,5)*m;rng=np.random.default_rng(5)
    H,W=maj.shape;out=[]
    F=cv2.GaussianBlur(maj.astype(np.float32),(0,0),6/m);gx=cv2.Sobel(F,cv2.CV_32F,1,0,ksize=3);gy=cv2.Sobel(F,cv2.CV_32F,0,1,ksize=3)
    s=18/m;Jx=cv2.GaussianBlur(gx*gx,(0,0),s);Jy=cv2.GaussianBlur(gy*gy,(0,0),s);Jc=cv2.GaussianBlur(gx*gy,(0,0),s)
    i,j=np.nonzero(maj&(dt>1.4)&(dt<17));pr=m*m/42;q=rng.random(len(i))<pr;i=i[q];j=j[q]
    th=.5*np.arctan2(2*Jc[i,j],Jx[i,j]-Jy[i,j]) # 勾配（道路を横切る向き）
    coh=np.hypot(Jx[i,j]-Jy[i,j],2*Jc[i,j])/(Jx[i,j]+Jy[i,j]+1e-9);tx,tz=-np.sin(th),np.cos(th)
    # 道の端への向き：中心線から外へ
    nx,nz=-gx[i,j],-gy[i,j];l=np.hypot(nx,nz)+1e-9;nx/=l;nz/=l
    s=np.sign(tz*nx-tx*nz);s[s==0]=1;hx,hz=tx*s,tz*s   # 左側通行：進む向きの左 (hz,-hx) が道の外側
    ok=(coh>.45);i,j,hx,hz=i[ok],j[ok],hx[ok],hz[ok]
    x=b[0]+(j+rng.random(len(j)))*m;zz=b[2]+(i+rng.random(len(i)))*m
    y=np.maximum(g[i,j],1.2)+.8;a=np.column_stack([x,y,zz,hx,hz]).astype(np.float32);np.savez_compressed(p,a=a);print(c,'cars',len(a));return a
PARK=dict(rinko=46,zounohana=26,yamashita=60,minatomieru=60,cupnoodle=30,nogeyama=60,odaiba=46,toyosu=34,harumi=40,shiba=80,sakurabashi=40,hammerhead=14,nipponmaru=12,takashima=12,portside=30,kamonyama=26,marunouchi=26,azabudai=30)
def trees(c,k,e,marks,R):
    if k not in PARK: return None
    g,w,r,idr,b=R;m=b[4];rng=np.random.default_rng(len(k)*7+ord(k[0]));out=[]
    land=((w==0)&(r==0)&(idr==0)).astype(np.uint8);D=cv2.distanceTransform(land,cv2.DIST_L2,5)*m
    for _ in range(6000):
        a=rng.random()*360;d=14+150*rng.random()**1.2;x=e[0]+np.sin(np.radians(a))*d;z=e[2]-np.cos(np.radians(a))*d;j=int((x-b[0])/m);i=int((z-b[2])/m)
        if not(0<=i<D.shape[0] and 0<=j<D.shape[1]) or D[i,j]<4: continue
        h=5.5+5*rng.random();gy=max(float(g[i,j]),1.2);top=np.degrees(np.arctan2(gy+h-e[1],d));hw=np.degrees(np.arctan2(h*.5,d))
        bad=False
        for q in marks:
            if q['v']<.3 or q['w']<2: continue
            da=abs((q['az']-a+540)%360-180);sp=max(5,min(16,q['s']))
            if da<sp+hw+(6 if q['w']==3 else 3) and top>-.3: bad=True;break
        if bad or any(np.hypot(o[0]-x,o[2]-z)<4.5 for o in out): continue
        out.append((x,gy-.1,z,h))
        if len(out)>=PARK[k]: break
    return np.array(out) if out else None
def inject(c,k,A,meta,R):
    p=f'app/data/{k}.bin';raw=gzip.decompress(open(p,'rb').read());n=struct.unpack('<I',raw[:4])[0];h=json.loads(raw[4:4+n]);blob=raw[4+n:]
    if 'base' in h: blob=blob[:h['base']]
    for q in('cp','ca','tr'): h['m'].pop(q,None)
    h['base']=len(blob);e=np.array(h['eye']);dk=e[1]>80;d=np.hypot(A[:,0]-e[0],A[:,2]-e[2]);near=1500 if dk else 900;far=13000 if dk else 3500
    pr=np.clip((near/np.maximum(d,1))**1.55,0,1)*(d<far)*(d>14);rng=np.random.default_rng(1);i=np.nonzero(rng.random(len(d))<pr)[0];cap=15000 if dk else 3500
    if len(i)>cap: i=np.sort(rng.permutation(i)[:cap])
    P=A[i];bst=np.minimum(4,1/np.sqrt(pr[i]));off=len(blob);parts=[blob]
    def add(name,a):
        nonlocal off
        b=a.tobytes();pad=(-off)%4;parts.append(b'\0'*pad);off+=pad;h['m'][name]=[off,int(a.size),a.dtype.str[1:]];parts.append(b);off+=len(b)
    add('cp',np.clip(np.round((P[:,:3]-e)/.4),-32767,32767).astype(np.int16));an=np.arctan2(P[:,4],P[:,3])
    add('ca',np.column_stack([np.round(an/(2*np.pi)*255)%256,np.clip(bst*60,0,255),rng.integers(0,256,len(i)),np.zeros(len(i))]).astype(np.uint8))
    t=trees(c,k,e,meta['marks'],R)
    if t is not None: add('tr',np.round(np.column_stack([t[:,:3]-e,t[:,3]])/.02).clip(-32767,32767).astype(np.int16))
    hd=json.dumps(h,separators=(',',':')).encode();hd+=b' '*((-len(hd))%4);raw=struct.pack('<I',len(hd))+hd+b''.join(parts);gz=gzip.compress(raw,9);open(p,'wb').write(gz);print(k,'cars',len(i),'trees',0 if t is None else len(t),len(gz)//1000,'KB',flush=True)
if __name__=='__main__':
    only=[a for a in sys.argv[1:] if a not in('yokohama','tokyo')]
    for c in [a for a in sys.argv[1:] if a in('yokohama','tokyo')]:
        from bake2 import City;C=City(c);R=(C.g,C.w,C.r,C.idr,(C.X0,C.X1,C.Z0,C.Z1,C.m));del C.T;A=cars(c,R);M=json.load(open(f'app/data/{c}.json'))
        for k in M:
            if only and k not in only: continue
            if os.path.exists(f'app/data/{k}.bin'): inject(c,k,A,M[k],R)
