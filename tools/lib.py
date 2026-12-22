import zipfile,struct,json,numpy as np,glob,re
O={'yokohama':(-17500.,-60800.),'tokyo':(-7000.,-37000.)}
RW={'yokohama':(-6000,7000,-6000,6000,2.0),'tokyo':(-12000,14000,-13000,13000,4.0)}
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
def acc(j,b,i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];t=CT[a['componentType']]
    o=v.get('byteOffset',0)+a.get('byteOffset',0);s=v.get('byteStride');w=n*np.dtype(t).itemsize
    if s and s!=w:
        r=np.frombuffer(b,np.uint8,count=s*(a['count']-1)+w,offset=o)
        r=np.lib.stride_tricks.as_strided(r,(a['count'],w),(s,1)).copy().view(t).reshape(-1,n)
    else: r=np.frombuffer(b,t,count=a['count']*n,offset=o).reshape(-1,n)
    return r
def tiles(city):
    for f in sorted(glob.glob(f'/home/claude/glb/engine-{city}*.zip')):
        z=zipfile.ZipFile(f)
        for i in z.infolist():
            if i.filename.endswith('.glb'): yield re.search(r'(\d{8})',i.filename).group(1),z,i
def load(city,z,i,only=None):
    b=z.read(i);n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);bb=b[20+n+8:]
    e,no=j['nodes'][0]['extras']['origin_east_north_m'];ox,oy=O[city];off=np.array([e-ox,0,-(no-oy)],np.float32);r={}
    for nd in j['nodes'][1:]:
        if only and nd['name'] not in only: continue
        L=[]
        for p in j['meshes'][nd['mesh']]['primitives']:
            P=acc(j,bb,p['attributes']['POSITION']).astype(np.float32)+off
            I=acc(j,bb,p['indices'])[:,0].astype(np.int64) if 'indices' in p else np.arange(len(P))
            L.append(P[I].reshape(-1,3,3))
        r[nd['name']]=np.concatenate(L)
    return r
