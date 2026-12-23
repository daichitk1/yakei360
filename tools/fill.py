# 街のデータ(sky-*)に入っていない高い建物を、スポットごとの建物データから起こして補う
#   使い方: python3 tools/fill.py [yokohama tokyo]  → app/data/sky-<街>-t.bin
# 最後に、航空写真の範囲の外にある展望台のまわりの緑地に木を足す(grove)。
# スポットのデータは「その場所から見える面」しか持たないので、全スポットの面を合わせて輪郭を閉じ、多角形の柱（段つき）に直す。
# 形のあるビル(mp)の壁が一部だけ抜けているところは、スポットのデータの面で戻し(walls)、どこからも見えない残りは平らな壁でふさぐ(close)。
import sys,os,gzip,struct,json,glob,numpy as np,cv2
from multiprocessing import Pool
from scipy import ndimage as ni
A='app/data/';T={'i2':np.int16,'u1':np.uint8,'u2':np.uint16,'u4':np.uint32}
# 自前の模型がある場所（ここには足さない）：[東, 南, 半径]
OWN={'yokohama':[(222.7,-42.2,120),(938.1,876.7,45),(-321.3,-398.2,30)],'tokyo':[(-947.5,871.8,62),(4954,-4832.3,62),(910.5,-1651,150)]}
HOTEL=[(-487,-571),(-310,123)] # ホテルとわかっている棟
KIND=lambda t,x,z:4 if any(np.hypot(x-p,z-q)<30 for p,q in HOTEL) else {1:2,2:2,3:6}.get(int(t),0)
fr=lambda x:x-np.floor(x)
def h1(x,y): p,q=fr(np.float32(x)*np.float32(.1031)),fr(np.float32(y)*np.float32(.1030));d=p*(q+np.float32(33.33))+q*(p+np.float32(33.33));return fr((p+q+2*d)*(p+d)) # air.js の乱数と同じ
SEED=[i for i in range(249) if .30<h1(i+1,23)<.62 and h1(i+1,4)>.45];SEED2=[i for i in range(249) if h1(i+1,23)>.17]
# 片側の面しかなく自動では閉じきれない棟は、残っている壁の座標から手で輪郭を引く：[用途, 地面, [(上, 輪郭), …下から順に]]
HAND={'yokohama':[[0,3,[(111,[(-899,-1018),(-893,-1024),(-882,-1025),(-870,-1023),(-864,-1018),(-861,-1007),(-856,-1007),(-854.8,-990),(-855.5,-971),(-860,-960),(-863,-952),(-870,-945),(-882,-944.6),(-893,-946),(-900,-953),(-903,-975),(-903,-1000)])]]],
 'tokyo':[[0,25,[(235,[(-2247.8,-10.6),(-2218.2,13.6),(-2196.2,33.6),(-2200.2,38.2),(-2195.4,43.4),(-2230.6,84.4),(-2236.4,82),(-2254.6,65.2),(-2252.6,62.6),(-2281,38.6),(-2278.2,35.2),(-2281.4,30),(-2273.8,18.4)]),(265,[(-2243,-7.7),(-2216,17.5),(-2197,42),(-2233,81),(-2252,63),(-2281,31)])]], # 東京ミッドタウン
  [0,30,[(257,[(-3461.2,-6986.4),(-3435.6,-7023.8),(-3375.4,-6982.8),(-3400.6,-6945.8)]),(268,[(-3448,-6996.7),(-3395.5,-6961.5),(-3388,-6972.5),(-3440,-7008)])]]]} # サンシャイン60
def rd(k):
    raw=open(A+k+'.bin','rb').read();raw=gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw;n=struct.unpack('<I',raw[:4])[0];h=json.loads(raw[4:4+n]);b=4+n
    def g(x):
        m=h['m'].get(x);return None if m is None else np.frombuffer(raw,T[m[2]],m[1],b+m[0]) if len(m)==3 else raw[b+m[0]:b+m[0]+m[1]]
    return h,g
def sky(city):
    """街のデータの建物の高さ(標高m)を2m目で描く"""
    h,g=rd(f'sky-{city}-a');X0,Z0,W,H=h['box'];S=2.;I=np.zeros((int(H/S),int(W/S)),np.float32);F=[]
    for K in ('a','b','o'):
        if not os.path.exists(f'{A}sky-{city}-{K}.bin'): continue
        q=rd(f'sky-{city}-{K}')[1];c=q('bc').reshape(-1,4).astype(float);d=q('bd').reshape(-1,4).astype(float);top=c[:,1]/10+c[:,3]/10;k=c[:,3]>150;c,d,top=c[k],d[k],top[k];a=d[:,2]/127.5*np.pi;co,si=np.cos(a),np.sin(a)
        P=np.stack([np.stack([c[:,0]/3+u*d[:,0]*.5*co-v*d[:,1]*.5*si,c[:,2]/3+u*d[:,0]*.5*si+v*d[:,1]*.5*co],1) for u,v in((-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5))],1);F+=list(zip(top,P))
        if q('pv') is not None:
            pv=q('pv').reshape(-1,2)/3;pb=q('pb').reshape(-1,3)/10;v=0
            for i,n in enumerate(q('pn').astype(int)): F.append((pb[i,0]+pb[i,1],pv[v:v+n]));v+=n
        if q('mp') is not None:
            m=q("mp").reshape(-1,4)[:,:3]/[3,10,3];t=m[q('mi').reshape(-1,3).astype(int)];N=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);up=np.abs(N[:,1])>.5*np.linalg.norm(N,axis=1);F+=[(p[:,1].mean() if u else p[:,1].max(),p[:,[0,2]]) for p,u in zip(t,up)]
    for y,p in sorted(F,key=lambda f:f[0]): cv2.fillPoly(I,[np.round((p-[X0,Z0])/S-.5).astype(np.int32)],float(y))
    n=h['gd'];G=g('gh').reshape(int(n[2])+1,int(n[1])+1).astype(np.float32)/10;pt=g('pt').reshape(-1,4);c=g('bc').reshape(-1,4)
    lit=np.concatenate([np.stack([c[:,0]/3,c[:,2]/3,g('bs')],1)[c[:,3]>300]]);return h['box'],S,I,G,float(n[0]),lit
def spots(city):
    """全スポットの三角形を街の座標にして、建物(乱数・用途・高さの組)ごとに集める"""
    t,a=[],[]
    for k in json.load(open(f'{A}{city}.json')):
        h,g=rd(k)
        for n in 'nf':
            if g(n+'p') is None: continue
            p=g(n+'p').reshape(-1,4)[:,:3]*h['q'][n]+np.array(h['eye']);f=g(n+'i').reshape(-1,3).astype(np.int64);t.append(p[f].astype(np.float32));a.append(np.c_[g(n+'a').reshape(-1,4)[f[:,0]][:,:3],np.full(len(f),0 if n=='n' else 1)])
    return np.concatenate(t),np.concatenate(a)
def ears(P):
    """耳切りで多角形を三角形に分ける"""
    n=len(P);I=list(range(n));cr=lambda a,b,c:(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);s=np.sign(sum(P[i][0]*P[(i+1)%n][1]-P[(i+1)%n][0]*P[i][1] for i in range(n))) or 1;R=[]
    while len(I)>3:
        best=None
        for k in range(len(I)):
            a,b,c=I[k-1],I[k],I[(k+1)%len(I)];w=cr(P[a],P[b],P[c])*s
            if w<=1e-9: continue
            if any(cr(P[a],P[b],P[j])*s>=0 and cr(P[b],P[c],P[j])*s>=0 and cr(P[c],P[a],P[j])*s>=0 for j in I if j not in(a,b,c)): continue
            l=(P[a][0]-P[c][0])**2+(P[a][1]-P[c][1])**2
            if best is None or l<best[0]: best=(l,k,a,b,c)
        if best is None: k=0;best=(0,0,I[-1],I[0],I[1])
        R.append(best[2:]);I.pop(best[1])
    R.append(tuple(I));return R
def shape(tris):
    """つながった壁と屋根のまとまり → 段の木 [(底, 上, 頂上, 輪郭)]。底が None なら地面から"""
    S=.5;lo=tris[:,:,[0,2]].min((0,1))-8;hi=tris[:,:,[0,2]].max((0,1))+8;w,h=np.ceil((hi-lo)/S).astype(int)
    if max(w,h)>3600: print('大きすぎるまとまり',w,h,flush=True);return None
    N=np.cross(tris[:,1]-tris[:,0],tris[:,2]-tris[:,0]);l=np.linalg.norm(N,axis=1)+1e-6;wall=np.abs(N[:,1])/l<.5;top=tris[:,:,1].max(1);H=np.zeros((h,w),np.float32);HW=np.zeros((h,w),np.float32)
    for i in np.argsort(top): # HW=壁だけ、H=壁と屋根
        p=np.round((tris[i][:,[0,2]]-lo)/S).astype(np.int32)
        if wall[i]:
            o=p[np.argsort(p[:,0 if np.ptp(p[:,0])>np.ptp(p[:,1]) else 1])]
            for M in (H,HW): cv2.line(M,tuple(int(v) for v in o[0]),tuple(int(v) for v in o[2]),float(top[i]),1)
        else: cv2.fillPoly(H,[p],float(tris[i][:,1].mean()))
    ys=np.sort(top[wall] if wall.any() else top)[::-1];L=[ys[0]]
    for y in ys:
        if y<L[-1]-3: L.append(y)
    el=lambda r:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(int(2*r/S)+1,)*2);O=np.zeros_like(H);B=40;pad=lambda m:cv2.copyMakeBorder(m,B,B,B,B,cv2.BORDER_CONSTANT);dil=lambda m,r:cv2.dilate(m,el(r));T_=tris[wall];tw=top[wall]
    for q in L[:26]:
        sol=(O>=q-1).astype(np.uint8);rest=((H>=q-1)&(dil(sol,1.5)==0)).astype(np.uint8);near=dil((HW>=q-1).astype(np.uint8),1.)>0
        for r in (.8,2,4,0,4,8,14): # すき間を少しずつ大きく許して輪を閉じる。壁がどれだけ輪郭に乗るかで、よしあしを見る
            if rest.sum()*S<8: break
            if r==0: # 切れ切れの輪や片側の壁：囲む凸の形か長方形がよく合えば、それで閉じる
                n,lb,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(pad(rest),cv2.MORPH_CLOSE,el(8)),connectivity=8);R0=pad(rest)
                for k in range(1,n):
                    x,y,a,b=[int(v) for v in st[k][:4]];P=np.argwhere((lb[y:y+b,x:x+a]==k)&(R0[y:y+b,x:x+a]>0))[:,::-1].astype(np.int32)+[x-B,y-B]
                    if len(P)<12: continue
                    U=cv2.convexHull(P.astype(np.int32));rc=cv2.minAreaRect(P.astype(np.int32));e0,e1=rc[1][0]*S,rc[1][1]*S;sup=lambda U:(lambda f:near[f>0].mean() if f.any() else 0)(cv2.polylines(np.zeros((h,w),np.uint8),[U],True,1,1))
                    if min(e0,e1)<7 or e0*e1<110: continue
                    if cv2.contourArea(U)*S*S<.72*e0*e1 and sup(U)<.85: U=np.round(cv2.boxPoints(rc)).astype(np.int32)
                    if sup(U)<.40: continue
                    f=np.zeros((h,w),np.uint8);cv2.fillPoly(f,[U],1);O=np.where((f>0)&(O<q),q,O);rest[cv2.dilate(f,np.ones((5,5),np.uint8))>0]=0
                sol=(O>=q-1).astype(np.uint8);continue
            C=cv2.morphologyEx(pad(rest|sol),cv2.MORPH_CLOSE,el(r));F=ni.binary_fill_holes(C)[B:-B,B:-B]&(sol==0);F=cv2.morphologyEx(F.astype(np.uint8),cv2.MORPH_OPEN,el(1.25));n,lb,st,_=cv2.connectedComponentsWithStats(F,connectivity=4);ds=dil(sol,1.5)
            for k in range(1,n):
                if st[k][4]*S*S<40: continue
                x,y,a,b=[int(v) for v in st[k][:4]];x0,y0,x1,y1=max(0,x-2),max(0,y-2),min(w,x+a+2),min(h,y+b+2);m=(lb[y0:y1,x0:x1]==k).astype(np.uint8);ed=(m>0)&(cv2.erode(m,np.ones((3,3),np.uint8))==0)&(ds[y0:y1,x0:x1]==0);u=ed.sum()
                if u and near[y0:y1,x0:x1][ed].mean()>=(.8 if r<5 else .5): V=O[y0:y1,x0:x1];V[(m>0)&(V<q)]=q;rest[y0:y1,x0:x1][cv2.dilate(m,np.ones((5,5),np.uint8))>0]=0
            sol=(O>=q-1).astype(np.uint8)
    out=[]
    def snap(p,q): # 角を、元の壁の端へ寄せる
        P=T_[tw>=q-1][:,:,[0,2]].reshape(-1,2)
        if len(P):
            for i in range(len(p)):
                d=np.abs(P-p[i]).max(1);k=d.argmin()
                if d[k]<2.2: p[i]=P[k]
        return p[np.hypot(*(p-np.roll(p,1,0)).T)>.5]
    def emit(M,base,dep):
        n,lb,st,_=cv2.connectedComponentsWithStats(M.astype(np.uint8),connectivity=4)
        for k in range(1,n):
            if st[k][4]*S*S<45: continue
            m=lb==k;m=cv2.morphologyEx(pad(m.astype(np.uint8)),cv2.MORPH_CLOSE,el(1.75))[B:-B,B:-B]>0;v=np.sort(O[m&(O>0)]);A_=v.size;q=v[min(A_-1,int(max(.04*A_,30/S/S)))] # ごく小さな段は次の段へ
            tp=float(v[int(.995*(A_-1))]);C,_=cv2.findContours(m.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE);c=max(C,key=cv2.contourArea);e=1.7;p=cv2.approxPolyDP(c,e,True)[:,0]
            while len(p)>70: e+=.8;p=cv2.approxPolyDP(c,e,True)[:,0]
            p=snap((p+.25)*S+lo,q) if len(p)>2 else p
            if len(p)<3: continue
            out.append((base,float(q),tp,p))
            if tp>q+2.5 and dep<7: emit(cv2.morphologyEx((m&(O>q+2.5)).astype(np.uint8),cv2.MORPH_OPEN,el(1.25))>0,float(q),dep+1)
    emit(O>0,None,0);return out
def main(city):
    (X0,Z0,W,D),S,I,G,gs,lit=sky(city);t,a=spots(city);top=t[:,:,1].max(1);k=top>18;t,a,top=t[k],a[k],top[k];c=t.mean(1)
    gat=lambda x,z:G[np.clip(np.round((np.asarray(z)-Z0)/gs).astype(int),0,G.shape[0]-1),np.clip(np.round((np.asarray(x)-X0)/gs).astype(int),0,G.shape[1]-1)]
    at=lambda M,x,z:M[np.clip(((z-Z0)/S).astype(int),0,I.shape[0]-1),np.clip(((x-X0)/S).astype(int),0,I.shape[1]-1)]
    I2=cv2.dilate(I,np.ones((5,5),np.uint8));gr=gat(c[:,0],c[:,2]);hs=np.median(np.stack([at(I2,t[:,j,0],t[:,j,2]) for j in range(3)]),0);k=(top-gr>20)&(hs<top-np.maximum(8,.12*(top-gr)))&(c[:,0]>X0+30)&(c[:,0]<X0+W-30)&(c[:,2]>Z0+30)&(c[:,2]<Z0+D-30)
    for x,z,R in OWN[city]: k&=np.hypot(c[:,0]-x,c[:,2]-z)>R
    t,a,top,c,gr=t[k],a[k],top[k],c[k],gr[k];M=np.zeros(I.shape,np.uint8) # 足りない面どうしを、場所のつながりでまとめる
    for p in t: q=np.round((p[:,[0,2]]-[X0,Z0])/S-.5).astype(np.int32);cv2.polylines(M,[q],True,1,1)
    n,lb=cv2.connectedComponents(cv2.dilate(M,np.ones((9,9),np.uint8)),connectivity=8);q=at(lb,t[:,0,0],t[:,0,2]);o=np.argsort(q,kind='stable');q=q[o];s=np.flatnonzero(np.r_[True,q[1:]!=q[:-1]]);e=np.r_[s[1:],len(q)];J=[o[u:v] for u,v in zip(s,e) if v-u>=4 and (top[o[u:v]]-gr[o[u:v]]).max()>24]
    print(city,'足りない面',len(t),'まとまり',len(J),flush=True)
    with Pool(4) as p: R=p.map(shape,[t[g] for g in J],chunksize=4)
    pv,pn,pb,pt,pr,pk=[],[],[],[],[],[];lst=[]
    hand=[(ty,gb,lv) for ty,gb,lv in HAND[city]];HB=[np.array(p,np.float32) for _,_,lv in hand for _,p in lv]
    def put(P,b,q,HH,kind,li,sd): tr=ears([tuple(v) for v in P.astype(float)]);pv.extend(P.ravel().tolist());pn.append(len(P));pb.extend([round(b*10),round((q-b)*10),round(HH*10)]);pt.extend([kind,li,sd,0]);pk.append(len(tr));pr.extend(int(v) for w in tr for v in w)
    glow=lambda x,z:int(np.clip(np.mean(lit[np.argsort(np.hypot(lit[:,0]-x,lit[:,1]-z))[:8],2]),20,220))
    for ty,gb,lv in hand:
        b=gb
        for q,p in lv: p=np.array(p);put(np.round(p*3).astype(int),b,q,lv[-1][0]-gb,ty,glow(*p.mean(0)),SEED[int(abs(p[0,0]))%len(SEED)]);b=q
    for g,r in sorted(zip(J,R),key=lambda q:-len(q[0])):
        for b,q,tp,poly in r or []:
            cx,cz=poly.mean(0)
            if any(cv2.pointPolygonTest(H_,(float(cx),float(cz)),True)>-8 for H_ in HB): continue
            m=np.round((poly-[X0,Z0])/S-.5).astype(np.int32);x0,z0=np.maximum(m.min(0)-1,0);x1,z1=m.max(0)+2;sub=I[z0:z1,x0:x1];M=np.zeros(sub.shape,np.uint8)
            if not M.size: continue
            cv2.fillPoly(M,[m-[x0,z0]],1);h=sub[M>0];ar=cv2.contourArea(poly.astype(np.float32));wd=min(cv2.minAreaRect(poly.astype(np.float32))[1]);base=float(gat(poly[:,0],poly[:,1]).min())
            if not len(h) or b is None and (tp-base<24 or ar<110 or wd<6): continue
            if np.mean(h>q-max(5,.10*(q-base)))>.6: continue # もうある
            if b is None: v=float(np.percentile(h,15));b=v-.5 if v-base>12 and v<q-6 else base
            if q<b+2.5: continue
            P=np.round(poly*3).astype(int);P=P[np.any(P!=np.roll(P,1,0),1)]
            if len(P)<3: continue
            i=g[np.argmin(np.abs(c[g][:,0]-cx)+np.abs(c[g][:,2]-cz)+np.abs(top[g]-q)*.5)];li=glow(cx,cz);u=c[g].mean(0);sd=int(abs(np.sin(round(u[0]/30)*12.9+round(u[2]/30)*78.2)*43758.5)%1*250)
            put(P,b,q,tp-base,KIND(a[i,1],cx,cz),li,SEED[sd%len(SEED)] if tp-base>55 else SEED2[sd%len(SEED2)]);lst.append((round(tp-base),round(cx),round(cz),round(b),round(q)));sub[M>0]=np.maximum(sub[M>0],q)
    Q=dict(pv=np.array(pv,np.int16),pn=np.array(pn,np.uint8),pb=np.array(pb,np.int16),pt=np.array(pt,np.uint8),pr=np.array(pr,np.uint8),pk=np.array(pk,np.uint8));m={};out=b'';nm={np.dtype(v):k for k,v in T.items()}
    for k,v in Q.items(): m[k]=[len(out),len(v),nm[v.dtype]];out+=v.tobytes();out+=bytes(-len(out)%4)
    hd=json.dumps({'m':m},separators=(',',':')).encode();hd+=b' '*(-(4+len(hd))%4);z=gzip.compress(struct.pack('<I',len(hd))+hd+out,9,mtime=0);open(f'{A}sky-{city}-t.bin','wb').write(z)
    print(city,'足した柱',len(pn),'頂点',len(pv)//2,f'{len(z)/1000:.0f} KB');print('高い順(高さ,東,南,底,上)',sorted(lst,reverse=True)[:30])
def samp(p,s,amin):
    """壁の三角形を点の集まりに（位置と、壁の向き）。戻り値は点・元の番号"""
    N=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]);ar=np.linalg.norm(N,axis=1)/2;k=np.flatnonzero((ar>amin)&(np.abs(N[:,1])<.5*2*ar));p,N,ar=p[k],N[k],ar[k];n=np.clip(np.ceil(ar/(s*s)),1,3000).astype(int);i=np.repeat(np.arange(len(k)),n);j=np.arange(n.sum())-np.repeat(np.cumsum(n)-n,n)
    u=(j*.7548776662+.5)%1;v=(j*.5698402910+.5)%1;f=u+v>1;u=np.where(f,1-u,u)[:,None];v=np.where(f,1-v,v)[:,None];q=p[i,0]+(p[i,1]-p[i,0])*u+(p[i,2]-p[i,0])*v;h=np.hypot(N[:,0],N[:,2])+1e-9;x,z=(-N[:,2]/h)[i],(N[:,0]/h)[i]
    return np.stack([q[:,0],q[:,1],q[:,2],np.abs(z)*9,np.where(z*x>0,1,-1)*np.abs(x)*9],1).astype(np.float32),k[i]
def flat(a,b,y0,y1,s): # 平面の線分 a→b を、高さ y0..y1 の壁として点に
    d=b-a;l=np.hypot(d[:,0],d[:,1]);k=l>.5;a,y0,y1,d,l=[q[k] for q in(a,y0,y1,d,l)];nu=np.maximum(1,np.ceil(l/s)).astype(int);nv=np.maximum(1,np.ceil((y1-y0)/s)).astype(int);n=nu*nv;i=np.repeat(np.arange(len(l)),n);j=np.arange(n.sum())-np.repeat(np.cumsum(n)-n,n);u=(j%nu[i]+.5)/nu[i];v=(j//nu[i]+.5)/nv[i];x,z=(d[:,0]/l)[i],(d[:,1]/l)[i]
    return np.stack([a[i,0]+d[i,0]*u,y0[i]+(y1-y0)[i]*v,a[i,1]+d[i,1]*u,np.abs(z)*9,np.where(z*x>0,1,-1)*np.abs(x)*9],1).astype(np.float32)
def walls(city):
    """形のあるビルから抜けている壁を、スポットのデータの面でそのまま戻す"""
    from scipy.spatial import cKDTree
    S=4.5;P=[];mv,ma=None,None
    for K in ('a','b','o','t'):
        if not os.path.exists(f'{A}sky-{city}-{K}.bin'): continue
        h,g=rd(f'sky-{city}-{K}')
        if g('bc') is not None and len(g('bc')):
            c=g('bc').reshape(-1,4).astype(float);d=g('bd').reshape(-1,4).astype(float);k=c[:,3]>150;c,d=c[k],d[k];a=d[:,2]/127.5*np.pi;co,si=np.cos(a),np.sin(a);C=[np.stack([c[:,0]/3+u*d[:,0]*.25*co-v*d[:,1]*.25*si,c[:,2]/3+u*d[:,0]*.25*si+v*d[:,1]*.25*co],1) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))];P+=[flat(C[e],C[(e+1)%4],c[:,1]/10,c[:,1]/10+c[:,3]/10,S) for e in range(4)]
        if g('pv') is not None and len(g('pv')):
            v=g('pv').reshape(-1,2)/3.;n=g('pn').astype(int);b=g('pb').reshape(-1,3)/10.;st=np.cumsum(n)-n;i=np.repeat(np.arange(len(n)),n);j=np.arange(len(v));P.append(flat(v,v[np.where(j+1<st[i]+n[i],j+1,st[i])],b[i,0],b[i,0]+b[i,1],S))
        if K=='a': mv=g('mp').reshape(-1,4)/[3,10,3,10.];ma=g('ma').reshape(-1,4).astype(int);P.append(samp(mv[:,:3][g('mi').reshape(-1,3).astype(int)],S,.5)[0]);G=g('gh').reshape(int(h['gd'][2])+1,int(h['gd'][1])+1)/10.;gs=h['gd'][0];X0,Z0=h['box'][:2]
    P=np.concatenate(P);P=P[np.unique(np.round(P/[2.2,2.2,2.2,3,3]).astype(np.int32),axis=0,return_index=True)[1]];t,a=spots(city);c=t.mean(1);gr=G[np.clip(np.round((c[:,2]-Z0)/gs).astype(int),0,G.shape[0]-1),np.clip(np.round((c[:,0]-X0)/gs).astype(int),0,G.shape[1]-1)];k=t[:,:,1].max(1)-gr>20
    for x,z,R in OWN[city]: k&=np.hypot(c[:,0]-x,c[:,2]-z)>R
    t,a=t[k],a[k];o=np.argsort(a[:,3],kind='stable');t,a=t[o],a[o]
    key=np.round(np.c_[t.mean(1),np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1)**.5]/[.5,.5,.5,1]).astype(np.int32);t=t[np.sort(np.unique(key,axis=0,return_index=True)[1])]
    q,i=samp(t,5.,10.);d,_=cKDTree(P,balanced_tree=False,compact_nodes=False).query(q,distance_upper_bound=5.5,workers=4);n=np.bincount(i,minlength=len(t));f=np.bincount(i,~np.isfinite(d),minlength=len(t))/np.maximum(n,1);t=t[(n>0)&(f>.6)]
    c=t.mean(1);pr=cKDTree(c).query_pairs(.9,output_type='ndarray');ar=np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1);drop=pr[np.abs(ar[pr[:,0]]-ar[pr[:,1]])<.15*ar[pr[:,0]],1];k=np.ones(len(t),bool);k[drop]=0;t=t[k];c=t.mean(1)
    # 同じビルの用途・明るさ・乱数・高さをそのまま使う（窓の並びがそろう）
    tr=cKDTree(mv[:,:3]*[1,.35,1]);W=[1,.35,1];D=np.full(len(t),-1);top=t[:,:,1].max(1);bt=mv[:,3]+ma[:,3]*2
    for w in (c,t[:,0],t[:,1],t[:,2]):
        d,j=tr.query(w*W,k=24,distance_upper_bound=16.);j=np.minimum(j,len(mv)-1);ok=np.isfinite(d)&(bt[j]>top[:,None]-9)&(bt[j]<top[:,None]+150);u=ok.any(1)&(D<0);D[u]=j[np.arange(len(t)),ok.argmax(1)][u]
    k=D>=0;print(city,'抜けていた壁',len(t),'うち持ち主がわかる',k.sum(),'面積 %.0f m2'%(np.linalg.norm(np.cross(t[k][:,1]-t[k][:,0],t[k][:,2]-t[k][:,0]),axis=1).sum()/2),flush=True);t,D=t[k],D[k]
    V=np.concatenate([np.round(t.reshape(-1,3)*[3,10,3]),np.repeat(np.round(mv[D,3:4]*10),3,0),np.repeat(ma[D],3,0)],1).astype(int)
    h,g=rd(f'sky-{city}-a');old=np.c_[g('mp').reshape(-1,4),ma][g('mi').reshape(-1,3).astype(int)];V=np.concatenate([V,np.round(close(np.concatenate([old,V.reshape(-1,3,8)]).astype(float)).reshape(-1,8)).astype(int)]);U,ix=np.unique(V,axis=0,return_inverse=True);ix=ix.reshape(-1,3);ix=ix[(ix[:,0]!=ix[:,1])&(ix[:,1]!=ix[:,2])&(ix[:,0]!=ix[:,2])]
    return dict(mp=U[:,:4].astype(np.int16).ravel(),ma=U[:,4:].astype(np.uint8).ravel(),mi=ix.astype(np.uint32 if len(U)>65535 else np.uint16).ravel())
def close(V):
    """どのスポットからも見えないために抜けたままの壁を、水平に切った輪が閉じるように平らな壁でふさぐ。V=[三角形,3,(x*3,y*10,z*3,底*10,用途,明るさ,乱数,高さ/2)]"""
    B={};out=[];nb=0
    for i,k in enumerate(map(tuple,V[:,0,3:].astype(int))): B.setdefault(k,[]).append(i)
    for key,ix in B.items():
        t=V[ix][:,:,:3]/[3,10,3];y0,y1=t[:,:,1].min(),t[:,:,1].max()
        if y1-y0<18 or len(ix)>9000: continue
        ys=np.sort(t[:,:,1].ravel());L=[ys[0]]
        for y in ys:
            if y>L[-1]+2: L.append(y)
        if len(L)>60: L=list(np.linspace(y0,y1,60))
        prev=[];was=len(out)
        for lo,hi in zip(L[:-1],L[1:]):
            y=(lo+hi)/2;d=t[:,:,1]-y;k=(d.min(1)<0)&(d.max(1)>0);tt,d=t[k],d[k];ms,ps=[],[]
            for a,b in((0,1),(1,2),(2,0)): ms.append(d[:,a]*d[:,b]<0);ps.append(tt[:,a]+(tt[:,b]-tt[:,a])*(d[:,a]/(d[:,a]-d[:,b]+1e-12))[:,None])
            m=np.stack(ms,1);q=np.stack(ps,1)[:,:,[0,2]];ok=m.sum(1)==2;sg=q[ok][m[ok]].reshape(-1,2,2);ln=np.hypot(*(sg[:,0]-sg[:,1]).T);sg=sg[ln>.15];ln=ln[ln>.15];cur=[]
            if 1<=len(sg)<1400:
                P=sg.reshape(-1,2);D=np.hypot(*(P[:,None]-P[None]).transpose(2,0,1));lab=np.arange(len(P))
                near=D<.9;N=near.sum(1);par=list(range(len(sg)))
                def fd(i):
                    while par[i]!=i: par[i]=par[par[i]];i=par[i]
                    return i
                for i,j in np.argwhere(np.triu(near,1)): par[fd(i//2)]=fd(j//2)
                ch=np.array([fd(i) for i in range(len(sg))]);cl=np.bincount(ch,ln,minlength=len(sg));o=[i for i in range(len(P)) if N[i]==1 or (N[i]==2 and near[i,i^1])];C=[]
                tg=lambda i:(P[i]-P[i^1])/max(1e-6,np.hypot(*(P[i]-P[i^1])))
                for u in range(len(o)):
                    for w in range(u+1,len(o)):
                        i,j=o[u],o[w];l=D[i,j]
                        if j==i^1 or l>130 or l<1.6: continue
                        if ch[i//2]==ch[j//2] and cl[ch[i//2]]<1.25*l: continue
                        e=(P[j]-P[i])/l;ob=max(2*abs(e@v)*abs(e[0]*v[1]-e[1]*v[0]) for v in (tg(i),tg(j)));C.append((l*(1+.6*ob),l,ob,i,j))
                used=set()
                for _,l,ob,i,j in sorted(C):
                    if i in used or j in used: continue
                    used|={i,j};a,b=tg(i),tg(j);path=[P[i],P[j]]
                    if ob>.5 and abs(a@b)<.35: # 角ごと抜けている：直角に折って角を作る
                        A=np.array([[-a[1],b[1]],[a[0],-b[0]]]);dt=np.linalg.det(A)
                        if abs(dt)>.3:
                            s_=np.linalg.solve(A,P[j]-P[i]);X=P[i]+s_[0]*np.array([-a[1],a[0]])
                            if np.hypot(*(X-P[i]))<l and np.hypot(*(X-P[j]))<l: path=[P[i],X,P[j]]
                    cur+=[(path[n],path[n+1]) for n in range(len(path)-1)]
            new=[]
            for a,b in cur:
                h=next((r for r in prev if min(max(np.abs(r[0]-a).max(),np.abs(r[1]-b).max()),max(np.abs(r[0]-b).max(),np.abs(r[1]-a).max()))<.7),None)
                if h: h[3]=hi;new.append(h)
                else: r=[a,b,lo,hi];out.append((key,r));new.append(r)
            prev=new
        nb+=len(out)>was
    T_=[]
    for key,(a,b,lo,hi) in out:
        if hi-lo<1.5: continue
        f=lambda p,y:[p[0]*3,y*10,p[1]*3,*key];A,B_,C_,D_=f(a,lo),f(b,lo),f(b,hi),f(a,hi);T_+=[[A,B_,C_],[A,C_,D_]]
    T_=np.array(T_).reshape(-1,3,8);p=T_[:,:,:3]/[3,10,3];print('ふさいだビル',nb,'三角形',len(T_),'面積 %.0f m2'%(np.linalg.norm(np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]),axis=1).sum()/2));return T_
def add(city):
    h,g=rd(f'sky-{city}-t');Q={k:g(k) for k in ('pv','pn','pb','pt','pr','pk')};Q.update(walls(city));m={};out=b'';nm={np.dtype(v):k for k,v in T.items()}
    for k,v in Q.items(): m[k]=[len(out),len(v),nm[v.dtype]];out+=v.tobytes();out+=bytes(-len(out)%4)
    hd=json.dumps({'m':m},separators=(',',':')).encode();hd+=b' '*(-(4+len(hd))%4);z=gzip.compress(struct.pack('<I',len(hd))+hd+out,9,mtime=0);open(f'{A}sky-{city}-t.bin','wb').write(z);print(city,'足した壁の三角形',len(Q['mi'])//3,'頂点',len(Q['mp'])//4,f'{len(z)/1000:.0f} KB')
GROVE={'yokohama':[],'tokyo':[(-3433,-6995),(-5819,-2483)]} # 航空写真の範囲の外が足もとに見える展望台（サンシャイン60、都庁）
def grove(city,R=2100,step=8.5):
    """航空写真（と、そこから起こした木）の範囲の外で、街の用途の画像で広く空いている所（霊園・公園・学校の林）に木を植える"""
    h,g=rd(f'sky-{city}-a');X0,Z0=h['box'][:2];im=cv2.imdecode(np.frombuffer(g('m0'),np.uint8),1);k=im.shape[0]/h['S'];px,pz,ps=rd(f'photo-{city}')[0]['b'];rng=np.random.default_rng(7);at=lambda M,x,z:M[np.clip(((z-Z0)*k).astype(int),0,M.shape[0]-1),np.clip(((x-X0)*k).astype(int),0,M.shape[1]-1)]
    B=((im[...,0]>140)&(im[...,1]<90)).astype(np.uint8);n,lb,st,_=cv2.connectedComponentsWithStats(B,connectivity=4);B=(st[lb][...,4]/k/k>1200)&(lb>0);P=[]
    for x,z in GROVE[city]:
        u=np.arange(-R,R,step);X,Z=np.meshgrid(x+u,z+u);X=(X+rng.uniform(-.45,.45,X.shape)*step).ravel();Z=(Z+rng.uniform(-.45,.45,Z.shape)*step).ravel();ok=at(B,X,Z)&(np.hypot(X-x,Z-z)<R)&~((X>px)&(X<px+ps)&(Z>pz)&(Z<pz+ps))&(rng.random(X.size)<.82)&(X>X0)&(Z>Z0);P.append(np.c_[X,Z,rng.triangular(2.6,4.2,6.2,X.size)][ok])
    P=np.concatenate(P) if P else np.zeros((0,3));h,g=rd(f'sky-{city}-t');Q={i:g(i) for i in h['m'] if i!='tr'};Q['tr']=np.round(P*[3,3,20]).astype(np.int16).ravel();m={};out=b'';nm={np.dtype(v):i for i,v in T.items()}
    for i,v in Q.items(): m[i]=[len(out),len(v),nm[v.dtype]];out+=v.tobytes();out+=bytes(-len(out)%4)
    hd=json.dumps({'m':m},separators=(',',':')).encode();hd+=b' '*(-(4+len(hd))%4);z=gzip.compress(struct.pack('<I',len(hd))+hd+out,9,mtime=0);open(f'{A}sky-{city}-t.bin','wb').write(z);print(city,'足した木',len(P),f'{len(z)/1000:.0f} KB')
if __name__=='__main__':
    for c in sys.argv[1:] or ['yokohama','tokyo']: main(c);add(c);grove(c)
