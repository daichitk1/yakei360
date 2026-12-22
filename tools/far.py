# 関東の遠い街明かり：駅の密度と海岸線から（地形と海岸は Natural Earth、駅は station_database）
import json,numpy as np,cv2,io,gzip,struct,sys
from pyproj import Transformer
from PIL import Image
from c3pack import save
T=Transformer.from_crs(4326,6677,always_xy=True)
cx,cy=-12000.,-45000.;R=110000.;N=2200;d=2*R/N # 中心は東京と横浜の間
topo=json.load(open('atl/node_modules/world-atlas/land-10m.json'));sc,tr=topo['transform']['scale'],topo['transform']['translate']
arcs=[np.cumsum(np.array(a),0)*sc+tr for a in topo['arcs']]
land=np.zeros((N,N),np.uint8);geo=topo['objects']['land'];gs=geo.get('geometries',[geo])
px=lambda q:np.column_stack([(q[:,0]-cx+R)/d,(R-(q[:,1]-cy))/d])
for ge in gs:
    for poly in(ge['arcs'] if ge['type']=='MultiPolygon' else [ge['arcs']]):
        for ri,ring in enumerate(poly):
            q=np.concatenate([arcs[i] if i>=0 else arcs[~i][::-1] for i in ring])
            if q[:,0].min()>142 or q[:,0].max()<138 or q[:,1].min()>38 or q[:,1].max()<33.5: continue
            q=q[(q[:,0]>132)&(q[:,0]<147)&(q[:,1]>30)&(q[:,1]<44)]
            if len(q)<3: continue
            x,y=T.transform(q[:,0],q[:,1]);cv2.fillPoly(land,[np.round(px(np.column_stack([x,y]))*16).astype(np.int32)],1 if ri==0 else 0,shift=4)
import csv;s=np.array([(float(r['lng']),float(r['lat'])) for r in csv.DictReader(open('st/db/src/station.csv')) if r.get('closed','0') in('0','false','False') and 138<float(r['lng'])<142 and 34<float(r['lat'])<37.2]);print(len(s));x,y=T.transform(s[:,0],s[:,1]);p=px(np.column_stack([x,y]));ok=(p>2).all(1)&(p<N-2).all(1);p=p[ok]
k=np.zeros((N,N),np.float32);np.add.at(k,(p[:,1].astype(int),p[:,0].astype(int)),1)
D=cv2.GaussianBlur(k,(0,0),900/d)*1.+cv2.GaussianBlur(k,(0,0),2600/d)*2.6+cv2.GaussianBlur(k,(0,0),7000/d)*1.4
# 路線沿いは連なる
for f in __import__('glob').glob('st/db/out/main/polyline/*.json'):
    for ft in json.load(open(f))['features']:
        a=np.array(ft['geometry']['coordinates'],float)
        if ft['geometry']['type']!='LineString' or len(a)<2 or a[0,0]<138 or a[0,0]>141.5 or a[0,1]<34.4 or a[0,1]>37: continue
        x,y=T.transform(a[:,0],a[:,1]);cv2.polylines(k,[np.round(px(np.column_stack([x,y]))).astype(np.int32)],False,.25)
rl=cv2.GaussianBlur((k>0).astype(np.float32),(0,0),350/d);D=(D/np.percentile(D[land>0],99.5)).clip(0,1);D=np.maximum(D,0)**.8*(.75+.6*rl)*land
rng=np.random.default_rng(4);nz=cv2.GaussianBlur(rng.random((N,N)).astype(np.float32),(0,0),6);nz=(nz-nz.mean())/nz.std();D*=np.clip(1+.38*nz,.15,2.2)
n=260000;yy,xx=np.mgrid[0:N,0:N];rr=np.hypot(xx-N/2,yy-N/2)*d;w=((D+.0008*land)*(1+3.5*np.exp(-(rr/17000)**2)+1.2*np.exp(-(rr/34000)**2))).ravel();w/=w.sum();c=rng.choice(N*N,n,p=w);i,j=np.divmod(c,N);X=cx-R+(j+rng.random(n))*d;Y=cy+R-(i+rng.random(n))*d
# 道なりに並ぶよう、向きの揃った格子へ寄せる
an=nz[i,j]*.35+(np.floor(X/2600)*1.7+np.floor(Y/2600)*2.3);u=X*np.cos(an)+Y*np.sin(an);v=-X*np.sin(an)+Y*np.cos(an);h=rng.random(n)<.5;u=np.where(h,np.round(u/120)*120,u);v=np.where(~h,np.round(v/120)*120,v);X=u*np.cos(an)-v*np.sin(an);Y=u*np.sin(an)+v*np.cos(an)
o=rng.permutation(n);q=rng.random(n);col=np.where(q<.20,0,np.where(q<.40,1,np.where(q<.68,2,3)));I=(.35+1.5*rng.random(n)**3)
fp=np.column_stack([(X-cx)/4,(Y-cy)/4]).round().clip(-32767,32767).astype(np.int16)[o];fc=np.column_stack([col,I*100]).clip(0,255).astype(np.uint8)[o]
g=cv2.resize(cv2.GaussianBlur(D,(0,0),2.5),(1024,1024),interpolation=cv2.INTER_AREA);l2=cv2.resize(land*255,(1024,1024),interpolation=cv2.INTER_AREA);t=np.dstack([np.sqrt(g.clip(0,1))*255,l2,l2*0]).astype(np.uint8);b=io.BytesIO();Image.fromarray(t).save(b,'WEBP',quality=80)
save('sky-far',dict(fp=fp,fc=fc,t=b.getvalue()),c=[cx,cy],R=R,O={k:list(v) for k,v in __import__('lib').O.items()});cv2.imwrite('far.png',cv2.resize((np.sqrt(D/D.max())*255).astype(np.uint8),(800,800),interpolation=cv2.INTER_AREA))
