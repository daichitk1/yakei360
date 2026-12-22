import os;os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,sys,OpenEXR
def rd(f):
    c=OpenEXR.File(f).channels();k=[q for q in c if q.startswith('RGB')];return np.nan_to_num(np.asarray(c[k[0]].pixels)[...,:3][...,::-1].astype(np.float32)) if k else np.dstack([c[q].pixels for q in 'BGR']).astype(np.float32)
if __name__!='__main__': sys.argv=['','x']
L=[]
for row in map(int,sys.argv[2:]):
    R=[]
    for k in range(8):
        if not os.path.exists(f'cells/{row}{k}M.exr'): continue
        a,b,m=[rd(f'cells/{row}{k}{p}.exr') for p in 'ABM'];v=a*np.array([.05,.042,.04])*1.4+b;v=v/(1+v*.55);R.append(cv2.resize((np.clip(v*1.15,0,1)**(1/2.2)*255).astype(np.uint8),(400,int(400*a.shape[0]/a.shape[1]))))
    while len(R)%4: R.append(R[0]*0)
    L+=[np.hstack(R[i:i+4]) for i in range(0,len(R),4)]
if L: W=max(q.shape[1] for q in L);cv2.imwrite(sys.argv[1],np.vstack(L))
