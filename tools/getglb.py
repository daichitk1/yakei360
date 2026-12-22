import json,sys,subprocess,hashlib,os,zipfile
A={a['name']:a for a in json.load(open('/home/claude/src/relman.json'))['assets']}
for n in sys.argv[1:]:
    a=A[n];f='/home/claude/glb/'+n
    if not os.path.exists(f):
        subprocess.run(['curl','-sS','-L','--retry','3','-o',f,'https://github.com/yukkygtr-blip/plateau-city-glb/releases/download/data-v1/'+n],check=True)
        h=hashlib.sha256()
        with open(f,'rb') as fh:
            for b in iter(lambda:fh.read(1<<20),b''):h.update(b)
        assert h.hexdigest()==a['sha256'],n
    print(n,os.path.getsize(f)//10**6,'MB ok',[(i.filename,i.file_size) for i in zipfile.ZipFile(f).infolist()[:3]],flush=True)
