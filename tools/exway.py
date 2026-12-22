import cv2,numpy as np,glob,sys
def green(f):
    im=cv2.imread(f).astype(int);B,G,R=im[...,0],im[...,1],im[...,2]
    e=((G>132)&(G<232)&(G-R>26)&(G-B>14)&(B-R>2)).astype(np.uint8);e[:32]=0;e[:,:34]=0
    n,lab,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(e,cv2.MORPH_CLOSE,np.ones((3,3))),8)
    d=np.hypot(st[:,2],st[:,3]);kk=(d>46)&(st[:,4]>90);kk[0]=0;e=kk[lab].astype(np.uint8)
    # 字のかたまり（横か縦にまっすぐ短い帯）を除く
    e=cv2.morphologyEx(e,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)))
    e=cv2.morphologyEx(e,cv2.MORPH_OPEN,np.ones((2,2)))
    n,lab,st,_=cv2.connectedComponentsWithStats(e,8);d=np.hypot(st[:,2],st[:,3]);kk=d>95;kk[0]=0;return kk[lab].astype(np.uint8)
if __name__=='__main__':
    o=[]
    for f in sorted(glob.glob('gsi/tokyo?.jpg'))+['gsi/yokohama0.jpg']: o.append(green(f)*255)
    cv2.imwrite('v.jpg',cv2.resize(np.vstack([np.hstack(o[:2]),np.hstack(o[2:])]),None,fx=.6,fy=.6,interpolation=cv2.INTER_AREA))
