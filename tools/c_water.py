import gzip,struct,json,io,cv2,numpy as np
from PIL import Image
def rd(n):
    b=gzip.open(f'app/data/{n}.bin').read();k=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+k]);return h,(lambda q:b[4+k+h['m'][q][0]:4+k+h['m'][q][0]+h['m'][q][1]] if q in h['m'] else None)
def mask(c,X0,Z0,S,PX):
    h,g=rd(f'sky-{c}-a');b=h['box'];p=S/PX;out=None
    for k,x,z,s in(('m0',b[0],b[1],h['S']),)+((('m1',*h['ins']),) if h.get('ins') else ()):
        if g(k) is None: continue
        im=np.array(Image.open(io.BytesIO(g(k))).convert('RGB'));n=im.shape[0];a=np.float32([[p*n/s,0,(X0-x)*n/s],[0,p*n/s,(Z0-z)*n/s]]);w=cv2.warpAffine(im,a,(PX,PX),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=(1,2,3));e=(w==(1,2,3)).all(2)
        out=w if out is None else np.where(e[...,None],out,w)
    return out
def water(*a): return cv2.erode((mask(*a)[...,1]>128).astype(np.uint8),np.ones((5,5)))>0
