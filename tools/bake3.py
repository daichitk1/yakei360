from bake2 import *
import gzip,struct,io,collections
from PIL import Image
ST=json.load(open('stations.json'))
STY={'yokohama':[('akarenga',139.6427,35.4526,130,5),('kencho',139.642333,35.4475,55,6),('zeikan',139.642,35.4495,45,6),('kaiko',139.641359,35.447648,35,7)],
 'tokyo':[('tokyost',139.7660,35.6812,175,5),('tocho',139.69171,35.68951,75,8),('fuji',139.774444,35.626944,90,6),('diet',139.744811,35.675711,90,6),('zojoji',139.748376,35.657479,40,7)]}
def pack(arrs):
    out=[];off=0;meta={}
    for k,a in arrs.items():
        b=a if isinstance(a,bytes) else a.tobytes();pad=(-off)%4
        if pad: out.append(b'\0'*pad);off+=pad
        meta[k]=[off,len(b)] if isinstance(a,bytes) else [off,int(a.size),a.dtype.str[1:]];out.append(b);off+=len(b)
    return meta,b''.join(out)
def meshpart(C,ids,e,q):
    t=np.asarray(C.T[ids]).reshape(-1,3,3);n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);L=np.linalg.norm(n,axis=1);n=n/np.maximum(L,1e-9)[:,None];c=t.mean(1)
    # 視点側を向くよう向きを統一
    fl=((np.array(e)-c)*n).sum(1)<0
    best=np.zeros(len(t),np.int32)
    for sg in(1.4,-1.4):
        i,j=C.ij(c[:,0]+n[:,0]*sg,c[:,2]+n[:,2]*sg);k=C.idr[i,j];best=np.where(best==0,k,best)
    i,j=C.ij(c[:,0],c[:,2]);k=C.idr[i,j];best=np.where(k>0,k,best)
    hsh=((np.floor(c[:,0]/28).astype(np.int64)*73856093)^(np.floor(c[:,2]/28).astype(np.int64)*19349663))&0x7fffffff
    key=np.where(best>0,best.astype(np.int64),hsh+10**9);seed=((key*2654435761)>>7)&255
    y0=C.gh(c[:,0],c[:,2]);ht=np.where(best>0,C.hs[best],t[...,1].max(1)-y0);ht=np.maximum(ht,t[...,1].max(1)-y0)
    us=np.where(best>0,C.us[best],np.where(ht>30,2,1))
    st=np.where(us==1,np.where(ht>45,2,1),np.where(us==4,3,np.where(us==0,np.where(ht>30,0,1),0))).astype(np.uint8)  # 0=事務所 1=低い住宅 2=高層住宅 3=工場
    for _,lo,la,R,code in STY[C.c]:
        x,z=ll(C.c,lo,la);m=(np.hypot(c[:,0]-x,c[:,2]-z)<R)
        if code==5 and C.c=='yokohama': m&=(ht<26)
        if code==5 and C.c=='tokyo': m&=(ht<48)&(c[:,0]<x+60)
        st[m]=code
    P=(t-np.array(e,np.float32))/q;P=np.round(P).astype(np.int32);Y=np.round((y0-e[1])/q).astype(np.int32)
    V=np.concatenate([P.reshape(-1,3),np.repeat(Y,3)[:,None],np.repeat(seed,3)[:,None],np.repeat(st,3)[:,None],np.clip(np.repeat(ht,3)/2,0,255).astype(np.int64)[:,None]],1).astype(np.int32)
    # 同じ建物の中では地面の高さと高さをそろえる
    g=np.repeat(key,3);o=np.argsort(g,kind='stable');gs=g[o];b=np.r_[True,gs[1:]!=gs[:-1]];r=np.cumsum(b)-1;fi=o[np.nonzero(b)[0]][r]
    for col in(3,6): V[o,col]=V[fi,col]
    U,inv=np.unique(V,axis=0,return_inverse=True);I=inv.reshape(-1,3);I=np.where(fl[:,None],I[:,::-1],I)
    I=I[np.argsort(I.min(1))]
    pos=np.clip(U[:,:4],-32767,32767).astype(np.int16);at=np.column_stack([U[:,4],U[:,5],U[:,6],np.zeros(len(U),int)]).astype(np.uint8)
    return pos,at,I.astype(np.uint32 if len(U)>65535 else np.uint16)
def tex(C,x0,z0,size,px,blur):
    m=size/px;W=px
    def smp(a,interp=cv2.INTER_LINEAR):
        k=max(1,m/C.m)
        if k>1.3: a=cv2.blur(a,(int(round(k)),)*2)
        mp=np.float32([[m/C.m,0,(x0-C.X0)/C.m-.5+.5*m/C.m],[0,m/C.m,(z0-C.Z0)/C.m-.5+.5*m/C.m]]);return cv2.warpAffine(a,mp,(W,W),flags=interp|cv2.WARP_INVERSE_MAP,borderValue=0)
    w=smp(C.w.astype(np.float32)*255);r=smp(C.r.astype(np.float32)*255);b=smp(C.glow)
    if x0<C.X0 or z0<C.Z0 or x0+size>C.X1 or z0+size>C.Z1:
        pass
    im=np.dstack([r,w,b]).clip(0,255).astype(np.uint8);f=io.BytesIO();Image.fromarray(im).save(f,'WEBP',quality=72,method=6);return f.getvalue()
def heights(C,x0,z0,n,d,e): 
    x=x0+np.arange(n+1)*d;z=z0+np.arange(n+1)*d;X,Z=np.meshgrid(x,z);h=C.gh(X,Z).astype(np.float32);out=(X<C.X0)|(X>C.X1)|(Z<C.Z0)|(Z>C.Z1);h[out]=0;return np.round(h*20).astype(np.int16)
def metrics(C,e,iz,ids,nT,name):
    n=N//4;Z=iz[:,2::4,2::4];I=ids[:,2::4,2::4];u=((np.arange(n)+.5)/n*2-1);U,Vv=np.meshgrid(u,-u);dA=(2/n)**2/(1+U*U+Vv*Vv)**1.5*(180/np.pi)**2;o=np.ones_like(U)
    D=np.stack([np.stack(a) for a in((o,Vv,U),(-o,Vv,-U),(U,o,Vv),(U,-o,-Vv),(-U,Vv,o),(U,Vv,-o))]);nm=np.sqrt(1+U*U+Vv*Vv);dist=nm/np.maximum(Z,1e-9)
    az=np.degrees(np.arctan2(D[:,0],-D[:,2]))%360;b=(I>=0)&(I<nT)
    wall=np.zeros(b.shape,bool);t=C.T[I[b]].reshape(-1,3,3);nn=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]);wall[b]=np.abs(nn[:,1])<.4*np.linalg.norm(nn,axis=1)
    lit=b&(dist>90)&(dist<9000);fac=np.where(wall,1,.35)*np.clip((dist-90)/330,0,1);lightdeg=(lit*fac*dA[None]).sum()
    P=np.array(e)[:,None]+(D.transpose(1,0,2,3).reshape(3,-1)/nm.reshape(1,-1).repeat(6,0).reshape(1,-1))*dist.reshape(-1);
    gr=(I>=nT)&(dist<6000);i,j=C.ij(P[0],P[2]);wat=gr&(C.w[i,j].reshape(gr.shape)>0);wa=np.histogram(az[wat],36,(0,360),weights=np.broadcast_to(dA,wat.shape)[wat])[0]
    A=np.radians(np.arange(0,360,1.));far=np.zeros(360)
    for el in(-3,-2,-1,-.4,.3,1): f,uu,vv,mm=face_uv(np.sin(A),np.full(A.shape,np.tan(np.radians(el))),-np.cos(A));q=iz[f,vv,uu];hid=ids[f,vv,uu];far=np.maximum(far,np.where(hid<0,far,mm*np.sqrt(1)/np.maximum(q,1e-9)))
    openf=float((np.minimum(far,1200)/1200).mean())
    L=[]
    for k,lo,la,hs,tol,wt in M[C.c]:
        x,z=ll(C.c,lo,la);dd=float(np.hypot(x-e[0],z-e[2]))
        if dd<60: continue
        g=float(C.gh([x],[z])[0]);pts=np.array([[x,g+h if C.c=='tokyo' else h,z] for h in np.linspace(hs[0],hs[-1],9)]);ok=seen(iz,e,pts,tol);fr=float(ok.mean())
        top_=pts[ok][-1][1] if ok.any() else 0;el=np.degrees(np.arctan2(top_-e[1],dd));size=np.degrees(np.arctan((pts[-1][1])/dd))
        if fr>=.33 and size>.5: L.append(dict(k=k,az=round(float(np.degrees(np.arctan2(x-e[0],-(z-e[2])))%360),1),el=round(float(el),1),d=round(dd),v=round(fr,2),w=wt,s=round(float(size),1)))
    bst=(0,0,99)
    for a in range(0,360,2):
        g=[q for q in L if abs((q['az']-a+180)%360-180)<=30 and q['el']<=35];v=sum(q['w']*min(1,q['s']/3+.35)*q['v'] for q in g);c=max([abs((q['az']-a+180)%360-180) for q in g] or [99])
        if v>bst[0]+1e-6 or (abs(v-bst[0])<1e-6 and c<bst[2]): bst=(v,a,c)
    a=bst[1];wi=sum(wa[int(((a+k)%360)//10)] for k in range(-30,31,10))
    return dict(light=round(float(lightdeg)),open=round(openf,3),frame=round(float(bst[0]),2),face=a,water=round(float(wi)),marks=L,see=round(sum(q['w']*min(1,q['s']/3+.35)*q['v'] for q in L),2))
BR={'bankoku':('line',28,6.5,26),'kishamichi':('line',78,3.4,60),'megami':('line',8,3.2,45),'sakurabashi':('line',118,5,60),'osanbashi':('deck',35,27,90),'kachidoki':('line',148,2.4,100),'eitai':('line',105,2.4,75),'rinkosen':('line',118,3.4,70)}
def rail(C,e,s):
    n=s[0]
    if n in BR:
        k,az,h,ln=BR[n];a=np.radians(az);d=np.array([np.sin(a),-np.cos(a)]);p=np.array([-d[1],d[0]]);t=np.arange(-ln,ln+.1,2.5);out=[]
        for sg in(1,-1): out.append(np.column_stack([d[0]*t+p[0]*h*sg,np.full(len(t),-1.65),d[1]*t+p[1]*h*sg]))
        return out,k,az,h
    if s[3] not in 'g' or n in('nogeyama','shiba','americayama','kamonyama','azabudai','marunouchi'): return [],'',0,0
    R=95;q=.5;w=int(2*R/q);mp=np.float32([[q/C.m,0,(e[0]-R-C.X0)/C.m-.5],[0,q/C.m,(e[2]-R-C.Z0)/C.m-.5]]);a=cv2.warpAffine(C.w.astype(np.float32),mp,(w,w),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP);a=cv2.GaussianBlur(a,(0,0),9);land=(a<.42).astype(np.uint8)
    cs,_=cv2.findContours(land,cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE);best=None
    for c_ in cs:
        P=(c_[:,0]*q-R).astype(float);r=np.hypot(P[:,0],P[:,1]);ok=np.abs(P).max(1)<R-2
        if len(P)>60 and ok.any():
            i=np.where(ok,r,1e9).argmin()
            if best is None or r[i]<best[0]: best=(r[i],P,i,ok)
    if best is None or best[0]>75: return [],'',0,0
    _,P,i,ok=best;N_=len(P);A=[P[i]]
    for sg in(1,-1):
        L_=[];ac=0;j=i
        for k in range(N_//2):
            j2=(j+sg)%N_
            if not ok[j2]: break
            ac+=np.hypot(*(P[j2]-P[j]));j=j2
            if ac>=2.5: L_.append(P[j]);ac=0
            if len(L_)>34: break
        A=(A+L_) if sg>0 else (L_[::-1]+A)
    A=np.array(A);
    for _ in range(3): A[1:-1]=(A[:-2]+2*A[1:-1]+A[2:])/4
    y=np.maximum(C.gh(A[:,0]+e[0],A[:,1]+e[2]),1.5);y=np.convolve(np.pad(y,4,mode='edge'),np.ones(9)/9,'valid')-e[1];y=np.maximum(y,-s[4]-.15)
    return [np.column_stack([A[:,0],y,A[:,1]])],'shore',0,0
if __name__=='__main__':
    c=sys.argv[1];only=sys.argv[2:];C=City(c);nT=len(C.T);out='app/data';os.makedirs(out,exist_ok=True)
    b=(C.top>-1e8).astype(np.float32);C.glow=np.clip(cv2.GaussianBlur(b*(20+np.clip(C.top-C.g,0,60)),(0,0),40/C.m)*4,0,255)
    R={}
    for s in S[c]:
        if only and s[0] not in only: continue
        e,mv=eye(C,s);deck=s[3]=='d';near=C.grid(e[0]-450,e[0]+450,e[2]-450,e[2]+450,5);gext=[near,C.coarse];ex=s[5] if deck else 0
        iz,ids=render(C,e,ex,gext);m=metrics(C,e,iz,ids,nT,s[0]);cnt=np.bincount(ids[(ids>=0)&(ids<nT)],minlength=nT)
        for o in ([(2.5,0,0),(-2.5,0,2.5)] if deck else [(2,0,0),(-2,0,0),(0,0,2),(0,0,-2),(0,1.5,0)]+([(0,-2*e[1]+.01,0)] if m['water']>40 and e[1]<15 else [])):
            i2=render(C,(e[0]+o[0],e[1]+o[1],e[2]+o[2]),ex,gext if o[1]>-1 else [])[1];cnt+=np.bincount(i2[(i2>=0)&(i2<nT)],minlength=nT)
        th=(9 if s[0] in('skytree','shibuya') else 7) if deck else 1
        k=np.nonzero(cnt>=th)[0];d=np.linalg.norm(np.asarray(C.T[k]).reshape(-1,3,3).mean(1)-np.array(e),axis=1);R0=1300;ne=k[d<R0];fa=k[d>=R0]
        ar={};mt={}
        for nm,ii,q in(('n',ne,.05),('f',fa,.4)):
            if len(ii):
                p,a,I=meshpart(C,ii,e,q);ar[nm+'p']=p;ar[nm+'a']=a;ar[nm+'i']=I;mt[nm]=q
        # 灯り
        LP=np.column_stack([C.lx,C.ly,C.lz]);dl=np.linalg.norm(LP-np.array(e),axis=1);rng=np.random.default_rng(3);keep=(dl>12)&(dl<(11500 if deck else 5000));pr=np.where(dl<1200,1,np.clip((1200/dl)**1.15*(1 if deck else .8),0,1));keep&=rng.random(len(dl))<pr
        i=np.nonzero(keep)[0];i=i[seen(iz,e,LP[i],6+dl[i]*.004)];lp=LP[i];boost=1/np.sqrt(pr[i])
        ar['lp']=np.clip(np.round((lp-np.array(e))/.4),-32767,32767).astype(np.int16);ar['la']=np.column_stack([np.clip(boost*60,0,255),C.lw[i].clip(0,20)*10]).astype(np.uint8)
        # 航空障害灯（60m以上の建物のてっぺん）
        hi=np.unique(ids[(ids>=0)&(ids<nT)]);t=np.asarray(C.T[hi]).reshape(-1,3,3);yy=t[...,1].max(1);t=t[yy-C.gh(t[:,:,0].mean(1),t[:,:,2].mean(1))>62];rd=[]
        if len(t):
            p=t.reshape(-1,3);bk=C.idr[C.ij(p[:,0],p[:,2])];kk=np.where(bk>0,bk,(p[:,0]//40).astype(int)*7919+(p[:,2]//40).astype(int));o=np.lexsort((-p[:,1],kk));p=p[o];kk=kk[o];f=np.r_[True,kk[1:]!=kk[:-1]];tp=np.maximum.accumulate(np.where(f,np.arange(len(p)),0));ok=p[:,1]>p[tp,1]-3;p=p[ok];kk=kk[ok]
            q=np.round(p/6);_,ui=np.unique(np.column_stack([kk,q]),axis=0,return_index=True);p=p[ui];p=p[rng.permutation(len(p))[:2600]];rd=np.clip(np.round((p-np.array(e))/.4),-32767,32767).astype(np.int16);ar['rp']=rd
        # 地面
        g0=(700,14);g1=(11000 if deck else 5200,100 if deck else 52)
        for nm,(r,dd) in(('g0',g0),('g1',g1)):
            x0=np.floor((e[0]-r)/10)*10;z0=np.floor((e[2]-r)/10)*10;nn=int(2*r/dd);ar[nm+'h']=heights(C,x0,z0,nn,dd,e);ar[nm+'t']=tex(C,x0,z0,nn*dd,1024 if nm=='g0' else 2048,0);mt[nm]=[x0-e[0],z0-e[2],nn,dd]
        rl,kd,az_,wd_=rail(C,e,s)
        if rl: ar['rl']=np.round(np.concatenate(rl)/.01).clip(-32000,32000).astype(np.int16)
        fg=dict(k=kd,n=[len(a) for a in rl],az=az_,w=wd_,h=round(s[4],2))
        meta,blob=pack(ar);hd=json.dumps(dict(m=meta,q=mt,fg=fg,eye=[round(v,2) for v in e]),separators=(',',':')).encode();hd+=b' '*((-len(hd))%4);raw=struct.pack('<I',len(hd))+hd+blob;gz=gzip.compress(raw,9);open(f'{out}/{s[0]}.bin','wb').write(gz)
        x,z=e[0],e[2];best=min(((np.hypot(ll(c,*p)[0]-x,ll(c,*p)[1]-z),n) for n,p in ST.items()));from_=Transformer.from_crs(6677,4326,always_xy=True).transform(O[c][0]+x,O[c][1]-z)
        m.update(x=round(x,1),z=round(z,1),y=round(e[1],1),lon=round(from_[0],6),lat=round(from_[1],6),st=best[1],stm=round(best[0]));R[s[0]]=m
        print(s[0],'tri',len(ne),len(fa),'pts',len(i),'red',len(rd),'raw',len(raw)//1000,'gz',len(gz)//1000,'KB',{k:m[k] for k in('light','open','frame','water','see','face','st','stm')},[q['k'] for q in m['marks']],flush=True)
    p=f'{out}/{c}.json';old=json.load(open(p)) if only and os.path.exists(p) else {};old.update(R);json.dump(old,open(p,'w'),ensure_ascii=False,separators=(',',':'))
