# 部品の画像を1枚にまとめて配布用にする
import os,sys,io,json,struct,gzip;os.chdir('/home/claude/yonagi');sys.argv=['x','y']
import numpy as np,cv2
from PIL import Image
from sheetc import rd
N=8;Q=256;A=np.zeros((2048,2048,3),np.float32);B=A.copy();M=A.copy();rep=[]
for r in range(N):
    for k in range(N):
        f=f'cells/{r}{k}'
        if not os.path.exists(f+'M.exr'): f='cells/3%d'%k
        a,b,m=[cv2.resize(rd(f+p+'.exr'),(Q,Q),interpolation=cv2.INTER_AREA) for p in 'ABM'];a=np.maximum(a,0);b=np.maximum(b,0);L=b.max(2);p=np.percentile(L,97 if r!=7 else 93);g=(.95/max(p,1e-3))**.85;s=(slice(r*Q,r*Q+Q),slice(k*Q,k*Q+Q));A[s]=a;B[s]=b*g;M[s]=m;rep.append(round(float(p),2))
print(rep)
def enc(x,n,q): x=cv2.resize(x,(n,n),interpolation=cv2.INTER_AREA);o=io.BytesIO();Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8)[...,::-1]).save(o,'WEBP',quality=q,method=6);return o.getvalue()
R=np.full((1024,1024,3),.3,np.float32)
if os.path.exists('cells/s7.exr'):
    for k in(0,1): R[:512,k*512:k*512+512]=cv2.resize(rd(f'cells/r{k}.exr'),(512,512),interpolation=cv2.INTER_AREA)
    for k in range(8): R[512+k//4*256:768+k//4*256,k%4*256:k%4*256+256]=cv2.resize(rd(f'cells/s{k}.exr'),(256,256),interpolation=cv2.INTER_AREA)
r_=np.sqrt(np.clip(R,0,1))
a=np.sqrt(np.clip(A,0,1));b=np.sqrt(np.clip(B/3,0,1))
for nm,n,q in(('facade',2048,80),('facade-s',1024,80)):
    D=dict(a=enc(a,n,q),b=enc(b,n,q+4),m=enc(M,n//2 if n>1024 else n,82),r=enc(r_,1024 if n>1024 else 512,84));meta={};bl=b'';off=0
    for k,v in D.items(): pad=(-off)%4;bl+=b'\0'*pad;off+=pad;meta[k]=[off,len(v)];bl+=v;off+=len(v)
    h=json.dumps(dict(m=meta)).encode();h+=b' '*((-len(h))%4);open(f'/home/claude/app/data/{nm}.bin','wb').write(gzip.compress(struct.pack('<I',len(h))+h+bl,6));print(nm,{k:len(v)//1000 for k,v in D.items()},'KB')
