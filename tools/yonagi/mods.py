# 壁の部品を立体で作り、光を計算して画像にする。 python3 mods.py [行...]
import bpy,math,random,sys,os,time
from mathutils import Vector
D='/home/claude/yonagi';OUT=D+'/cells';os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';C=S.cycles;C.device='CPU';C.samples=72;C.use_denoising=True;C.denoiser='OPENIMAGEDENOISE';C.use_adaptive_sampling=True;C.adaptive_threshold=.03;C.max_bounces=7;C.transparent_max_bounces=12;C.caustics_reflective=False;C.caustics_refractive=False;S.render.threads_mode='AUTO';S.render.use_persistent_data=False
S.view_settings.view_transform='Raw';S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='16'
W=bpy.data.worlds.new('w');S.world=W;W.use_nodes=True;BG=W.node_tree.nodes['Background']
M={};LAMPS=[]
def mat(n,col=(.5,.5,.5),rough=.7,kind='n',emit=None,st=0,metal=0,noise=0):
    if n in M: return n
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;m['k']=kind
    if noise:
        z=t.nodes.new('ShaderNodeTexNoise');z.inputs['Scale'].default_value=2.2;z.inputs['Detail'].default_value=8;g=t.nodes.new('ShaderNodeMapRange');g.inputs['To Min'].default_value=1-noise;g.inputs['To Max'].default_value=1+noise*.4;mx=t.nodes.new('ShaderNodeVectorMath');mx.operation='SCALE';mx.inputs[0].default_value=col;t.links.new(z.outputs[0],g.inputs[0]);t.links.new(g.outputs[0],mx.inputs['Scale']);t.links.new(mx.outputs[0],b.inputs['Base Color'])
    if emit: b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=0;LAMPS.append((b,st))
    if kind=='g':
        o=t.nodes['Material Output'];tr=t.nodes.new('ShaderNodeBsdfTransparent');gl=t.nodes.new('ShaderNodeBsdfGlossy');gl.inputs['Roughness'].default_value=.02;fr=t.nodes.new('ShaderNodeFresnel');mx=t.nodes.new('ShaderNodeMixShader');tr.inputs[0].default_value=(*col,1);t.links.new(fr.outputs[0],mx.inputs[0]);t.links.new(tr.outputs[0],mx.inputs[1]);t.links.new(gl.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o.inputs[0])
    if kind=='c': # カーテン・障子：後ろの光を通す
        o=t.nodes['Material Output'];a=t.nodes.new('ShaderNodeBsdfTranslucent');a.inputs[0].default_value=(*col,1);mx=t.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.55;t.links.new(b.outputs[0],mx.inputs[1]);t.links.new(a.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],o.inputs[0])
    M[n]=m;return n
def img(n,f,st=0,kind='n',trans=0):
    if n in M: return n
    mat(n,kind=kind);t=M[n].node_tree;b=t.nodes['Principled BSDF'];i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{D}/tex/{f}.png',check_existing=True);t.links.new(i.outputs[0],b.inputs['Base Color'])
    if st: t.links.new(i.outputs[0],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=0;LAMPS.append((b,st))
    return n
class MB:
    def __init__(s): s.v=[];s.f=[];s.m=[];s.uv=[];s.n=[]
    def q(s,p,m,uv=((0,0),(1,0),(1,1),(0,1))):
        i=len(s.v);s.v+=[tuple(a) for a in p];s.f.append(tuple(range(i,i+len(p))));s.m.append(m);s.uv.append([uv[k%len(uv)] for k in range(len(p))])
    def b(s,x0,y0,z0,x1,y1,z1,m):
        p=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
        for a in((0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)): s.q([p[k] for k in a],m)
    def cy(s,a,b,r,m,n=12,r2=None):
        a=Vector(a);b=Vector(b);d=(b-a).normalized();u=d.orthogonal().normalized();w=d.cross(u);r2=r if r2 is None else r2;A=[a+(u*math.cos(k/n*6.2832)+w*math.sin(k/n*6.2832))*r for k in range(n)];B=[b+(u*math.cos(k/n*6.2832)+w*math.sin(k/n*6.2832))*r2 for k in range(n)]
        for k in range(n): j=(k+1)%n;s.q([A[k],A[j],B[j],B[k]],m,((k/n,0),((k+1)/n,0),((k+1)/n,1),(k/n,1)))
        s.q(A[::-1],m);s.q(B,m)
    def sp(s,c,r,m,sz=1,n=10):
        for i in range(n//2):
            a0,a1=[math.pi*(k/(n//2)-.5) for k in(i,i+1)]
            for k in range(n):
                t0,t1=k/n*6.2832,(k+1)/n*6.2832;P=lambda a,t:(c[0]+r*math.cos(a)*math.cos(t),c[1]+r*math.cos(a)*math.sin(t),c[2]+r*sz*math.sin(a));s.q([P(a0,t0),P(a0,t1),P(a1,t1),P(a1,t0)],m,((k/n,i/(n//2)),((k+1)/n,i/(n//2)),((k+1)/n,(i+1)/(n//2)),(k/n,(i+1)/(n//2))))
    def curtain(s,x0,x1,z0,z1,y,m,am=.045):
        n=max(6,int((x1-x0)/.035));P=[(x0+(x1-x0)*k/n,y+am*math.sin(k*1.05)+.012*math.sin(k*.37+x0*9)) for k in range(n+1)]
        for k in range(n): s.q([(*P[k],z0),(*P[k+1],z0),(*P[k+1],z1),(*P[k],z1)],m)
    def obj(s,n='o'):
        me=bpy.data.meshes.new(n);me.from_pydata(s.v,[],s.f);ns=list(dict.fromkeys(s.m));[me.materials.append(M[k]) for k in ns];ix={k:i for i,k in enumerate(ns)};me.polygons.foreach_set('material_index',[ix[k] for k in s.m]);u=me.uv_layers.new();u.data.foreach_set('uv',[c for f in s.uv for p in f for c in p]);me.update();o=bpy.data.objects.new(n,me);S.collection.objects.link(o);return o
# 素材
mat('wall',(.62,.61,.59),.85,'w',noise=.16);mat('wall2',(.50,.49,.47),.85,'w',noise=.2);mat('slab',(.66,.65,.63),.85,'w',noise=.22);mat('fr',(.09,.09,.10),.4,'f',metal=.4);mat('frw',(.62,.63,.64),.4,'f',metal=.5);mat('ac',(.70,.70,.67),.6,'f',noise=.2);mat('dk',(.03,.03,.035),.6,'f');mat('gl',(.90,.94,.93),kind='g');mat('frost',(.75,.80,.80),.5,'c')
mat('cream',(.62,.55,.44),.9,'i');mat('white',(.75,.75,.73),.9,'i');mat('floor',(.28,.18,.10),.5,'i');mat('carpet',(.16,.17,.20),.9,'i');mat('wood',(.30,.17,.08),.5,'i');mat('metal',(.5,.52,.55),.35,'f',metal=.8);mat('green',(.05,.13,.04),.7,'i');mat('skin',(.45,.30,.22),.6,'i');mat('hair',(.02,.016,.014),.6,'i')
for k,c in enumerate([(.75,.70,.60),(.72,.60,.42),(.55,.30,.20),(.30,.38,.45),(.80,.80,.78),(.35,.42,.30),(.70,.45,.40)]): mat(f'cu{k}',c,.9,'c')
for k,c in enumerate([(.65,.08,.06),(.08,.20,.55),(.10,.40,.18),(.80,.60,.08),(.75,.75,.75),(.12,.12,.14),(.75,.30,.08),(.35,.20,.45),(.65,.45,.35),(.10,.45,.55)]): mat(f'p{k}',c,.6,'i')
mat('Lw',(1,1,1),emit=(1,.97,.90),st=9,kind='i');mat('Lc',(1,1,1),emit=(.90,.97,1),st=9,kind='i');mat('Ly',(1,1,1),emit=(1,.72,.42),st=11,kind='i');mat('Lo',(1,1,1),emit=(1,.56,.25),st=16,kind='i');mat('TV',(.1,.1,.1),emit=(.35,.55,1),st=5,kind='i');mat('PC',(.1,.1,.1),emit=(.7,.85,1),st=2.2,kind='i');mat('EX',(1,1,1),emit=(.15,1,.45),st=4,kind='i')
def man(b,x,y,z,r,sit=False,h=1.68):
    c=f'p{r.randrange(10)}';hz=z+(h if not sit else 1.22);b.cy((x,y,hz-.62),(x,y,hz-.25),.17,c,10,.20);b.sp((x,y,hz-.10),.105,'skin',1.2);b.sp((x,y+.02,hz-.06),.115,'hair',1.1)
    for g in(-1,1):
        b.cy((x+g*.20,y,hz-.30),(x+g*.23,y-.10,hz-.72),.05,c,8)
        if not sit: b.cy((x+g*.09,y,hz-.62),(x+g*.09,y,z),.085,'p5',8)
def room(b,x0,x1,z0,z1,d,wm,fm,lamp,r,y0=.12):
    b.q([(x0,y0,z0),(x1,y0,z0),(x1,d,z0),(x0,d,z0)],fm);b.q([(x0,d,z1),(x1,d,z1),(x1,y0,z1),(x0,y0,z1)],'white');b.q([(x0,d,z0),(x1,d,z0),(x1,d,z1),(x0,d,z1)],wm);b.q([(x0,y0,z0),(x0,d,z0),(x0,d,z1),(x0,y0,z1)],wm);b.q([(x1,d,z0),(x1,y0,z0),(x1,y0,z1),(x1,d,z1)],wm)
def wallhole(b,w,h,hs,m='wall',y=0,t=.16):
    # hs: 穴 (x0,z0,x1,z1) を左から
    x=0
    for(a,z0,c,z1) in hs:
        if a>x: b.b(x,y,0,a,y+t,h,m)
        if z0>0: b.b(a,y,0,c,y+t,z0,m)
        if z1<h: b.b(a,y,z1,c,y+t,h,m)
        x=c
    if x<w: b.b(x,y,0,w,y+t,h,m)
def win(b,x0,z0,x1,z1,y,n,fm='fr',fw=.045,glass='gl'):
    b.b(x0,y,z0,x1,y+.07,z0+fw,fm);b.b(x0,y,z1-fw,x1,y+.07,z1,fm)
    for k in range(n+1): x=x0+(x1-x0)*k/n;b.b(max(x0,x-fw/2),y,z0,min(x1,x+fw/2),y+.07,z1,fm)
    b.q([(x0,y+.035,z0),(x1,y+.035,z0),(x1,y+.035,z1),(x0,y+.035,z1)],glass)
def acunit(b,x,y,z,r):
    b.b(x,y,z,x+.80,y+.30,z+.58,'ac');b.cy((x+.30,y-.005,z+.29),(x+.30,y+.01,z+.29),.225,'dk',24)
    for k in range(7): b.b(x+.09,y-.02,z+.09+k*.066,x+.51,y-.008,z+.098+k*.066,'ac')
    b.b(x+.55,y-.012,z+.06,x+.76,y,z+.52,'frw')
def office_in(b,w,h,z0,r,lamp,k):
    d=6.5;room(b,0,w,.02,h-.55,d,'white','carpet',lamp,r)
    for x in [w*(q+.5)/2 for q in range(2)]:
        for y in(1.0,2.6,4.2,5.8): b.b(x-.62,y-.08,h-.60,x+.62,y+.08,h-.565,lamp)
    if k%8==7: # 会議室
        b.b(w*.2,2.0,.70,w*.8,3.6,.74,'wood');[man(b,w*(.25+.17*q),3.9,0,r,True) for q in range(4)];b.b(w*.3,6.3,1.0,w*.7,6.4,2.0,'PC');return
    for y in(1.2,3.0,4.8):
        x=.15
        while x<w-.9:
            b.b(x,y,.70,x+1.15,y+.65,.73,'white');b.b(x+.30,y+.30,.86,x+.86,y+.33,1.20,'dk');b.q([(x+.32,y+.295,.88),(x+.84,y+.295,.88),(x+.84,y+.295,1.18),(x+.32,y+.295,1.18)],'PC' if r.random()<.5 else 'dk')
            if r.random()<.45: man(b,x+.55,y+.85,0,r,True)
            for _ in range(2): q=x+r.random()*.9;b.b(q,y+.05,.73,q+.2,y+.3,.73+r.random()*.25,f'p{r.randrange(10)}')
            x+=1.25
    x=0
    while x<w: c=r.random();b.b(x,6.0,0,x+.45,6.45,1.1+c*.9,'white' if c<.6 else 'metal');x+=.46
def home_in(b,x0,x1,h,r,k):
    d=4.2;lm=['Ly','Lw','Lo','Ly','Lc','Ly','Lw','Ly'][k%8];room(b,x0,x1,.05,h-.25,d,'cream' if k%3 else 'white','floor',lm,r);c=(x0+x1)/2;b.cy((c,2,h-.34),(c,2,h-.26),.30,lm,20)
    b.b(x0+.3,3.0,.05,x0+2.0,3.8,.45,f'cu{r.randrange(7)}');b.b(x0+.3,3.7,.05,x0+2.0,3.95,.85,f'p{r.randrange(10)}');b.b(x1-1.5,3.7,.05,x1-.3,4.1,.5,'wood');b.b(x1-1.45,3.85,.55,x1-.35,3.9,1.2,'TV' if k%2 else 'dk');b.b(c-.3,4.12,1.3,c+.5,4.17,1.9,f'p{r.randrange(10)}');b.b(x0+.05,2.2,.05,x0+.4,2.9,1.9,'wood')
    if k%3==1: man(b,c+.3,2.4,.05,r)
    if k%4==2: [b.sp((x1-.5+r.uniform(-.2,.2),1.2+r.uniform(-.2,.2),.8+r.uniform(-.3,.5)),.16,'green') for _ in range(9)]
def build(row,k):
    r=random.Random(row*100+k);b=MB()
    if row==0: # 連窓のオフィス
        w,h=3.2,4.0;wallhole(b,w,h,[(0,1.05,w,3.15)]);b.b(0,-.10,.95,w,.02,1.05,'slab');win(b,0,1.05,w,3.15,.05,2,'frw' if k%2 else 'fr');office_in(b,w,h,1,r,['Lw','Lc','Lw','Lw','Lc','Lw','Lc','Lw'][k],k)
        if k in(1,4,6):
            z=1.05+[.9,1.4,.4][(1,4,6).index(k)]
            while z<3.1: b.b(.03,.14,z,w-.03,.165,z+.012,'white');z+=.045
        if k==3: b.q([(0,.15,2.2),(1.6,.15,2.2),(1.6,.15,3.12),(0,.15,3.12)],'cu4')
        b.b(0,-.012,.48,w,0,.50,'dk')
    elif row==1: # 四角い窓が並ぶ壁
        w,h=3.2,3.6;wallhole(b,w,h,[(.55,.95,2.65,2.75)]);win(b,.55,.95,2.65,2.75,.10,2,'fr' if k%3 else 'frw');b.b(.48,-.07,.87,2.72,.10,.95,'slab')
        if k in(2,5): home_in(b,0,w,h,r,k);b.curtain(.5,1.15,.8,2.85,.24,f'cu{k%7}');b.curtain(2.05,2.7,.8,2.85,.24,f'cu{k%7}')
        else: office_in(b,w,h,1,r,['Lw','Lc','Ly','Lw','Lc','Ly','Lw','Lc'][k],k)
        if k in(3,6): z=1.7;b.b(.5,.15,z,2.7,.16,2.8,'cu4')
        if k in(1,4,7): acunit(b,1.2,-.42,.10,r);b.cy((2.3,-.06,0),(2.3,-.06,.6),.03,'ac',8)
        b.cy((3.02,-.08,0),(3.02,-.08,h),.055,'slab',10)
    elif row==2: # ガラスの壁
        w,h=3.2,4.0;b.b(0,.05,0,w,.20,.42,'fr');b.b(0,.05,3.55,w,.20,h,'fr');win(b,0,.0,w,h,-.02,2,'fr',.06);b.b(0,-.10,3.96,w,0,h,'frw');b.b(1.57,-.14,0,1.63,0,h,'frw');office_in(b,w,h,.4,r,['Lc','Lw','Lc','Lw','Lw','Lc','Lw','Lc'][k],k)
        if k in(2,6): b.b(.05,.24,1.7,1.55,.25,3.55,'cu4')
        if k==5: b.b(.05,.24,.9,3.15,.25,3.55,'cu4')
    elif row==3: # ベランダ
        w,h=6.4,2.95;D_=1.45;hs=[(.35,.10,2.75,2.25),(3.55,.10,5.95,2.25)];wallhole(b,w,h,hs,'wall2')
        for q,(x0,z0,x1,z1) in enumerate(hs):
            win(b,x0,z0,x1,z1,.06,2,'frw');cu=f'cu{(k*2+q*3)%7}';m=(k+q*2)%5
            if m==0: b.curtain(x0,x1,z0,z1,.22,cu)
            elif m==1: b.curtain(x0,x0+.6,z0,z1,.22,cu);b.curtain(x1-.6,x1,z0,z1,.22,cu);b.curtain(x0+.5,x1-.5,z0,z1,.17,'cu4',.02)
            elif m==2: b.curtain(x0,x0+.45,z0,z1,.22,cu);b.curtain(x1-.45,x1,z0,z1,.22,cu)
            elif m==3: b.curtain(x0,x0+1.5,z0,z1,.22,cu)
        home_in(b,0,3.15,h,r,k);home_in(b,3.25,w,h,r,k+3);b.b(0,-D_,0,w,0,.17,'slab');b.b(-.06,-D_,.17,.06,0,h,'slab');b.b(w-.06,-D_,.17,w+.06,0,h,'slab');b.b(0,-D_,h-.02,w,0,h+.17,'slab');b.cy((.22,-D_+.18,.17),(.22,-D_+.18,h),.05,'slab',10)
        g=k%4
        if g==0: b.b(0,-D_,.17,w,-D_+.12,1.22,'wall')
        elif g==1: b.b(0,-D_,.17,w,-D_+.10,.35,'slab');b.b(0,-D_,1.14,w,-D_+.07,1.20,'frw');[b.cy((x*.115,-D_+.04,.35),(x*.115,-D_+.04,1.14),.011,'frw',6) for x in range(1,56)]
        elif g==2:
            b.b(0,-D_,1.14,w,-D_+.07,1.20,'frw');[b.b(x*1.6,-D_,.17,x*1.6+.05,-D_+.06,1.2,'frw') for x in range(4)];b.q([(0,-D_+.03,.22),(w,-D_+.03,.22),(w,-D_+.03,1.14),(0,-D_+.03,1.14)],'frost')
        else: b.b(0,-D_,.17,w*.55,-D_+.12,1.22,'wall');b.b(w*.55,-D_,1.14,w,-D_+.07,1.20,'frw');[b.cy((x*.115,-D_+.04,.17),(x*.115,-D_+.04,1.14),.011,'frw',6) for x in range(31,56)]
        acunit(b,2.75,-.42,.18,r);acunit(b,5.5 if k%2 else .4,-.42,.18,r)
        b.cy((.5,-D_+.45,1.95),(w-.5,-D_+.45,1.95),.016,'metal',8)
        if k in(1,3,6):
            for x in [.8+q*.42 for q in range(9 if k!=3 else 5)]: b.b(x,-D_+.44,1.95-r.uniform(.45,.85),x+.34,-D_+.46,1.94,f'p{r.randrange(10)}' if r.random()<.6 else 'white')
        if k in(2,5): [b.sp((4.0+q*.22,-D_+.35,1.0+r.random()*.35),.16,'green') for q in range(6)]
        if k==4: man(b,1.4,-D_+.5,.17,r)
    elif row==4: # 共用廊下
        w,h=6.4,2.95;D_=1.4;wallhole(b,w,h,[(.5,.17,1.4,2.2),(2.0,1.15,2.95,2.05),(3.7,.17,4.6,2.2),(5.2,1.15,6.15,2.05)],'wall')
        for q,x in enumerate((.5,3.7)): b.b(x,.06,.17,x+.9,.11,2.2,['wood','p5','p2','p1','cream','wood','p5','p8'][(k+q)%8]);b.b(x+.76,.02,1.0,x+.80,.06,1.35,'metal');b.b(x-.28,-.02,1.0,x-.10,.0,1.7,'ac')
        home_in(b,1.7,3.2,h,r,k);home_in(b,4.9,6.38,h,r,k+1)
        for x in(2.0,5.2): win(b,x,1.15,x+.95,2.05,.05,2,'frw',.04,'frost');[b.cy((x+.12*q,-.04,1.12),(x+.12*q,-.04,2.08),.012,'metal',6) for q in range(9)]
        b.b(0,-D_,0,w,0,.17,'slab');b.b(0,-D_,h-.02,w,0,h+.17,'slab');b.b(0,-D_,.17,w,-D_+.12,1.25,'wall') if k%2 else (b.b(0,-D_,1.18,w,-D_+.07,1.24,'frw'),[b.cy((x*.115,-D_+.04,.17),(x*.115,-D_+.04,1.18),.011,'frw',6) for x in range(1,56)])
        for x in(1.7,4.9): b.b(x-.16,-.55,h-.10,x+.16,-.40,h-.03,'Lw' if k%3 else 'Ly')
        if k in(2,5): b.b(3.0,-.5,.17,3.5,-.1,.9,f'p{r.randrange(10)}')
        if k==3: b.b(3.05,-.03,1.95,3.35,0,2.12,'EX')
    elif row==5: # 住宅
        w,h=3.2,2.8;big=k in(0,3,6);x0,z0,x1,z1=(.45,.35,2.75,2.25) if big else (.8,1.0,2.4,2.15) if k!=4 else (1.2,1.35,2.0,2.0);wallhole(b,w,h,[(x0,z0,x1,z1)]);[b.b(0,-.013,z*.18,w,0,min(h,z*.18+.165),'wall') for z in range(16) if not(z0-.18<z*.18<z1)] if k%2 else None
        if k%2:
            for z in [z for z in range(16) if z0-.18<z*.18<z1]: b.b(0,-.013,z*.18,x0-.05,0,min(h,z*.18+.165),'wall');b.b(x1+.05,-.013,z*.18,w,0,min(h,z*.18+.165),'wall')
        win(b,x0,z0,x1,z1,.03,2,'frw' if k%2 else 'fr',.05,'gl' if k!=4 else 'frost');home_in(b,0,w,h,r,k);cu=f'cu{k%7}'
        if k in(0,2,5,7): b.curtain(x0,x1,z0,z1,.22,cu)
        elif k!=4: b.curtain(x0,x0+.35,z0,z1,.22,cu);b.curtain(x1-.35,x1,z0,z1,.22,cu)
        b.b(x0-.06,-.12,z1+.05,x1+.06,0,z1+.30,'frw') if k in(1,5,6) else None
        if k in(0,3): b.b(x0-.3,-.8,.05,x1+.3,0,.15,'slab');b.b(x0-.3,-.8,.98,x1+.3,-.74,1.04,'frw');[b.cy((x0-.3+q*.11,-.77,.12),(x0-.3+q*.11,-.77,1.0),.011,'frw',6) for q in range(int((x1-x0+.6)/.11)+1)]
        if k in(2,7): acunit(b,.1,-.40,.12,r)
        b.cy((3.05,-.06,0),(3.05,-.06,h),.04,'frw',8)
    elif row==6: # 雑居ビルの上の階
        w,h=3.4,3.6;wallhole(b,w,h,[(.25,.75,w-.25,2.85)]);win(b,.25,.75,w-.25,2.85,.05,3,'fr')
        lm=['Lw','Ly','Lc','Lo','Lw','Lc','Ly','Lw'][k];room(b,0,w,.02,h-.4,5,'white' if k%2==0 else 'cream','floor' if k%3 else 'carpet',lm,r)
        for y in(1.0,2.7,4.2): b.b(.5,y-.08,h-.46,w-.5,y+.08,h-.41,lm) if k not in(1,3) else [b.sp((x,y,h-1.0),.12,lm) for x in(.8,1.7,2.6)]
        for _ in range(5): x=r.uniform(.3,2.8);y=r.uniform(1,4.2);b.b(x,y,0,x+.7,y+.5,r.uniform(.6,1.6),f'p{r.randrange(10)}')
        for q in range(r.randrange(1,4)): man(b,.5+q*.9+r.random()*.4,1.2+r.random()*2,.02,r)
        t={0:'h9',2:'h6',4:'v9',5:'h7',7:'h8'}.get(k)
        if t and t[0]=='h': img('F'+t,t,1.1);b.q([(.30,.10,.80),(w-.30,.10,.80),(w-.30,.10,1.35),(.30,.10,1.35)],'F'+t)
        if k in(1,6): b.curtain(.25,w-.25,.75,2.85,.2,f'cu{k%7}')
        if k in(0,3,5): acunit(b,.4+k*.3,-.42,.08,r)
        for z in range(18): b.b(0,-.006,z*.2+.19,w,.001,z*.2+.2,'dk') if not(.6<z*.2+.2<2.9) else None
        b.cy((.10,-.09,0),(.10,-.09,h),.05,'ac',10);b.cy((.21,-.06,0),(.21,-.06,h),.03,'ac',8)
    else: # 店先
        w,h=5.6,4.2;sg=['h4','h5','h1','h2','h8','h3','h7','h14'][k];img('S'+sg,sg,1.7);b.b(0,-.02,3.15,w,.3,h,'wall2');b.b(.15,-.22,3.22,w-.15,0,3.98,'fr');b.q([(.2,-.225,3.27),(w-.2,-.225,3.27),(w-.2,-.225,3.93),(.2,-.225,3.93)],'S'+sg);b.b(0,0,0,.18,.3,3.2,'wall2');b.b(w-.18,0,0,w,.3,3.2,'wall2')
        warm=k in(1,2,3,7);lm='Lo' if warm else 'Lc' if k in(0,4) else 'Lw'
        if k==6: # シャッター
            [b.b(.18,.05+(z%2)*.02,z*.09,w-.18,.09+(z%2)*.02,z*.09+.085,'ac') for z in range(35)];b.b(1.0,.0,1.2,1.5,.05,1.9,'white')
        else:
            room(b,.18,w-.18,.03,3.1,6,'cream' if warm else 'white','wood' if warm else 'white',lm,r,.25)
            if k in(1,7): # 居酒屋
                img('noren','noren',.0,'c');[b.b(.18+q*.09,.05,0,.21+q*.09,.09,3.15,'wood') for q in range(26)];win(b,2.7,0,w-.2,2.6,.06,2,'wood',.07);b.b(2.7,.05,2.6,w-.2,.12,3.15,'wood');n=24
                for q in range(n): x=2.75+(w-3.0)*q/n;b.q([(x,-.10+.03*math.sin(q),1.75),(x+(w-3.0)/n*.98,-.10+.03*math.sin(q+1),1.75),(x+(w-3.0)/n*.98,-.10,2.55),(x,-.10,2.55)],'noren',((q/n,0),((q+1)/n,0),((q+1)/n,1),(q/n,1)))
                img('ln','l0',3.2);[(b.sp((.6+q*.75,-.35,2.55),.23,'ln',1.35,18),b.cy((.6+q*.75,-.35,2.84),(.6+q*.75,-.35,3.2),.008,'dk',5)) for q in range(3)];b.b(.4,-.5,0,.95,-.15,1.1,'fr');b.q([(.43,-.505,.1),(.92,-.505,.1),(.92,-.505,1.05),(.43,-.505,1.05)],'Ly')
                [b.sp((x,2.2,2.3),.11,'Lo') for x in(1,2.2,3.4,4.6)];b.b(.4,2.8,0,w-.4,3.3,1.05,'wood');[man(b,.8+q*.8,2.4,0,r,True) for q in range(6) if r.random()<.8];[b.cy((.5+q*.16,3.9,1.6),(.5+q*.16,3.9,1.9),.04,f'p{r.randrange(10)}',8) for q in range(28)];b.b(.4,3.75,1.55,w-.4,4.05,1.6,'wood')
            else:
                win(b,.18,.0,w-.18,3.1,.06,4,'fr' if warm else 'frw',.05)
                for y in(1.2,2.8,4.4): b.b(.7,y-.09,3.0,w-.7,y+.09,3.05,lm) if not warm else [b.sp((x,y,2.35),.13,lm) for x in(1.0,2.2,3.4,4.6)]
                if k in(0,4,5):
                    for y in(1.0,2.5,4.0):
                        for x0,x1 in((.4,2.3),(3.2,5.1)):
                            b.b(x0,y+.18,0,x1,y+.22,1.45,'white')
                            for z in(.15,.5,.85,1.15):
                                b.b(x0,y,z-.02,x1,y+.4,z,'white');x=x0+.02
                                while x<x1-.1: q=r.uniform(.07,.16);b.b(x,y+.02,z,x+q*.92,y+.14,z+r.uniform(.14,.26),f'p{r.randrange(10)}');x+=q
                    b.b(.2,5.8,.2,w-.2,5.95,2.2,'Lc');[man(b,x,1.9 if q else 3.4,0,r) for q,x in enumerate((2.7,2.9))]
                    if k==4: [b.b(.3+q*.5,-.55,0,.75+q*.5,-.15,.5+r.random()*.5,f'p{r.randrange(10)}') for q in range(4)]
                else:
                    for x in(1.0,2.6,4.2): b.cy((x,1.3,0),(x,1.3,.72),.04,'dk',8);b.cy((x,1.3,.72),(x,1.3,.75),.35,'wood',20);man(b,x-.5,1.35,0,r,True) if r.random()<.8 else None;man(b,x+.5,1.35,0,r,True) if r.random()<.6 else None
                    b.b(.6,4.0,0,w-.6,4.5,1.1,'wood');man(b,3,4.8,0,r);[b.sp((.5+q*.13,-.25,.55+r.random()*.35),.13,'green') for q in range(7)];b.b(.4,-.4,0,1.4,-.12,.45,'wood')
    return b,w,h
cam=bpy.data.cameras.new('c');cam.type='ORTHO';co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co;co.rotation_euler=(math.radians(90),0,0)
MK={}
def mask(k):
    if k in MK: return MK[k]
    m=bpy.data.materials.new('k'+k);m.use_nodes=True;t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');g=t.nodes.new('ShaderNodeNewGeometry');s=t.nodes.new('ShaderNodeSeparateXYZ');mr=t.nodes.new('ShaderNodeMapRange');mr.inputs['From Min'].default_value=-1.5;mr.inputs['From Max'].default_value=.5;c=t.nodes.new('ShaderNodeCombineColor');c.inputs[0].default_value=1. if k=='w' else 0;c.inputs[1].default_value=1. if k=='g' else 0;t.links.new(g.outputs['Position'],s.inputs[0]);t.links.new(s.outputs[1],mr.inputs[0]);t.links.new(mr.outputs[0],c.inputs[2]);t.links.new(c.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0]);MK[k]=m;return m
rows=[int(a) for a in sys.argv[1:]] or range(8)
for row in rows:
    for k in map(int,os.environ.get('CELLS','01234567')):
        t0=time.time();b,w,h=build(row,k);obs=[]
        o=b.obj('m');obs.append(o)
        for g in(-1,1): q=bpy.data.objects.new('m',o.data);q.location.x=g*w;S.collection.objects.link(q);obs.append(q)
        for g in(-1,1): q=bpy.data.objects.new('m',o.data);q.location.z=g*h;S.collection.objects.link(q);obs.append(q) if row!=7 else bpy.data.objects.remove(q)
        co.location=(w/2,-30,h/2);cam.ortho_scale=max(w,h);S.render.resolution_x=512;S.render.resolution_y=max(8,int(512*h/w));cam.sensor_fit='HORIZONTAL';cam.ortho_scale=w
        for ps in 'ABM':
            for sh,st in LAMPS: sh.inputs['Emission Strength'].default_value=st if ps=='B' else 0
            BG.inputs[0].default_value=(1,1,1,1);BG.inputs[1].default_value=1. if ps=='A' else 0.
            if ps=='M': [setattr(sl,'material',mask(sl.material['k'])) for q in obs[:1] for sl in q.material_slots];C.samples=4;C.use_denoising=False
            else: C.samples=24 if ps=='A' else 44;C.use_denoising=True
            S.render.filepath=f'{OUT}/{row}{k}{ps}.exr';bpy.ops.render.render(write_still=True)
        me_=o.data
        for q in obs: bpy.data.objects.remove(q)
        bpy.data.meshes.remove(me_);print('cell',row,k,round(time.time()-t0,1),flush=True)
