# 公開用のまとまりを dist/ に作る。データは一般公開でも配れるよう base64 の JSON にする
import os,glob,json,base64,shutil
A='app';D='dist';os.makedirs(D+'/data',exist_ok=True)
import subprocess,re
h=open(A+'/index.html').read();h=re.sub(r'<script type="importmap">.*?</script>\n','',h);open(D+'/index.html','w').write(h)
for f in os.listdir(D):
    if f.endswith('.js'): os.remove(f'{D}/{f}')
subprocess.run(['node_modules/.bin/esbuild',A+'/app.js','--bundle','--minify','--format=esm','--target=es2022','--legal-comments=none','--alias:three/addons=three/examples/jsm','--outfile='+D+'/app.js','--log-level=warning'],check=True,env={**os.environ,'NODE_PATH':os.path.abspath('node_modules')})
print('js',os.path.getsize(D+'/app.js')//1000,'KB')
size={}
for f in glob.glob(A+'/data/*.bin'):
    if 'map-' in f: continue
    k=os.path.basename(f)[:-4];s=base64.b64encode(open(f,'rb').read()).decode();open(f'{D}/data/{k}.json','w').write('"'+s+'"');size[k]=len(s)+2
for c in ('yokohama','tokyo'):
    d=json.load(open(f'{A}/data/{c}.json'))
    for k in d: d[k]['b']=size[k]
    json.dump(d,open(f'{D}/data/{c}.json','w'),ensure_ascii=False,separators=(',',':'))
fs=[p[len(D)+1:] for p in sorted(glob.glob(D+'/*.*')+glob.glob(D+'/data/*'))]
print(len(fs),'files',sum(os.path.getsize(f'{D}/{p}') for p in fs)//1000000,'MB',{k:size[k]//1000 for k in size if 'sky' in k})
