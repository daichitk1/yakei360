from ras import *
import pyarrow.parquet as pq,glob
for c,b in(('yokohama',(-3000,3500,-3500,3500)),('tokyo',(-9000,9000,-9500,9500))):
    for n in('buildings_lod1','buildings_lod2'):
        t=L(c,n);h=np.array(t[:,1::3]).max(1);k=np.nonzero(h>230)[0]
        if len(k):
            p=t[k].reshape(-1,3);q=np.round(p[:,[0,2]]/80).astype(int);u,i=np.unique(q,axis=0,return_index=True);print(c,n,[(int(a*80),int(z*80),round(float(p[(q==(a,z)).all(1),1].max()))) for a,z in u][:40])
import json
names=[]
for f in sorted(glob.glob('/home/claude/plateau/x/*/buildings.parquet')):
    t=pq.read_table(f,columns=['name','measuredHeight','centroid_lon','centroid_lat','storeysAboveGround','usage']).to_pandas()
    t=t[t.measuredHeight>150]; print(f.split('/')[-2],len(t),[(str(r[1]['name'])[:24],r[1]['measuredHeight'],round(r[1].centroid_lon,4),round(r[1].centroid_lat,4)) for r in t.sort_values('measuredHeight',ascending=False).head(12).iterrows()])
