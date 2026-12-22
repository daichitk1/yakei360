# 全タイルを1つの配列へ。層ごとに保存
import sys;sys.path.insert(0,'/home/claude')
from lib import *
for c in('yokohama','tokyo'):
    D={}
    for k,z,i in tiles(c):
        for n,v in load(c,z,i).items():
            v=v.reshape(-1,9)
            if c=='tokyo':
                ctr=v[:,[0,2]]; ok=(ctr[:,0]>-9500)&(ctr[:,0]<9500)&(ctr[:,1]>-10500)&(ctr[:,1]<10500); v=v[ok]
            if len(v): D.setdefault(n,[]).append(v)
    for n,v in D.items():
        a=np.concatenate(v).astype(np.float32);np.save(f'/home/claude/glb/{c}_{n}.npy',a);print(c,n,a.shape,flush=True)
