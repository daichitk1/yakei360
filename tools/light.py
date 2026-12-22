# スマホ用の軽い版：画像を小さく、街路灯を間引く
import gzip,struct,json,io,numpy as np
from PIL import Image
SZ={'yokohama':dict(l0=2048,m0=2048),'tokyo':dict(l0=2048,m0=1024,l1=2048,m1=2048)}
for c in SZ:
    raw=gzip.open(f'app/data/sky-{c}-a.bin').read();K=struct.unpack('<I',raw[:4])[0];h=json.loads(raw[4:4+K]);B=4+K;D={}
    for k,v in h['m'].items():
        D[k]=raw[B+v[0]:B+v[0]+v[1]] if len(v)==2 else np.frombuffer(raw,'<'+v[2],v[1],B+v[0])
    for k,n in SZ[c].items():
        im=Image.open(io.BytesIO(D[k])).convert('RGB').resize((n,n),Image.LANCZOS if k[0]=='l' else Image.BOX);b=io.BytesIO();im.save(b,'WEBP',quality=80 if k[0]=='l' else 74,method=5);D[k]=b.getvalue()
    lt=D['lt'].reshape(-1,2);lp=D['lp'].reshape(-1,3);lc=D['lc'].reshape(-1,2);o=0;P=[];C=[];T=[]
    for t,n in lt:
        n=int(n);m=max(1,int(np.ceil(n*(.55 if c=='tokyo' else .8))));P.append(lp[o:o+m]);C.append(lc[o:o+m]);T.append((t,m));o+=n
    D['lp']=np.concatenate(P);D['lc']=np.concatenate(C);D['lt']=np.array(T,lt.dtype);meta={};bl=[];off=0
    for k,v in D.items():
        q=v if isinstance(v,bytes) else np.ascontiguousarray(v).tobytes();pad=(-off)%4;bl.append(b'\0'*pad);off+=pad;meta[k]=[off,len(q)] if isinstance(v,bytes) else [off,int(v.size),v.dtype.str[1:]];bl.append(q);off+=len(q)
    h['m']=meta;hd=json.dumps(h,separators=(',',':')).encode();hd+=b' '*((-len(hd))%4);z=gzip.compress(struct.pack('<I',len(hd))+hd+b''.join(bl),9);open(f'app/data/sky-{c}-s.bin','wb').write(z);print(c,len(z)*4//3//1000,'KB')
