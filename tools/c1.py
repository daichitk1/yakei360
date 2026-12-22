# 建物の台帳：形・高さ・用途・にぎわい → c1_{city}.pkl
import sys,json,glob,pickle,numpy as np,cv2,shapely,pyarrow.parquet as pq,time
from pyproj import Transformer
from lib import O
T0=time.time();c=sys.argv[1];ox,oy=O[c];T=Transformer.from_crs(4326,6677,always_xy=True)
def loc(lon,lat): a=T.transform(lon,lat);return a[0]-ox,-(a[1]-oy)
z=np.load(f'b_{c}_ras.npz');X0,X1,Z0,Z1,m=z['box']
def kind(du,us,zo,area,h,k):
    du=du or ''
    if '独立住宅' in du: return 1
    if '集合住宅' in du: return 2
    if '事務所' in du: return 0
    if any(s in du for s in('商業','住商併用','興行')): return 3
    if any(s in du for s in('宿泊','遊興')): return 4
    if any(s in du for s in('官公庁','教育','厚生')): return 5
    if any(s in du for s in('工場','倉庫','供給','住居併用工場','専用工場')): return 6
    if '宗教' in du or '公園' in du or '屋外' in du or '未利用' in du or '道路' in du: return 7
    if c=='tokyo' and (du=='不明' or du.isdigit()):
        r=(k*2654435761%2**32)/2**32
        return (0 if r<.5 else 2) if h>25 else 1 if h<11 and area<200 else (2 if r<.6 else 3 if r<.85 else 6)
    if us=='residential': return 1 if h<11 and area<220 else 2
    if us=='commercial': return 0 if h>30 else 3
    if us in('public','educational'): return 5
    if us=='industrial': return 6
    if us=='other' or du: return 6 if area>600 and h<16 else 5
    zo=zo or '';r=(k*2654435761%2**32)/2**32      # 横浜は用途の記録がないため、用途地域と規模から推定
    if '商業地域' in zo and '近隣' not in zo: return (0 if r<.55 else 2 if r<.75 else 3 if r<.92 else 4) if h>20 else (3 if r<.6 else 2)
    if '工業専用' in zo or '準工' in zo or '工業地域' in zo: return 6 if area>350 or r<.3 else (2 if h>12 else 1)
    if '近隣商業' in zo: return 2 if h>14 else (3 if r<.45 else 1)
    if zo: return 1 if h<11 and area<220 else (2 if r<.88 else 5)
    return 6 if area>700 else 1
fs=sorted(glob.glob('/home/claude/plateau/x/14100/*.parquet' if c=='yokohama' else '/home/claude/plateau/x/13*/buildings.parquet'))
G=[None];K=[0];H=[0.];FL=[0];NM={};k=1
for f in fs:
    for b in pq.ParquetFile(f).iter_batches(60000,columns=['geometry','height','usage','centroid_lon','centroid_lat','zoning_use','floors_above','buildingDetailAttribute','name']):
        x,y=loc(b['centroid_lon'].to_numpy(),b['centroid_lat'].to_numpy());ok=np.nonzero((x>X0+20)&(x<X1-20)&(y>Z0+20)&(y<Z1-20))[0]
        if not len(ok): continue
        t=b.take(ok);hh=t['height'].to_numpy(zero_copy_only=False);g=shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False));g=shapely.transform(g,lambda q:np.column_stack(loc(q[:,0],q[:,1])));ar=shapely.area(g)
        us=t['usage'].to_pylist();zo=t['zoning_use'].to_pylist();fl=t['floors_above'].to_pylist();da=t['buildingDetailAttribute'].to_pylist();nm=t['name'].to_pylist()
        for i in range(len(ok)):
            h=float(hh[i]) if hh[i]==hh[i] else 6.
            if h<=0 or h>700: h=6.
            if c=='yokohama' and h>250 and x[ok[i]]<-900: h=158.
            d=''
            if da[i] and 'detailedUsage' in da[i]:
                try: d=json.loads(da[i])[0].get('detailedUsage','')
                except Exception: pass
            G.append(g[i]);H.append(h);K.append(kind(d,us[i],zo[i],ar[i],h,k));FL.append(fl[i] or 0)
            if nm[i]: NM[k]=nm[i]
            k+=1
print(c,k,'vs',len(z['hs']),round(time.time()-T0));K=np.array(K,np.uint8);H=np.array(H,np.float32);assert k==len(z['hs'])
G=np.array(G,dtype=object);ar=shapely.area(G);ar=np.nan_to_num(ar);print('kinds',np.bincount(K[1:]))
pickle.dump(dict(K=K,H=H,F=np.array(FL,np.int16),A=ar.astype(np.float32),N=NM),open(f'c1_{c}.pkl','wb'),4);pickle.dump(G,open(f'c1_{c}_g.pkl','wb'),4);print('done',round(time.time()-T0))
