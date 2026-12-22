import zipfile,struct,json,sys
z=zipfile.ZipFile(sys.argv[1])
for i in [i for i in z.infolist() if i.filename.endswith('.glb') and any(s in i.filename for s in sys.argv[2:])]:
    b=z.read(i);n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n])
    print(i.filename,len(b),j.get('extensionsUsed'))
    for nd in j['nodes'][:14]:
        m=nd.get('mesh');pr=j['meshes'][m]['primitives'] if m is not None else []
        print('  ',{k:v for k,v in nd.items() if k!='children'},[(p['attributes'].keys().__len__(),list(p['attributes']),j['accessors'][p['indices']]['count']//3 if 'indices' in p else None,j['accessors'][p['attributes']['POSITION']].get('min'),j['accessors'][p['attributes']['POSITION']].get('max')) for p in pr[:2]],len(pr))
    print('  extras',str(j.get('asset'))[:200], str(j.get('scenes'))[:200])
