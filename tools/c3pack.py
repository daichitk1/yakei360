import json,struct,gzip,numpy as np
def save(name,d,**hd):
    meta,off,parts={},0,[]
    for k,v in d.items():
        b=v if isinstance(v,bytes) else np.ascontiguousarray(v).tobytes();pad=(-off)%4;parts.append(b'\0'*pad);off+=pad
        meta[k]=[off,len(b)] if isinstance(v,bytes) else [off,int(v.size),v.dtype.str[1:]];parts.append(b);off+=len(b)
    h=json.dumps(dict(m=meta,**hd),separators=(',',':')).encode();h+=b' '*((-len(h))%4);gz=gzip.compress(struct.pack('<I',len(h))+h+b''.join(parts),9);open(f'app/data/{name}.bin','wb').write(gz);print(name,len(gz)//1000,'KB')
