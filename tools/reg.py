import cv2,numpy as np,pickle,sys
c,X0,Z0,S=sys.argv[1],*map(float,sys.argv[2:5]);o=cv2.imread(f'ortho/{c}.png');PX=o.shape[0];p=S/PX
z=np.load(f'b_{c}_ras.npz');x0,x1,z0,z1,m=[float(v) for v in z['box']];idr=z['idr'];H=pickle.load(open(f'c1_{c}.pkl','rb'))['H'];print('ras',idr.shape,m,(x0,z0))
A=np.float32([[p/m,0,(X0-x0)/m],[0,p/m,(Z0-z0)/m]]);r=cv2.warpAffine(idr.astype(np.float32),A,(PX,PX),flags=cv2.INTER_NEAREST|cv2.WARP_INVERSE_MAP).astype(int);h=np.where(r>0,H[np.clip(r,0,len(H)-1)],0)
low=((h>2.5)&(h<16)).astype(np.float32);e=np.hypot(cv2.Sobel(low,5,1,0),cv2.Sobel(low,5,0,1));d=(r[1:,1:]!=r[:-1,:-1]);e[1:,1:]=np.maximum(e[1:,1:],d*3.*(low[1:,1:]>0))
g=cv2.cvtColor(o,cv2.COLOR_BGR2GRAY).astype(np.float32);G=np.hypot(cv2.Sobel(g,5,1,0),cv2.Sobel(g,5,0,1));G=np.minimum(G,160);n=PX//5
for j in range(5):
    L=[]
    for i in range(5):
        s=slice(j*n+40,(j+1)*n-40),slice(i*n+40,(i+1)*n-40);t=cv2.GaussianBlur(e[s],(0,0),1);B=cv2.GaussianBlur(G[j*n:(j+1)*n,i*n:(i+1)*n],(0,0),1)
        if (e[s]>0).mean()<.05: L.append('--');continue
        q=cv2.matchTemplate(B,t,cv2.TM_CCOEFF_NORMED);_,v,_,l=cv2.minMaxLoc(q);L.append('%+.1f,%+.1f(%.2f)'%((l[0]-40)*p,(l[1]-40)*p,v))
    print(L)
