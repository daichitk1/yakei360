# 街の光：街路灯・看板・駅・車道 → 照度の画像と点の灯り、車と電車の通り道
import sys,json,glob,pickle,io,struct,gzip,numpy as np,cv2,time
from numba import njit
from pyproj import Transformer
from skimage.morphology import skeletonize
from lib import O
from PIL import Image
from exway import green
T0=time.time();c=sys.argv[1];ox,oy=O[c];T=Transformer.from_crs(4326,6677,always_xy=True);log=lambda *a:print(*a,round(time.time()-T0),'s',flush=True)
def loc(lon,lat): a=T.transform(lon,lat);return np.asarray(a[0])-ox,-(np.asarray(a[1])-oy)
z=np.load(f'b_{c}_ras.npz');X0,X1,Z0,Z1,m=z['box'];g=z['g'];w=z['w'].astype(np.uint8);r=z['r'].astype(np.uint8);idr=z['idr'].astype(np.int32);del z;Hh,Ww=g.shape
D=pickle.load(open(f'c1_{c}.pkl','rb'));K,H,A=D['K'],D['H'],D['A'];rng=np.random.default_rng(7);bld=(idr>0).astype(np.uint8)
# ── 高速道路（地理院地図の緑線） ──
ys,xs=np.mgrid[0:Hh,0:Ww].astype(np.float32);PX=X0+(xs+.5)*m;PZ=Z0+(ys+.5)*m
if c=='yokohama':
    im=cv2.imread('gsi/yokohama0.jpg').astype(int);h_,w_=im.shape[:2];a=(np.abs(im-np.array([255,210,189])).sum(2)<60).astype(np.uint8);a[:33]=a[34];raw=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((2,2)));a=cv2.morphologyEx(a,cv2.MORPH_CLOSE,np.ones((9,9)));a=cv2.morphologyEx(a,cv2.MORPH_OPEN,np.ones((2,2)));cx,cz=loc(139.659283,35.448239);mp=156543.03392*np.cos(np.radians(35.448))/2**14*1920/w_
    a[:,:34]=0;W2=cv2.remap(a.astype(np.float32),((PX-float(cx))/mp+w_/2).astype(np.float32),((PZ-float(cz))/mp+h_/2+16.8).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)>.5
    W3=cv2.remap(raw.astype(np.float32),((PX-float(cx))/mp+w_/2).astype(np.float32),((PZ-float(cz))/mp+h_/2+16.8).astype(np.float32),cv2.INTER_LINEAR,borderValue=0)>.6;W2=np.where((np.abs(PZ)>1850)|(np.abs(PX-853)>3650),W2,W3&(PX<900))
    n_,lab_,st_,_=cv2.connectedComponentsWithStats((W2&(bld==0)).astype(np.uint8),8);kk_=st_[:,4]*m*m>16000;kk_[0]=0;w=np.maximum(w,kk_[lab_].astype(np.uint8));w=cv2.morphologyEx(w,cv2.MORPH_CLOSE,np.ones((5,5)));w[bld>0]=0
if c=='tokyo': w[int((7800-Z0)/m):,:int((-7300-X0)/m)]=0;w=cv2.morphologyEx(w,cv2.MORPH_CLOSE,np.ones((5,5)));w[bld>0]=0
ex=np.zeros((Hh,Ww),np.uint8);cs={'tokyo':[(35.729572,139.755952),(35.666476,139.756013),(35.603380,139.756074)],'yokohama':[(35.448239,139.659283)]}[c];mw=np.zeros_like(ex)
for q,(la,lo) in enumerate(cs):
    e=green(f'gsi/{c}{q}.jpg');h_,w_=e.shape;cx,cz=loc(lo,la);mp=156543.03392*np.cos(np.radians(la))/2**14*1920/w_
    u=((PX-float(cx))/mp+w_/2).astype(np.float32);v=((PZ-float(cz))/mp+h_/2+16.8).astype(np.float32)
    ex|=(cv2.remap(e.astype(np.float32),u,v,cv2.INTER_LINEAR,borderValue=0)>.5).astype(np.uint8)
del PX,PZ,xs,ys
log('expressway',ex.mean())
# ── 道路の太さ ──
el=lambda d:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(round(d/m))|1,)*2)
r[(w>0)]=0
if c=='yokohama':   # 道路面の欠けた帯は、建物のすき間の細長い抜けで補う
    from bake2 import City
    C=City(c);r=np.maximum(r,((C.r>0)&(bld==0)&(w==0)).astype(np.uint8));del C
db=cv2.distanceTransform((bld==0).astype(np.uint8),cv2.DIST_L2,5)*m;rd=cv2.erode(db,np.ones((3,3)));near=cv2.GaussianBlur(cv2.resize(bld.astype(np.float32),(Ww//8,Hh//8),interpolation=cv2.INTER_AREA),(0,0),40/m/8);near=cv2.resize(near,(Ww,Hh))
have=cv2.GaussianBlur(cv2.resize(r.astype(np.float32),(Ww//8,Hh//8),interpolation=cv2.INTER_AREA),(0,0),60/m/8);have=cv2.resize(have,(Ww,Hh));gap=(have<.035)&(near>.10)&(w==0)
if c=='yokohama':
    xx_=X0+np.arange(Ww)*m;st_x=(xx_>-305)&(xx_<-145);gap[:,st_x]|=((w==0)&(near>.06))[:,st_x]
rg=(db>1.9)&(db<9)&gap
if c=='yokohama': rg_s=((db>2.6)&(db<12)&gap)[:,st_x];rg[:,st_x]=0
rg=cv2.morphologyEx(rg.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8));sk_=skeletonize(rg>0).astype(np.uint8);n_,lab_,st_,_=cv2.connectedComponentsWithStats(sk_,8);kk_=st_[:,4]*m>45;kk_[0]=0
r=np.maximum(r,cv2.dilate(kk_[lab_].astype(np.uint8),np.ones((3,3),np.uint8))&(bld==0)&(w==0));
if c=='yokohama':
    t_=np.zeros_like(r);t_[:,st_x]=rg_s;sk2=skeletonize(cv2.morphologyEx(t_,cv2.MORPH_OPEN,np.ones((2,2),np.uint8))>0).astype(np.uint8);n2,l2,s2,_=cv2.connectedComponentsWithStats(sk2,8);k2=s2[:,4]*m>70;k2[0]=0;r[:,st_x]=np.maximum(r,cv2.dilate(k2[l2].astype(np.uint8),el(15))&(bld==0)&(w==0))[:,st_x]
log('road',r.mean());del db,rd,near,have,lab_
maj=cv2.dilate(cv2.morphologyEx(r,cv2.MORPH_OPEN,el(11 if c=='tokyo' else 8)),np.ones((3,3),np.uint8))&r
trk=cv2.dilate(cv2.morphologyEx(r,cv2.MORPH_OPEN,el(21)),np.ones((3,3),np.uint8))&r
# ── にぎわい：商業・事務所・宿泊の床面積と駅 ──
wt=np.array([.55,0,.05,1.0,1.1,.12,.0,0])[K]*np.minimum(A*np.maximum(1,H/4),60000);n=len(K);ct=np.bincount(idr.ravel(),minlength=n);dens=(wt/np.maximum(ct,1)).astype(np.float32);dens[0]=0
s4=lambda a:cv2.resize(a,(Ww//4,Hh//4),interpolation=cv2.INTER_AREA)
bz=s4(dens[idr]);bz=cv2.GaussianBlur(bz,(0,0),70/m/4)*.6+cv2.GaussianBlur(bz,(0,0),200/m/4)*.6
stn=json.load(open('stations.json'));sp=np.array([v for v in stn.values()]);sx,sz=loc(sp[:,0],sp[:,1]);si=(sx>X0)&(sx<X1)&(sz>Z0)&(sz<Z1);sx,sz=sx[si],sz[si]
sm=np.zeros_like(bz);np.add.at(sm,(((sz-Z0)/m/4).astype(int).clip(0,sm.shape[0]-1),((sx-X0)/m/4).astype(int).clip(0,sm.shape[1]-1)),1.);sm=cv2.GaussianBlur(sm,(0,0),150/m/4);sm/=max(sm.max(),1e-9)
b0=np.percentile(bz[bz>0],97);busy4=1-np.exp(-(bz/b0)*1.1);busy4=np.clip(busy4*(.72+.5*sm)+.30*sm,0,1);busy=cv2.resize(busy4,(Ww,Hh),interpolation=cv2.INTER_LINEAR);log('busy',b0)
# ── 街路灯：道路の縁に、太さに応じた間隔で ──
@njit(cache=True)
def pick(ci,cj,sp,Hh,Ww,cell):
    gh,gw=Hh//cell+2,Ww//cell+2;head=-np.ones((gh,gw),np.int64);nx=-np.ones(len(ci),np.int64);keep=np.zeros(len(ci),np.uint8)
    for q in range(len(ci)):
        a,b=ci[q]//cell,cj[q]//cell;s=sp[q];R=int(s/cell)+1;ok=True
        for u in range(max(0,a-R),min(gh,a+R+1)):
            for v in range(max(0,b-R),min(gw,b+R+1)):
                k=head[u,v]
                while k>=0:
                    d=(ci[k]-ci[q])**2+(cj[k]-cj[q])**2
                    if d<s*s: ok=False;break
                    k=nx[k]
                if not ok: break
            if not ok: break
        if ok: keep[q]=1;nx[q]=head[a,b];head[a,b]=q
    return keep
dt=cv2.distanceTransform(r,cv2.DIST_L2,3);edge=(r>0)&(dt<2.2);i,j=np.nonzero(edge);pr=np.where(trk[i,j]>0,0,np.where(maj[i,j]>0,1,2));o=np.lexsort((rng.random(len(i)),pr));i,j,pr=i[o],j[o],pr[o]
bs=busy[i,j];space=np.where(pr==0,30,np.where(pr==1,28,np.where(bs>.35,24,33)))/m;kp=pick(i.astype(np.int64),j.astype(np.int64),space.astype(np.float64),Hh,Ww,8)>0;i,j,pr,bs=i[kp],j[kp],pr[kp],bs[kp]
q=rng.random(len(i));col=np.where(pr<2,np.where(q<.30,1,np.where(q<.62,2,3)),np.where(q<.10,0,np.where(q<.22,1,np.where(q<.52,2,3)))).astype(np.uint8) # 0:2000K 1:3000K 2:4000K 3:5000K
# 幹線は区間ごとに色が揃う
sec=np.sin(j*m/530+np.sin(i*m/410)*2)+np.sin(i*m/610+1.3);col=np.where((pr<2)&(sec>.75),0,np.where((pr<2)&(sec>.1),1,col)).astype(np.uint8)
I=np.where(pr==0,2.6,np.where(pr==1,1.7,np.where(bs>.35,1.0,.62)))*(.75+.5*rng.random(len(i)))
L=[np.column_stack([X0+(j+.5)*m,g[i,j]+np.where(pr<2,9,5.),Z0+(i+.5)*m,col,I,np.zeros(len(i))])];log('lamps',len(i),np.bincount(pr))
# ── 高速道路の灯：両側に連続 ──
skx=skeletonize(cv2.morphologyEx(ex,cv2.MORPH_CLOSE,el(25))>0)
def trace(sk,minlen):
    sk=sk.astype(np.uint8);P=np.pad(sk,1);nb=cv2.filter2D(P,-1,np.array([[1,1,1],[1,0,1],[1,1,1]],np.uint8),borderType=cv2.BORDER_CONSTANT)*P;seen=np.zeros_like(P);out=[];Y,X=np.nonzero(P)
    D8=[(0,1),(1,0),(0,-1),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)]
    ends=[(a,b) for a,b in zip(Y,X) if nb[a,b]!=2]
    def walk(a,b,pa):
        path=[pa,(a,b)] if pa else [(a,b)]
        while True:
            seen[a,b]=1
            if nb[a,b]!=2 and len(path)>1: break
            nx=None
            for da,db in D8:
                u,v=a+da,b+db
                if P[u,v] and (len(path)<2 or (u,v)!=path[-2]) and (not seen[u,v] or (nb[u,v]>2 and (u,v) not in path[-3:])): nx=(u,v);break
            if nx is None: break
            a,b=nx;path.append(nx)
        return path
    for a,b in ends:
        for da,db in D8:
            u,v=a+da,b+db
            if P[u,v] and not seen[u,v]:
                p=walk(u,v,(a,b))
                if len(p)*m>minlen: out.append(np.array(p)-1)
    for a,b in zip(Y,X):
        if not seen[a,b]:
            p=walk(a,b,None)
            if len(p)*m>minlen: out.append(np.array(p)-1)
    return out
def smooth(p,step,k):
    q=np.column_stack([X0+(p[:,1]+.5)*m,Z0+(p[:,0]+.5)*m]).astype(np.float64);kk=min(k|1,len(q)//2*2-1)
    if kk>2:
        pad=kk//2;q2=np.vstack([np.repeat(q[:1],pad,0),q,np.repeat(q[-1:],pad,0)]);q=np.column_stack([np.convolve(q2[:,d],np.ones(kk)/kk,'valid') for d in(0,1)])
    s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];n_=max(2,int(s[-1]/step)+1);t=np.linspace(0,s[-1],n_);return np.column_stack([np.interp(t,s,q[:,0]),np.interp(t,s,q[:,1])]),s[-1]
smp=lambda a,x,zz:a[((zz-Z0)/m).astype(int).clip(0,Hh-1),((x-X0)/m).astype(int).clip(0,Ww-1)]
def link(sk,D):
    pp=trace(sk,60);E_=[(q[0],k) for k,q in enumerate(pp)]+[(q[-1],k) for k,q in enumerate(pp)];nb=cv2.filter2D(sk.astype(np.uint8),-1,np.ones((3,3),np.uint8));M_=sk.astype(np.uint8)*0
    for q in pp:
        cv2.polylines(M_,[np.array(q)[:,::-1].reshape(-1,1,2).astype(np.int32)],False,1)
    for (a,k) in E_:
        if nb[tuple(a)]>2: continue
        d=[(np.hypot(*(a-b)),tuple(b)) for b,l in E_ if l!=k];d=min(d) if d else (1e9,)
        if d[0]*m<D: cv2.line(M_,(int(a[1]),int(a[0])),(int(d[1][1]),int(d[1][0])),1,1)
    return skeletonize(cv2.dilate(M_,np.ones((3,3),np.uint8))>0)
skx=link(skx,330)
paths=[];lampskip=None
for p in trace(skx,120):
    q,ln=smooth(p,20,int(60/m))
    if ln<110: continue
    y=np.maximum(smp(g,q[:,0],q[:,1]),1.5)+13;y=np.convolve(np.r_[[y[0]]*4,y,[y[-1]]*4],np.ones(9)/9,'valid') if len(y)>8 else y
    BR={'tokyo':[(685.5,3338.4,430),(6446.3,6114.2,480)],'yokohama':[(3028.6,-278.8,480)]}[c];db_=np.min([np.hypot(q[:,0]-a,q[:,1]-b)-r_ for a,b,r_ in BR],0);y=y+37*np.clip(1-db_/950,0,1)**1.4;cut=db_<0
    for bx,bz,ux,uz,A_,Y_ in {'tokyo':[(685.5,3338.4,.951,.309,399,54.5)],'yokohama':[(3028.6,-278.8,.535,-.845,470,56.5)]}[c]:   # 橋の上は橋げたに沿わせ、車がそのまま渡れるようにする
        sq=(q[:,0]-bx)*ux+(q[:,1]-bz)*uz;lt=(q[:,0]-bx)*-uz+(q[:,1]-bz)*ux;wq=np.clip(1-(np.abs(sq)-A_)/300,0,1);wq=wq*wq*(3-2*wq);wq[np.abs(lt)>170]=0
        if (wq>.99).sum()<8: continue
        q=q+np.column_stack([uz*lt,-ux*lt])*wq[:,None];y=y*(1-wq)+Y_*wq;on_=wq>.99;br_=(np.abs(sq)<A_-15)&on_;print('bridge',c,int(on_.sum()),flush=True)
        cut=cut&~(wq>.2);lampskip=br_
    if cut.any():   # つり橋・斜張橋の区間は橋のモデルに任せる
        ed_=np.flatnonzero(np.diff(np.r_[1,cut.astype(int),1]));seg=[(a,b) for a,b in zip(ed_[::2],ed_[1::2]) if b-a>4]
    else: seg=[(0,len(q))]
    for a,b in seg: paths.append((3,9.,np.column_stack([q[a:b,0],y[a:b],q[a:b,1]])))
    if not seg: continue
    if 'lampskip' in globals() and lampskip is not None and len(lampskip)==len(cut): cut=cut|lampskip
    lampskip=None
    t=np.gradient(q,axis=0);t/=np.hypot(*t.T)[:,None]+1e-9
    for s_ in(-1,1):
        o_=np.arange(0 if s_>0 else 1,len(q),2);o_=o_[~cut[o_]];e=q[o_]+np.column_stack([-t[o_,1],t[o_,0]])*s_*9.5
        L.append(np.column_stack([e[:,0],y[o_]+9,e[:,1],np.where(rng.random(len(o_))<.85,0,1),np.full(len(o_),2.6),np.full(len(o_),1)]))
nx_=len(paths);log('expressway paths',nx_,sum(len(p[2])*20 for p in paths)/1000,'km')
# ── 車の通り道 ──
sk=skeletonize(cv2.morphologyEx(cv2.morphologyEx(maj,cv2.MORPH_CLOSE,el(9)),cv2.MORPH_OPEN,el(9))>0);dm=cv2.distanceTransform(maj,cv2.DIST_L2,3)*m
YK=c=='yokohama'
for p in trace(sk,34 if YK else 70):
    q,ln=smooth(p,14,int(24/m));wd=float(np.median(smp(dm,q[:,0],q[:,1])))
    if ln<(32 if YK else 65) or wd<(2.2 if YK else 2.6): continue
    y=smp(g,q[:,0],q[:,1])+.4;paths.append((2 if wd>9 else 1,min(wd,18.),np.column_stack([q[:,0],y,q[:,1]])))
# ── 細い通り：上で拾えなかった道を、残った道路面から追う ──
cov=np.zeros_like(r)
for k_,w_,q_ in paths[nx_:]:
    cv2.polylines(cov,[np.column_stack([(q_[:,0]-X0)/m,(q_[:,2]-Z0)/m]).round().astype(np.int32)],False,1,int(round(max(9,w_*2)/m)))
rest=((r>0)&(cov==0)&(ex==0)).astype(np.uint8)
if c=='tokyo': by_=cv2.resize(busy4.astype(np.float32),(Ww,Hh)) if 'busy4' in globals() else None
if c=='tokyo' and by_ is not None: rest&=(by_>.30).astype(np.uint8)
rest=cv2.morphologyEx(cv2.morphologyEx(rest,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)),cv2.MORPH_OPEN,np.ones((2,2),np.uint8));dr=cv2.distanceTransform(r,cv2.DIST_L2,3)*m;n0_=len(paths)
for p in trace(skeletonize(rest>0),int(34 if c=='yokohama' else 48)):
    q,ln=smooth(p,20,int(20/m));wd=float(np.median(smp(dr,q[:,0],q[:,1])))
    if ln<30 or wd<1.2: continue
    st_=np.hypot(*(q[-1]-q[0]))
    if st_<ln*.6: continue
    paths.append((1,float(np.clip(wd,2.6,5.2)),np.column_stack([q[:,0],smp(g,q[:,0],q[:,1])+.4,q[:,1]])))
log('narrow',len(paths)-n0_)
# 端を交差点の中まで伸ばす
for i_ in range(nx_,len(paths)):
    k_,w_,q_=paths[i_]
    for e_ in(0,-1):
        a_,b_=q_[e_],q_[1 if e_==0 else -2];d_=a_-b_;d_[1]=0;L_=np.hypot(d_[0],d_[2])+1e-6;d_=d_/L_;n_=0
        while n_<24 and smp(r,np.array([a_[0]+d_[0]*(n_+2)]),np.array([a_[2]+d_[2]*(n_+2)]))[0]>0: n_+=2
        if n_>1: a2=a_+d_*n_;q_=np.vstack([a2,q_]) if e_==0 else np.vstack([q_,a2])
    paths[i_]=(k_,w_,q_)
log('road paths',len(paths)-nx_,sum(np.hypot(*np.diff(p[2][:,[0,2]],axis=0).T).sum() for p in paths[nx_:])/1000,'km')
# ── 電車 ──
LN={l['code']:l for l in json.load(open('st/db/out/main/line.json'))};bad=('メトロ','丸ノ内','銀座線','日比谷線','東西線','千代田線','有楽町','半蔵門','南北線','副都心','都営','大江戸','三田線','田園都市','りんかい','みなとみらい','横浜市営','ブルーライン','グリーンライン','湘南新宿','上野東京','成田エクス','新幹線')
rl=0
for f in glob.glob('st/db/out/main/polyline/*.json'):
    code=int(f.split('/')[-1][:-5]);l=LN.get(code)
    if not l or l.get('closed') or any(b in l['name'] for b in bad): continue
    for ft in json.load(open(f))['features']:
        if ft['geometry']['type']!='LineString': continue
        a=np.array(ft['geometry']['coordinates'],float);
        if len(a)<2 or a[:,0].max()<139.4 or a[:,0].min()>140.1 or a[:,1].max()<35.2 or a[:,1].min()>36: continue
        x,zz=loc(a[:,0],a[:,1]);ins=(x>X0+50)&(x<X1-50)&(zz>Z0+50)&(zz<Z1-50);k0=None
        for t in range(len(x)+1):
            if t<len(x) and ins[t]:
                if k0 is None:k0=t
            elif k0 is not None:
                q=np.column_stack([x[k0:t],zz[k0:t]]);k0=None
                if len(q)<2: continue
                s=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]
                if s[-1]<600: continue
                u=np.linspace(0,s[-1],int(s[-1]/20)+1);q=np.column_stack([np.interp(u,s,q[:,0]),np.interp(u,s,q[:,1])]);y=smp(g,q[:,0],q[:,1])+5.5;y=np.convolve(np.r_[[y[0]]*7,y,[y[-1]]*7],np.ones(15)/15,'valid') if len(y)>14 else y
                wet=smp(w,q[:,0],q[:,1])>0;ed_=np.flatnonzero(np.diff(np.r_[0,wet.astype(int),0]));cut=np.zeros(len(q),bool)
                for a_,b_ in zip(ed_[::2],ed_[1::2]):
                    if (b_-a_)*20>380: cut[a_:b_]=True   # 海の下を通る区間は地上に出さない
                ed_=np.flatnonzero(np.diff(np.r_[0,(~cut).astype(int),0]))
                for a_,b_ in zip(ed_[::2],ed_[1::2]):
                    if b_-a_>25: paths.append((4,2.,np.column_stack([q[a_:b_,0],y[a_:b_],q[a_:b_,1]])));rl+=(b_-a_)*20

log('rail km',rl/1000)
# ── 駅・看板・玄関灯・駐車場 ──
free=(bld==0)&(w==0)
ii,jj=np.nonzero(free&(r==0)&(cv2.dilate(bld,np.ones((3,3),np.uint8))>0));bb=busy[ii,jj];pk=rng.random(len(ii));nr=cv2.dilate(r,np.ones((5,5),np.uint8))[ii,jj]>0
sg=(pk<np.where(nr,.10,.02)*bb**1.6*(m*m/9));i1,j1=ii[sg],jj[sg];qq=rng.random(len(i1));sc=np.where(qq<.46,4,np.where(qq<.62,5,np.where(qq<.72,6,np.where(qq<.80,7,np.where(qq<.9,2,1)))))  # 4白 5赤 6青緑 7黄
L.append(np.column_stack([X0+(j1+.5)*m,g[i1,j1]+3+9*rng.random(len(i1))**2,Z0+(i1+.5)*m,sc,.5+1.4*rng.random(len(i1))**2,np.full(len(i1),2)]))
pc=(~sg)&(pk<.0042*(m*m/9)*(1-bb));i2,j2=ii[pc],jj[pc];L.append(np.column_stack([X0+(j2+.5)*m,g[i2,j2]+2.4,Z0+(i2+.5)*m,np.where(rng.random(len(i2))<.6,1,2),.16+.25*rng.random(len(i2)),np.full(len(i2),3)]))
big=(cv2.distanceTransform((free&(r==0)).astype(np.uint8),cv2.DIST_L2,3)*m)
ind=np.zeros(n,np.float32);ind[K==6]=1;idn=cv2.GaussianBlur(s4(ind[idr]),(0,0),120/m/4);idn=cv2.resize(idn,(Ww,Hh));yy,xx=np.nonzero((big>9)&(idn>.05));big=big>16;del idn;t=rng.random(len(yy))<(m*m/9000);yy,xx=yy[t],xx[t]
L.append(np.column_stack([X0+(xx+.5)*m,g[yy,xx]+18,Z0+(yy+.5)*m,np.where(rng.random(len(yy))<.5,0,2),1.3+1.6*rng.random(len(yy))**2,np.full(len(yy),4)]))
P=np.concatenate(L);log('points',[len(l) for l in L[:1]],len(P),np.bincount(P[:,5].astype(int)))
for _n in('ii','jj','bb','pk','sg','pc'): globals().pop(_n,None)
# ── 照度：灯りをぼかして路面へ ──
RGB=np.array([[1.,.52,.16],[1.,.72,.42],[1.,.88,.70],[.93,.96,1.],[1.,.95,.86],[1.,.16,.10],[.35,.85,1.],[1.,.80,.30]],np.float32)
E=np.zeros((Hh,Ww,3),np.float32);pi=((P[:,2]-Z0)/m).astype(int).clip(0,Hh-1);pj=((P[:,0]-X0)/m).astype(int).clip(0,Ww-1);cc=RGB[P[:,3].astype(int)]*P[:,4:5].astype(np.float32)
hK=lambda h,R:(lambda y,x:((h**3/(h*h+(x*x+y*y)*m*m)**1.5))*np.clip(2.2*(1-np.hypot(x,y)/R),0,1))(*np.mgrid[-R:R+1,-R:R+1].astype(np.float32))
import gc;del dt,edge,dm,sk,skx,free,idr,nr;gc.collect()
def blur(a,hs,R):
    out=np.empty_like(a);k=hK(hs,R)
    for y0 in range(0,Hh,900):
        u=max(0,y0-R);v=min(Hh,y0+900+R);out[y0:min(Hh,y0+900)]=cv2.filter2D(a[u:v],-1,k)[y0-u:y0-u+min(900,Hh-y0)]
    return out
for ch in range(3):
    for hs,sel in((8.,(P[:,5]!=4)&(P[:,5]!=1)),(17.,(P[:,5]==4))):
        a=np.zeros((Hh,Ww),np.float32);np.add.at(a,(pi[sel],pj[sel]),cc[sel,ch]);E[...,ch]+=blur(a,hs,int((36 if hs<10 else 84)/m));del a
log('irradiance',np.percentile(E[r>0].mean(1),[50,90,99]))
sh=busy**1.7
for ch in range(3):
    nz=cv2.resize(rng.random((Hh//int(26/m)+2,Ww//int(26/m)+2)).astype(np.float32),(Ww,Hh),interpolation=cv2.INTER_CUBIC).clip(0,1)
    if ch==0: sh=sh*(.35+1.1*nz)*np.where(r>0,np.float32(1.),np.float32(.7))
    E[...,ch]+=sh*(1.,.80,.54)[ch]*1.15*(1+.35*(nz-.5)*(1.,.6,1.4)[ch])
del nz,sh
tb=cv2.GaussianBlur(trk.astype(np.float32),(0,0),3/m)*.18+cv2.GaussianBlur(maj.astype(np.float32),(0,0),2/m)*.10
for ch in range(3): E[...,ch]+=tb*(1.,.78,.55)[ch]
del tb;gc.collect()
hx=np.hypot
for a,b in zip(sx,sz):   # 駅前とホーム
    ci,cj=int((b-Z0)/m),int((a-X0)/m);R=int(110/m);u0,u1,v0,v1=max(0,ci-R),min(Hh,ci+R),max(0,cj-R),min(Ww,cj+R)
    if u1>u0 and v1>v0:
        yy,xx=np.mgrid[u0:u1,v0:v1];E[u0:u1,v0:v1]+=np.exp(-((yy-ci)**2+(xx-cj)**2)*m*m/(2*42**2)).astype(np.float32)[...,None]*np.array([1.,.93,.80],np.float32)*.8
E[w>0]=0
bh=np.zeros(n,np.float32);bh[:]=H
dark=big&(busy<.4);dark=cv2.GaussianBlur(dark.astype(np.float32),(0,0),6/m);
for ch in range(3): E[...,ch]*=(1-.8*dark)
np.savez(f'c2_{c}.npz',w=w,P=P.astype(np.float32),busy4=busy4.astype(np.float32),r=r,maj=maj,trk=trk,ex=ex,dark=(dark*255).astype(np.uint8));np.save(f'c2_{c}_E.npy',E.astype(np.float16));pickle.dump(paths,open(f'c2_{c}_paths.pkl','wb'))
np.multiply(E,-.8,out=E);np.exp(E,out=E);v=np.empty((Hh,Ww,3),np.uint8)
for ch in range(3): v[...,2-ch]=np.clip((1-E[...,ch])**.7*255,0,255);v[bld>0]=v[bld>0]//4;v[w>0]=(40,20,8);cv2.imwrite(f'c2_{c}.jpg',cv2.resize(v,None,fx=1600/Ww,fy=1600/Ww,interpolation=cv2.INTER_AREA));cc_=int(Ww*.45),int(Hh*.45);cv2.imwrite(f'c2_{c}_z.jpg',v[cc_[1]:cc_[1]+900,cc_[0]:cc_[0]+1200]);log('done')
