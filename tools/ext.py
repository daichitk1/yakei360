import sys,tarfile,zstandard,os
c=sys.argv[1];out=f'/home/claude/plateau/x/{c}';os.makedirs(out,exist_ok=True)
with open(f'/home/claude/plateau/{c}.tar.zst','rb') as f:
    with tarfile.open(fileobj=zstandard.ZstdDecompressor().stream_reader(f),mode='r|') as t:
        t.extractall(out,filter='data')
