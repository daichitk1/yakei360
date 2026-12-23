# 公開用のまとまりを dist/ に作る。データは一般公開でも配れるよう base64 の JSON にする
import os,glob,json,base64,shutil
A='app';D='dist';os.makedirs(D+'/data',exist_ok=True)
import subprocess,re
h=open(A+'/index.html').read();h=re.sub(r'<script type="importmap">.*?</script>\n','',h);open(D+'/index.html','w').write(h)
shutil.copy(A+'/licenses.txt',D+'/licenses.txt')
for f in os.listdir(D):
    if f.endswith('.js'): os.remove(f'{D}/{f}')
subprocess.run(['node_modules/.bin/esbuild',A+'/app.js','--bundle','--minify','--format=esm','--target=es2022','--legal-comments=none','--alias:three/addons=three/examples/jsm','--outfile='+D+'/app.js','--log-level=warning'],check=True,env={**os.environ,'NODE_PATH':os.path.abspath('node_modules')})
print('js',os.path.getsize(D+'/app.js')//1000,'KB')
# 眺めのデータは、足もとの地形・水ぎわ・木だけを配る（遠くの建物は街のデータを使う）
import gzip,struct
KEEP=('g0h','g0t','rl','tr')
def slim(b):
    if b[:2]==b'\x1f\x8b': b=gzip.decompress(b)
    n=struct.unpack('<I',b[:4])[0];h=json.loads(b[4:4+n]);o=4+n;T={'i2':2,'u1':1,'u2':2,'u4':4};m={};out=b''
    for k in KEEP:
        if k not in h['m']: continue
        e=h['m'][k];w=T[e[2]] if len(e)==3 else 1;d=b[o+e[0]:o+e[0]+e[1]*w];m[k]=[len(out),*e[1:]];out+=d+bytes(-len(d)%4)
    j=json.dumps({'eye':h['eye'],'q':{'g0':h['q']['g0']},'m':m},separators=(',',':')).encode();j+=b' '*(-(4+len(j))%4)
    return gzip.compress(struct.pack('<I',len(j))+j+out,9,mtime=0)
size={}
for f in glob.glob(A+'/data/*.bin'):
    if 'map-' in f: continue
    k=os.path.basename(f)[:-4];d=open(f,'rb').read();s=base64.b64encode(d if re.match('sky-|photo-|facade',k) else slim(d)).decode();open(f'{D}/data/{k}.json','w').write('"'+s+'"');size[k]=len(s)+2
for c in ('yokohama','tokyo'):
    d=json.load(open(f'{A}/data/{c}.json'))
    for k in d: d[k]['b']=size[k]
    json.dump(d,open(f'{D}/data/{c}.json','w'),ensure_ascii=False,separators=(',',':'))
fs=[p[len(D)+1:] for p in sorted(glob.glob(D+'/*.*')+glob.glob(D+'/data/*'))]
print(len(fs),'files',sum(os.path.getsize(f'{D}/{p}') for p in fs)//1000000,'MB',{k:size[k]//1000 for k in size if 'sky' in k})
