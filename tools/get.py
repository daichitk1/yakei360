import json,sys,subprocess,hashlib,os
d={c['city_code']:c for c in json.load(open('/home/claude/src/dist.json'))['cities']}
for c in sys.argv[1:]:
    u=d[c];f=f'/home/claude/plateau/{c}.tar.zst'
    if not os.path.exists(f):
        subprocess.run(['curl','-sS','-L','--retry','3','-o',f+'.p',u['bundle_url']],check=True)
        h=hashlib.sha256()
        with open(f+'.p','rb') as fh:
            for b in iter(lambda:fh.read(1<<20),b''):h.update(b)
        assert h.hexdigest()==u['sha256'],c
        os.rename(f+'.p',f)
    print(c,u['city_name'],os.path.getsize(f)//10**6,'MB ok',flush=True)
