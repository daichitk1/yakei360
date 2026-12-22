# 屋上と屋上設備の部品
import sys;sys.argv=['x']
exec(open('/home/claude/yonagi/mods.py').read().split("cam=bpy.data.cameras")[0])
mat('mem',(.36,.36,.35),.8,'w',noise=.35);mat('mem2',(.22,.30,.25),.7,'w',noise=.35);mat('seam',(.27,.27,.26),.8,'w');mat('pipe',(.62,.62,.60),.5,'f',noise=.2);mat('rust',(.25,.13,.07),.8,'f',noise=.3);mat('frp',(.66,.67,.62),.5,'f',noise=.12);mat('pan',(.02,.03,.07),.15,'f')
def tile(k):
    r=random.Random(k+5);b=MB();w=12;m='mem' if k==0 else 'mem2'
    b.q([(0,0,0),(w,0,0),(w,w,0),(0,w,0)],m)
    for q in range(1,12): b.b(0,q-.012,0,w,q+.012,.004,'seam') if k==0 else b.b(q-.012,0,0,q+.012,w,.004,'seam')
    for _ in range(4):
        x,y=r.uniform(1,11),r.uniform(1,11);z=.18
        if r.random()<.5: b.cy((x,0,z),(x,w,z),.045,'pipe',8);[b.b(x-.12,q,0,x+.12,q+.12,.14,'slab') for q in range(0,12,2)]
        else: b.cy((0,y,z),(w,y,z),.045,'pipe',8);[b.b(q,y-.12,0,q+.12,y+.12,.14,'slab') for q in range(0,12,2)]
    for _ in range(3): x,y=r.uniform(1,10),r.uniform(1,10);b.b(x,y,0,x+r.uniform(.8,2),y+r.uniform(.6,1.4),.10,'slab')
    for _ in range(5): x,y=r.uniform(.5,11),r.uniform(.5,11);b.cy((x,y,0),(x,y,.35),.09,'pipe',12);b.cy((x,y,.33),(x,y,.40),.16,'pipe',12)
    x,y=r.uniform(2,9),r.uniform(2,9);b.b(x,0,.10,x+.32,w,.22,'metal');[b.b(x,q*.5,.2,x+.32,q*.5+.04,.23,'dk') for q in range(24)];b.b(8.3 if k==0 else 2.2,3.1,0,9.1 if k==0 else 3.0,3.9,.28,'ac')
    return b,w,w
def side(k):
    r=random.Random(k+50);b=MB();w=h=3.
    if k==0: # 室外機の列
        b.b(0,0,0,w,.3,h,'ac')
        for x in(.08,1.54):
            b.b(x,-.02,.15,x+1.38,0,2.9,'frw')
            for z in(.85,2.15): b.cy((x+.69,-.03,z),(x+.69,.02,z),.56,'dk',36);[b.cy((x+.69,-.04,z-q*.07),(x+.69,-.03,z-q*.07),.01,'ac',6) for q in range(1)];[b.b(x+.13,-.05,z-.52+q*.085,x+1.25,-.035,z-.52+q*.085+.016,'ac') for q in range(13)]
    elif k==1: # ルーバー
        b.b(0,.1,0,w,.3,h,'dk');[b.b(.06,-.02+(q%1),.08+q*.15,2.94,.08,.08+q*.15+.09,'ac') for q in range(19)];[b.b(x,-.05,0,x+.08,.1,h,'frw') for x in(0,1.0,1.96,2.92)]
    elif k==2: # 受水槽
        b.b(0,.05,0,w,.3,h,'frp')
        for i in range(3):
            for j in range(3): b.b(i+.04,-.02,j+.04,i+.96,.06,j+.96,'frp');b.sp((i+.5,.10,j+.5),.30,'frp',1,16)
        b.cy((.5,-.12,0),(.5,-.12,h),.06,'pipe',10);[b.b(2.2,-.15,q*.3+.1,2.65,-.12,q*.3+.14,'metal') for q in range(10)];b.cy((2.2,-.13,0),(2.2,-.13,h),.02,'metal',6);b.cy((2.65,-.13,0),(2.65,-.13,h),.02,'metal',6)
    elif k==3: # 階段室
        b.b(0,0,0,w,.3,h,'wall');b.b(1.0,-.03,0,2.0,0,2.1,'ac');b.b(1.82,-.07,1.0,1.90,-.02,1.12,'metal');b.b(.95,-.35,2.25,2.05,0,2.32,'slab');b.b(1.35,-.10,2.42,1.65,0,2.55,'white');b.cy((2.75,-.07,0),(2.75,-.07,h),.05,'pipe',8);b.b(.2,-.02,1.4,.7,0,1.9,'dk')
    elif k==7: # 機械室
        b.b(0,0,0,w,.3,h,'wall2');b.b(.3,-.03,.8,1.7,0,2.2,'dk');[b.b(.33,-.05,.85+q*.12,1.67,0,.85+q*.12+.06,'ac') for q in range(11)];[b.b(2.2,-.15,q*.3+.1,2.65,-.12,q*.3+.13,'rust') for q in range(10)];b.b(1.9,-.05,.3,2.1,0,.8,'ac')
    return b,w,h
def topf(k):
    b=MB();w=3.
    if k==4:
        b.b(0,0,-.5,w,w,0,'ac')
        for x in(.75,2.25):
            for y in(.75,2.25): b.cy((x,y,-.01),(x,y,.02),.60,'dk',36);[b.b(x-.58,y-.55+q*.11,.03,x+.58,y-.55+q*.11+.018,.045,'ac') for q in range(11)];b.cy((x,y,.02),(x,y,.06),.13,'ac',16)
    elif k==5:
        b.b(0,0,-.5,w,w,0,'frw');b.cy((1.5,1.5,-.01),(1.5,1.5,.03),1.25,'dk',48);[b.b(.3,.3+q*.16,.05,2.7,.3+q*.16+.02,.07,'ac') for q in range(15)];b.cy((1.5,1.5,.03),(1.5,1.5,.1),.28,'ac',20)
    else:
        b.b(0,0,-.5,w,w,0,'slab');b.b(0,0,0,w,.12,.12,'wall');b.b(0,w-.12,0,w,w,.12,'wall');b.b(0,0,0,.12,w,.12,'wall');b.b(w-.12,0,0,w,w,.12,'wall');b.b(.6,.8,0,1.3,1.5,.15,'pipe');b.cy((2.2,2,0),(2.2,2,.5),.1,'pipe',12)
    return b,w,w
cam=bpy.data.cameras.new('c');cam.type='ORTHO';co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;cam.sensor_fit='HORIZONTAL'
BG.inputs[0].default_value=(1,1,1,1);BG.inputs[1].default_value=1.;C.samples=40
for nm,n in [('r0',1024),('r1',1024)]+[(f's{k}',512) for k in range(8)]:
    k=int(nm[1]);tp=nm[0]=='r' or k in(4,5,6);b,w,h=(tile(k) if nm[0]=='r' else topf(k) if tp else side(k));o=b.obj('m');me=o.data;cam.ortho_scale=w;S.render.resolution_x=S.render.resolution_y=n;ob=[o]
    if tp: co.location=(w/2,h/2,30);co.rotation_euler=(0,0,0)
    else: co.location=(w/2,-30,h/2);co.rotation_euler=(math.radians(90),0,0)
    if nm[0]=='r':
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                if dx or dy: q=bpy.data.objects.new('m',me);q.location=(dx*w,dy*w,0);S.collection.objects.link(q);ob.append(q)
    S.render.filepath=f'{OUT}/{nm}.exr';bpy.ops.render.render(write_still=True)
    for q in ob: bpy.data.objects.remove(q)
    print('roof',nm,flush=True)
