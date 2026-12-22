import cv2,numpy as np,glob,re,sys,pickle
from ortho_grid import loc,inv
# 航空写真の画面を、街の座標（m）に並べ直す。 ortho.py city zoom x0 z0 size px
c,zm,X0,Z0,S,PX=sys.argv[1],int(sys.argv[2]),*map(float,sys.argv[3:6]),int(sys.argv[6]);k0=c[0]
def merc(lo,la): n=256*2**zm;return (lo+180)/360*n,(1-np.log(np.tan(np.radians(la))+1/np.cos(np.radians(la)))/np.pi)/2*n
acc=np.zeros((PX,PX,3),np.float32);wt=np.zeros((PX,PX),np.float32);sc=1527/1920;OX,OY=(float(v) for v in (sys.argv[7:9] or (0,0)))
for f in sorted(glob.glob(f'ortho/{k0}_*.jpg')):
    cx,cz=map(float,re.match(r'._(-?\d+)_(-?\d+)',f.split('/')[-1]).groups());im=cv2.imread(f);h,w=im.shape[:2];lo0,la0=(round(v,5) for v in inv(c,cx,cz));m0=merc(lo0,la0)
    P=[];Q=[]
    for dx,dz in((-700,-350),(700,-350),(0,400)):
        kk=2**(17-zm);a=merc(*inv(c,cx+dx*kk,cz+dz*kk));P.append([(cx+dx*kk+OX-X0)/S*PX,(cz+dz*kk+OY-Z0)/S*PX]);Q.append([w/2+(a[0]-m0[0])*sc,(40+992)/2*sc+(a[1]-m0[1])*sc])
    A=cv2.getAffineTransform(np.float32(P),np.float32(Q));g=np.zeros((h,w),np.float32);g[36:h-3,4:w-3]=1
    g[36:82,0:48]=0;g[552:h,0:50]=0;yy,xx=np.mgrid[:h,:w];g*=np.minimum(1,np.minimum(np.minimum(xx,w-xx),np.minimum(yy-30,h-yy))/60.).clip(.01,1).astype(np.float32)
    fl=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP;o=cv2.warpAffine(im,A,(PX,PX),flags=fl).astype(np.float32);q=cv2.warpAffine(g,A,(PX,PX),flags=fl);q=q**3;acc+=o*q[...,None];wt+=q
o=acc/np.maximum(wt,1e-9)[...,None];o[wt<1e-7]=0;cv2.imwrite(f'ortho/{c}.png',o.astype(np.uint8));print(o.shape,(wt>1e-7).mean())
