// 空気・空・建物の壁。地上の眺めと上空の両方で使う共通の部品
export const HASH = `
float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.;a*=.5;}return s;}`;
// 空：天頂の紺から、地平線の街明かりへ
export const SKY = `
uniform vec3 uTop,uMid,uHor,uGlow;uniform float uStar,uTime,uSunAz;
vec3 sky(vec3 d){float e=max(d.y,0.),a=dot(normalize(d.xz+1e-5),vec2(sin(uSunAz),-cos(uSunAz)));
 // 日没ごろ、太陽と反対側の低い空は淡い桃色で、地平線ぎわは地球の影の青灰色になる
 float aw=clamp((uHor.r-uHor.b)*1.8,0.,1.)*smoothstep(.75,-.65,a);vec3 ho=mix(uHor,mix(uMid*vec3(.92,.86,.95),mix(uMid,uHor,.34),smoothstep(.0,.075,e)),aw*.9);vec3 c=mix(ho,uMid,smoothstep(.03*aw,.20+.10*aw,e));c=mix(c,uTop,smoothstep(.10,.70,e));
 // 夕焼けの名残。青い時間は、低いところだけがだいだい色に残り、青へ素直に移る（足すだけだと紫になる）
 float bl=clamp((uHor.b-uHor.r)*8.,0.,1.)*clamp(uGlow.r*2.5,0.,1.),gw=pow(max(0.,a*.5+.5),4.);c*=1.-bl*gw*vec3(.10,.30,.62)*exp(-e*5.5);c+=uGlow*mix(vec3(1.),vec3(1.05,1.08,.62),bl)*exp(-e*mix(7.,10.,bl))*gw*.85;c+=uGlow*exp(-e*16.)*.22*(1.-.5*bl);return c;}
// 空全体から面に届く光。日没のころ、上を向く面は頭上の青い空に照らされ、日の沈んだ側を向く壁だけが赤みを帯びる
float duskK(){return clamp((uHor.r-uHor.b)*1.8,0.,1.);}
vec3 domeL(vec3 n){vec3 up=uTop*.46+uMid*.76+uHor*.135,sd=mix(uMid*.86+uTop*.3+uHor*.10,uHor*.38+uMid*.54,smoothstep(-.4,1.,dot(n.xz,vec2(sin(uSunAz),-cos(uSunAz)))));return mix(mix(uHor,uMid,.6),mix(sd,up,clamp(n.y,0.,1.)),duskK());}`;
// 空気：高さで薄くなる霞。青い光ほど先に失われ、遠くの灯は暖かく沈む
export const AIR = `
uniform float uHaze;
vec3 airT(vec3 w){vec3 r=w-cameraPosition;float d=length(r),H=820.,a=clamp((cameraPosition.y+uAlt0)/H,0.,30.),b=clamp((w.y+uAlt0)/H,0.,30.),q=b-a;float m=abs(q)<.01?exp(-a):(exp(-a)-exp(-b))/q;return exp(-uHaze*d*(m+.035)*vec3(.82,1.,1.32));}
vec3 airC(vec3 w){vec3 d=normalize(w-cameraPosition);return sky(normalize(vec3(d.x,max(d.y,0.)*.5+.02,d.z)))*(.62+.38*smoothstep(-.5,.02,d.y));}
vec3 air(vec3 c,vec3 w){vec3 t=airT(w);return c*t+airC(w)*(1.-t)*.86;}`;
// 遠くの灯りと壁の明るさの比。夜景は、灯りが壁よりずっと明るい。uTw=窓・壁・点の灯り・名所の倍率（時間帯で変わる）。近くは室内や壁の質感が見えるよう1のまま
export const AIRU = `uniform float uAlt0;uniform vec4 uTw;float farK(float d){return smoothstep(120.,900.,d);}` + AIR;
// 地球の丸み
export const BEND = `vec3 bend(vec3 p){vec2 r=p.xz-cameraPosition.xz;p.y-=dot(r,r)/1.47e7;return p;}`;

/* ガラスに映る向かいの街並み。建物の輪郭より上は空、下は向かいの壁と、その窓明かり。平らな壁に地平線がまっすぐ映らないようにする
   r:反射の向き N:面の向き p:面の位置 v:足もとからの高さ H:この建物の高さ(高い建物のまわりには高い建物が多い) lo:街灯だけに照らされた壁 sk:空に照らされた壁 wn:窓明かりの強さ */
export const ACROSS = `float gFp=0.; /* 1画素の中で反射の向きが変わる量。曲がった面のちらつきを抑える */
vec3 across(vec3 r,vec3 N,vec2 p,float v,float H,vec3 lo,vec3 sk,float wn){float hl=max(length(r.xz),.05),e=r.y/hl,s=-.012,q=.4,E=330.;vec2 h=r.xz/hl;
  for(int k=0;k<3;k++){float D=k==0?46.:k==1?130.:340.,S=k==0?29.:k==1?43.:71.;vec2 i=floor((p+h*D)/S);float a=h1(i+float(k)*19.7),b=(H*mix(.22,1.12,a*a)+5.-v)/D;if(b>s){s=b;q=h1(i.yx+a*7.);E=D;}}
  float av=smoothstep(.05,.24,gFp),ke=.007+gFp*.5+.09*av;s=mix(s,.15,av);q=mix(q,.5,av);float k=smoothstep(-ke,ke,e-s);vec3 w=lo*(.45+1.1*q)+sk*(.09+.17*q);if(wn>0.&&k<1.){vec2 c=floor(vec2((gFp>0.?atan(h.x,h.y)*E:dot(p+h*E,normalize(vec2(N.z,-N.x)+1e-4)))/3.1,(v+e*E)/3.7));float l=h1(c+q*31.);w+=mix(vec3(1.,.72,.42),vec3(.86,.95,1.),step(.55,q))*mix(step(1.-.42*q,l)*(.5+l),.50*q,smoothstep(.25,.9,gFp*E/3.1))*wn;}
  return mix(w,sky(vec3(r.x,max(r.y,0.),r.z)),k);}`;

/* 壁の窓明かり。建物→階→区画→窓 の順に、点き方をそろえて決める
   p:壁の横位置と高さ(m) W:壁の幅(0なら不明) H:高さ ty:用途 sd:建物の番号 bu:にぎわい fw:1画素の大きさ(m) vd:視線(壁の座標) */
export const FACADE = `
uniform float uLit,uStreet,uHQ;
float pulse(float x,float a,float b,float w){return clamp((min(x+w*.5,b)-max(x-w*.5,a))/max(w,1e-4),0.,1.);}
const vec3 K22=vec3(1.,.56,.21),K27=vec3(1.,.66,.33),K32=vec3(1.,.76,.48),K40=vec3(1.,.87,.60),K50=vec3(.93,1.,.80),K60=vec3(.74,.90,1.);
vec3 room(vec2 q,vec3 vd,vec2 sz,float s,vec3 lc){ // 室内の奥行き：天井の灯り、奥の壁、床
  float D=4.5+3.*h1(vec2(s,3.));vec3 o=vec3(q*sz,0.),d=vd/max(vd.z,.02)*1.;float tz=D;vec2 e=o.xy+d.xy*D;float ty=d.y>0.?(sz.y-o.y)/d.y:-o.y/min(d.y,-1e-4);float tx=d.x>0.?(sz.x-o.x)/max(d.x,1e-4):-o.x/min(d.x,-1e-4);float t=min(tz,min(tx,ty));vec3 h=o+d*t;
  float back=.62+.3*vn(h.xy*1.3+s*9.),c;if(t==ty){if(d.y>0.){vec2 g=abs(fract(h.xz/vec2(1.8,2.4)+s)-.5);c=.55+2.6*step(g.x,.13)*step(g.y,.36);}else{vec2 k=h.xz/vec2(1.5,2.1)+s*7.;float ds=step(abs(fract(k.x)-.5),.32)*step(abs(fract(k.y)-.5),.30);c=.36+.42*ds*h1(floor(k)+s);}}else c=t==tx?.5:back*(.75+.35*h.y/sz.y);
  c*=1.-.4*smoothstep(0.,1.1,1.1-h.y)*step(.35,h1(floor(h.xz*.7)+s));return lc*c;}
float gSh=1.,gK=0.,gMw=1.,gOc=1.;vec3 gA=vec3(.5);uniform float uFn; // gOc=この面の窓の多さ
// 壁の色：壁の部分だけ建物ごとの色を乗せる

// 立体で作って光を計算した壁の部品（点灯・消灯・奥行き）を、実在の壁に割り付ける
vec3 gAl(vec3 alb){return gA*mix(vec3(.62),alb*1.75,gMw);}
uniform sampler2D tFA,tFB,tFM;uniform float uFz;
float offOn(vec2 i,float sd,float occ,out float br){float hf=h1(vec2(i.y,sd*3.7)),fo=(hf<.20?.05:hf<.58?.42:.93)*occ;float zn=2.+floor(h1(vec2(i.y,sd+2.))*4.);vec2 z=vec2(floor(i.x/zn),i.y);float hb=h1(i+sd*17.3),zo=step(h1(z+sd*5.9),fo*1.12);br=exp((h1(z+sd*2.2+50.)-.62)*1.9)*(.80+.35*h1(i+sd*4.1));return zo*step(hb,.90)+(1.-zo)*step(hb,.03);}
void atlas(vec2 p,float W,float H,float ty,float sd,float bu,vec2 fw,vec3 vd,float side,vec4 s,inout vec3 e,inout float glass){
  gK=0.;float R=ty<.5?(s.x<.4?2.:s.x<.75?0.:1.):ty<1.5?5.:ty<2.5?(side>.5?3.:4.):ty<3.5?6.:ty<5.5?1.:-1.;vec2 dx=dFdx(p),dy=dFdy(p);if(R<0.||p.y<0.||uFz<.5)return;
  float bay=R<.5||R>1.5&&R<2.5?3.2:R<1.5?mix(2.9,3.5,s.y):R<4.5?mix(5.8,7.2,s.y):R<5.5?mix(2.8,3.7,s.y):mix(2.9,4.,s.z),fh=ty<.5?mix(3.8,4.2,s.y):ty<1.5?2.8:ty<2.5?2.95:ty<3.5?mix(3.4,3.9,s.y):3.3;
  float gf=(ty<.5||ty>2.5&&ty<4.5)&&H>7.?4.2:0.;float late=1.-smoothstep(.36,.9,uLit);vec2 cs=vec2(bay,fh);float y=p.y-gf;bool gr=y<0.;if(gr){R=7.;cs=vec2(5.6,4.2);y=p.y;}if(W>.5)cs.x=W/max(1.,floor(W/cs.x+.4));
  vec2 g=vec2(p.x,y)/cs,w=fw/cs;float mw=max(w.x,w.y);gK=(1.-smoothstep(.20,.50,mw))*uFz;if(gK<=0.)return;
  float D=R>2.5&&R<4.5?1.35:R>6.5?.5:R>1.5&&R<2.5?.1:.28;vec2 du=dx/cs/8.,dv=dy/cs/8.;float pd=.5*exp2(max(0.,log2(mw*uFn)))/uFn;pd=min(pd,.2);
  vec2 st=vec2(vd.x,vd.y)/max(vd.z,.45)*D/cs,q=g,i,f;float fr=smoothstep(.05,.012,mw);
  #define CELL(q) i=floor(q);f=clamp(fract(q),pd,1.-pd);float vr=h1(i*vec2(1.91,2.33)+sd*3.3);float k=floor(vr*8.);if(R>6.5&&bu<.22)k=vr<.4?3.:vr<.7?5.:6.;if(R>.5&&R<1.5&&H>38.){float q3=mod(k,3.);if(q3>.5&&(q3<1.5||ty<.5||ty>4.5))k-=q3;} /* 高い建物には、壁掛けの室外機や色カーテンを付けない */ vec2 uv=(vec2(k,R)+vec2(f.x,1.-f.y))/8.;
  float fl=0.,fd=0.;if(fr>0.){float z=0.,n=8.+8.*uHQ,ld=0.;for(float a=0.;a<16.;a+=1.){if(a>=n)break;vec2 t=g+st*z*fr;CELL(t)float hh=textureGrad(tFM,uv,du*vec2(1,-1),dv*vec2(1,-1)).b*2.-1.5;float dd=clamp((hh+D)/D,0.,1.);q=t;float df=dd-z;if(df<=.01){if(a>0.){float lo=z-1./n,hi=z;if(uHQ>.5){for(int b=0;b<5;b++){float m=(lo+hi)*.5;vec2 t=g+st*m*fr;CELL(t)float hh=textureGrad(tFM,uv,du*vec2(1,-1),dv*vec2(1,-1)).b*2.-1.5;if(clamp((hh+D)/D,0.,1.)-m<=.01)hi=m;else lo=m;}}else hi=z-1./n*clamp(-df/max(ld-df,.001),0.,1.);q=g+st*hi*fr;if(D>1.&&st.y<0.&&hi>.08){vec2 o=vec2(0.,.07/cs.y);float da,db;{CELL(q+o)da=textureGrad(tFM,uv,du*vec2(1,-1),dv*vec2(1,-1)).b*2.-1.5;}{CELL(q-o)db=textureGrad(tFM,uv,du*vec2(1,-1),dv*vec2(1,-1)).b*2.-1.5;}fl=smoothstep(.10,.28,clamp((da+D)/D,0.,1.)-clamp((db+D)/D,0.,1.))*smoothstep(.09,.15,hi)*fr;fd=hi;}}break;} /* fl=手すりの内側の床。上から見下ろしたとき */ld=df;z+=1./n;}}
  CELL(q)vec2 a1=du*vec2(1,-1),a2=dv*vec2(1,-1);vec3 A=textureGrad(tFA,uv,a1,a2).rgb,B=textureGrad(tFB,uv,a1,a2).rgb,M=textureGrad(tFM,uv,a1,a2).rgb;A*=A;A=mix(vec3(dot(A,vec3(.30,.59,.11))),A,.52);B*=B*3.;B=mix(vec3(dot(B,vec3(.32,.54,.14))),B,ty>.5&&ty<2.5||ty>3.5&&ty<4.5?.62:.78);
  if(fl>0.){A=mix(A,vec3(.15,.145,.135),fl);B=mix(B,vec3(.27,.245,.205)*(.30+.70*fd),fl);M=mix(M,vec3(0.,0.,M.b),fl);}
  float tp=gr?1.:step((i.y+.86)*cs.y+gf,H);float on,br=1.;vec3 tn=vec3(1);float h2=h1(i*1.37+sd*7.1+31.);
  float ck=h1(vec2(sd,63.)),cz=h1(vec2(floor(i.x/3.),i.y)+sd*8.7);vec3 ct=mix(vec3(1.07,.96,.78),vec3(.98,1.,.97),smoothstep(.05,.55,ck));ct=mix(ct,vec3(1.12,.91,.66),step(.82,cz)*.8);ct=mix(ct,vec3(.88,1.,1.12),step(cz,.12)*.7);if(ty<.5||ty>4.5||ty>2.5&&ty<3.5)tn=ct*mix(.72,1.12,h1(vec2(sd,67.)));
  if(gr){tn=vec3(1);on=step(h2,(ty<.5?.30+.6*bu:.42+.62*bu)*(.3+.7*gOc))*mix(1.,.45,late);br=.75+.45*bu;}
  else if(ty<.5||ty>4.5){on=offOn(i,sd,gOc*(ty<.5?mix(.42,1.,s.w)*(H>60.?1.:.86):.35)*mix(uLit,uLit*uLit,.5),br);}
  else if(ty>2.5&&ty<3.5){on=offOn(i,sd,gOc*(.40+.45*bu)*mix(uLit,uLit*uLit,.5),br);}
  else{float hf=R>2.5&&R<4.5?step(.505,f.x):0.;float hb=h1(vec2(i.x*2.+hf,i.y)+sd*17.3);float slow=floor(uTime*.011+hb*40.);if(hb>.92)hb=h1(vec2(hb,slow));float hm=(ty<1.5?.44:ty>3.5?.46:.52)*mix(.45,1.,uLit)*mix(.75,1.25,s.w)*(ty<1.5?step(.18,s.w)*1.1:1.);hm=mix(hm,hm*.38,late)*gOc;on=step(hb,hm);float hc=h1(vec2(i.x*2.+hf,i.y)*1.7+sd*2.);br=mix(.38,1.1,hc);tn=mix(vec3(1.06,.95,.80),vec3(.92,1.,1.1),step(.72,fract(hc*7.)));
    if(R>3.5&&R<4.5){float cr=step(.35,s.z)*step(.5,gOc)*mix(.7,1.,uLit);on=max(on,cr*step(.55,f.y)*.75);on=max(on,cr*.5);tn=mix(vec3(1),tn,.4);}}
  e=mix(e,B*on*br*tn*tp*.92,gK);glass=mix(glass,M.g*(1.-min(on,1.))*tp,gK);gA=A;gA.r+=0.;gSh=mix(gSh,1.,gK);gMw=M.r;gK*=mix(.0,1.,tp);}
vec3 facade(vec2 p,float W,float H,float ty,float sd,float bu,vec2 fw,vec3 vd,float side,out float glass){
  glass=0.;if(ty>6.5)return vec3(0);float s0=h1(vec2(sd,1.7)),s1=h1(vec2(sd,5.3)),s2=h1(vec2(sd,9.1)),s3=h1(vec2(sd,13.7));vec3 e=vec3(0);
  float bay=3.2,fh=4.,late=1.-smoothstep(.36,.9,uLit);if(ty>1.5&&ty<2.5&&H>58.)side=1.;vec4 r=vec4(.05,.95,.26,.78);vec3 lc=K40;
  if(ty<.5){fh=mix(3.8,4.3,s1);bay=s0<.4?mix(1.6,2.2,s2):3.2;r=s0<.4?vec4(.03,.97,.20,.90):s0<.75?vec4(.0,1.,.30,.74):vec4(.17,.83,.27,.74);lc=mix(mix(K40,K50,s2),K60,step(.80,s3)*.8);lc=mix(lc,K32,step(s3,.16)*.8);}
  else if(ty<1.5){fh=2.8;bay=mix(2.6,3.8,s1);r=vec4(.26,.70,.36,.76);}
  else if(ty<2.5){fh=2.95;bay=mix(5.8,7.4,s1);r=side>.5?vec4(.10,.88,.10,.80):vec4(.38,.60,.38,.74);}
  else if(ty<3.5){fh=mix(3.5,4.1,s1);bay=mix(2.6,4.2,s2);r=vec4(.08,.92,.28,.80);lc=mix(K32,K50,s3);}
  else if(ty<4.5){fh=3.1;bay=mix(3.2,4.,s1);r=vec4(.24,.76,.32,.76);lc=K27;}
  else if(ty<5.5){fh=3.9;bay=3.;r=vec4(.06,.94,.30,.74);lc=K50;}
  else{fh=5.4;bay=7.;r=vec4(.2,.8,.62,.82);lc=K40;}
  float bw=W>.5?W/max(1.,floor(W/bay+.35)):bay;vec2 cs=vec2(bw,fh),g=p/cs,i=floor(g),f=fract(g),w=fw/cs;float top=step((i.y+.9)*fh,H)*step(0.,p.y);
  float cx=pulse(f.x,r.x,r.y,w.x),cy=pulse(f.y,r.z,r.w,w.y),A=(r.y-r.x),B=(r.w-r.z);
  float sx=smoothstep(.45,1.1,w.x),sy=smoothstep(.45,1.1,w.y);
  // 近くでは壁に奥行きを付ける：ベランダ、共用廊下、窓のくぼみ
  gSh=1.;float rel=1.-smoothstep(.10,.30,max(w.y,w.x*.8)),spl=0.,see=1.;
  if(rel>.01&&top>.5){vec3 o=vec3(f*cs,0.),dv=vec3(vd.xy/max(vd.z,.06),1.);
    if(ty>1.5&&ty<2.5){float D=side>.5?1.5:1.35,sl=.13,gd=side<.5||s2<.40?0.:s2<.70?1.:2.;float fr=max(step(o.y,sl),step(fh-sl,o.y)),ra=step(o.y,1.2)*(1.-fr);float tr=(1.-fr)*(ra>.5?(gd<.5?0.:gd<1.5?.40:mix(step(.42,fract(o.x/.13)),.58,smoothstep(.2,.7,fw.x/.13))):1.);
      float ay=dv.y>0.?(fh-sl-o.y)/max(dv.y,1e-4):(sl-o.y)/min(dv.y,-1e-4),ax=side>.5?(dv.x>0.?(bw-o.x)/max(dv.x,1e-4):-o.x/min(dv.x,-1e-4)):1e3;float t=min(D,min(ax,max(ay,0.)));vec3 q=o+dv*t;float bk=step(D-.002,t);
      if(tr>.01){g=i+q.xy/cs*vec2(1.,.999);i=vec2(floor(g.x),i.y);f=vec2(g.x-i.x,q.y/fh);}
      see=mix(1.,tr,rel);cx=mix(cx,bk*tr*pulse(f.x,r.x,r.y,w.x),rel);cy=mix(cy,pulse(f.y,r.z,r.w,w.y),rel);spl=(1.-bk)*tr*.20*exp(-(D-q.z)*1.1)+bk*tr*.035;
      gSh=mix(1.,mix(1.12-.25*step(.5,gd)*ra,bk>.5?.40:ay<ax&&dv.y<0.?.62:.30,tr),rel);if(bk>.5&&side>.5&&tr>.5)gSh*=mix(1.,1.9,step(.90,f.x)*step(f.y,.30));}
    else if(ty<.5?s0>.4:true){float D=ty<1.5&&ty>.5?.14:mix(.20,.60,s2);vec2 a=r.xz*cs,b=r.yw*cs;if(o.x>a.x&&o.x<b.x&&o.y>a.y&&o.y<b.y){vec3 q=o+dv*D;bool sd_=r.x>.01&&(q.x<a.x||q.x>b.x),dn=q.y<a.y,up=q.y>b.y;if(sd_||dn||up){cx*=1.-rel;spl=dn?.42:.24;gSh=mix(1.,dn?1.35:up?.45:.7,rel);}else{g=i+q.xy/cs;i.x=floor(g.x);f=fract(g);cx=mix(cx,pulse(f.x,r.x,r.y,w.x),rel);cy=mix(cy,pulse(f.y,r.z,r.w,w.y),rel);}}
      else gSh=mix(1.,1.-.30*pulse(o.y,b.y,b.y+.10,fw.y)-.18*pulse(o.y,0.,.07,fw.y),rel);}}
  float hb=h1(i+sd*17.3),hb2=h1(i*1.37+sd*7.1+31.),on=0.,br=1.,fa=0.,ba=0.;vec3 col=lc,colA=lc;
  if(ty<.5||(ty>4.5&&ty<5.5)||(ty>2.5&&ty<3.5)){ // 事務所・官公庁・店：階と区画でまとまる
    float occ=gOc*(ty<.5?mix(.42,1.,s3)*(H>60.?1.:.86):ty>4.?.20+.25*step(.8,s3):.35+.45*bu)*mix(uLit,uLit*uLit,.5);
    float hf=h1(vec2(i.y,sd*3.7)),fo=hf<.20?.05:hf<.58?.42:.93;fo=mix(fo,1.,step(.985,hf))*occ;float zn=3.+floor(h1(vec2(i.y,sd+2.))*6.);vec2 z=vec2(floor(i.x/zn),i.y);float hz=h1(z+sd*5.9);
    float zo=step(hz,fo*1.12);on=zo*step(hb,.95)+(1.-zo)*step(hb,.018*uLit);br=exp((h1(z+sd*2.2+50.)-.58)*1.8)*mix(.42,1.,step(.27,hb2))*mix(.70,1.12,h1(vec2(sd,67.)));
    fa=mix(zo*.86,fo,smoothstep(.12,.3,w.x/zn*1.))*.86;ba=occ*.52*.86;{float cq=h1(z+sd*8.);col=mix(lc,cq>.80?K32:cq<.12?K60:K50,(cq>.80||cq<.12)?.75:.20);}}
  else if(ty<2.5&&ty>1.5&&side<.5){ // 共用廊下：階ごとに等間隔の灯り
    float cor=step(.35,s2)*step(.5,gOc);float lx=pulse(f.x,.44,.56,w.x+.02),ly=pulse(f.y,.80,.90,w.y+.02);vec3 cc=mix(K50,K32,step(.5,s3));float dr=1.-.6*rel*pulse(f.x,.14,.32,w.x)*step(f.y,.74);e+=dr*see*cc*cor*(mix(mix(lx*ly*1.9,.12*ly*1.9,sx),.018,sy)+.13*mix(pulse(f.y,.36,.95,w.y),.6,sy)*(1.-.5*abs(f.x-.5)))*top*mix(.7,1.,uLit);on=step(hb,.12*uLit);fa=ba=.12*uLit;col=K32;}
  else if(ty<2.5&&ty>.5){ // 住まい：部屋ごとに違う
    float hm=(ty<1.5?.42:.50)*mix(.45,1.,uLit)*(ty<1.5?step(.22,s3)*1.25:mix(.8,1.2,s3));hm=mix(hm,hm*.36,late)*gOc;float slow=floor(uTime*.011+hb*40.);float q=hb2<.09?h1(vec2(hb,slow)):hb;on=step(q,hm);
    br=mix(.35,1.05,h1(i+sd*2.+7.));br*=hb2>.93?.62+.38*vn(vec2(uTime*2.6+hb*50.,1.)):1.;fa=ba=hm*.7;col=mix(K27,K40,smoothstep(.35,1.,hb2));col=mix(col,K60,step(.90,h1(i+sd*4.)));col=mix(col,vec3(.62,.80,1.),step(.93,hb2)*.6);colA=K32;
    if(ty>1.5){float cu=smoothstep(.02,.2,abs(f.x-.49));br*=mix(.55,1.,cu*step(.3,hb))*mix(1.,.72+.5*vn(vec2(p.x*5.5,i.y+sd)),1.-smoothstep(.03,.12,w.x))*mix(1.,.8+.35*f.y,1.-sy);cy=mix(cy,cy*mix(.30,1.,smoothstep(.34,.42,f.y)),1.-sy);}}
  else if(ty<4.5){float hm=.44*mix(.5,1.,uLit)*gOc;on=step(hb,hm)*(1.-.5*late*step(.5,hb2));br=mix(.35,1.,hb2);fa=ba=hm*.68;col=mix(K27,K40,.35*h1(i+sd));}
  else{on=step(hb,.05);fa=ba=.03;}
  if(ty<.5||ty>2.5){ // ブラインドの降り方、明るさのばらつき、階段室
    float bl=h1(vec2(i.x,i.y)*1.9+sd*4.4),bz=h1(vec2(floor(i.x/3.),i.y)+sd*6.1);float cv=bz<.45?0.:(.25+.75*bl)*step(bl,.86);float ed=mix(r.w,r.z,cv);float in_=smoothstep(ed+.03+w.y,ed-.03,f.y);br*=mix(.42+.2*bl,1.,mix(in_,1.-cv*.6,sy))*exp((h1(i+sd*3.3+70.)-.66)*1.7);
    float nb=max(1.,floor(W/bay+.35)),sc=floor(h1(vec2(sd,41.))*nb);if(W>14.&&abs(i.x-sc)<.5&&h1(vec2(sd,43.))<.55){cx=pulse(f.x,.36,.64,w.x);cy=pulse(f.y,.42,.74,w.y);on=step(hb,.9);br=.42;col=K50;}}
  float near=on*br*cx*cy,flo=fa*A*cy,all=ba*A*B;
  float L=exp2(max(0.,ceil(log2(max(w.y,w.x*.4)*1.2+1e-3))));float nn=h1(floor(g/vec2(L*3.,L))+sd*3.1);nn*=nn;all*=.22+3.6*nn*nn;
  float v=mix(mix(near,flo,sx),all,max(sy,sx*sy))*top;vec3 cc=mix(col,colA,max(sx,sy));float amp=ty<.5?.74:ty<1.5?.62:ty<2.5?.66:ty<3.5?.74:.66;
  float cl=1.-smoothstep(.07,.24,max(w.x,w.y));glass=cx*cy*(1.-on)*(1.-max(sx,sy))*top;
  if(uHQ>.5&&cl>.01&&on>.5&&(ty<.5||ty>2.5)){vec2 q=clamp((f-r.xz)/(r.yw-r.xz),0.,1.);vec3 ro=room(q,vd,cs*(r.yw-r.xz),hb+sd,cc);e+=mix(cc*v,ro*br*cx*cy*1.05,cl)*amp;}
  else e+=cc*v*amp;
  if(ty<.5&&s0<.4){float mu=pulse(f.x,.0,.03,w.x)+pulse(f.x,.97,1.,w.x);e*=1.-.7*mu*(1.-sx);}
  e+=cc*on*br*spl*rel*amp;
  // 足もと：入口、店先、玄関灯
  if(p.y<5.2&&p.y>0.){float hh=1.-smoothstep(3.0,3.5+fw.y,p.y);{float nq=1.-smoothstep(.10,.40,max(fw.x,fw.y));if(nq>0.){vec2 sq=vec2(p.x/.55,p.y/.46),si=floor(sq);float sh=h1(si+sd),mu=pulse(fract(p.x/1.9),.035,.965,fw.x/1.9)*pulse(p.y,.35,2.75,fw.y),bk=p.y<1.9?mix(.25,1.05,sh)*mix(1.,.45,step(.86,fract(sq.y))):1.15-.35*fract(p.x/1.9);float dr=step(.72,h1(vec2(floor(p.x/1.9),sd+3.)));hh*=mix(1.,mu*mix(bk,.75,dr)*.85,nq);}}float bx=floor(p.x/6.4),hs=h1(vec2(bx,sd*1.9));float fx=fract(p.x/6.4);
    if(ty>2.5&&ty<3.5){float o=step(hs,.30+.62*bu)*mix(1.,.35,late);vec3 k=hs*7.-floor(hs*7.)<.5?K32:K50;k=mix(k,vec3(1.,.55,.35),step(.88,h1(vec2(bx,sd))));e+=k*o*hh*(1.+1.2*bu)*mix(pulse(fx,.05,.95,fw.x/6.4),.9,smoothstep(.4,1.,fw.x/6.4))*(.7+.5*vn(p*vec2(1.7,2.3)+sd));e+=k*o*pulse(p.y,3.5,4.3,fw.y)*.9*step(.35,hs);}
    else if(ty<.5||(ty>3.5&&ty<4.5)){e+=mix(K32,K40,s1)*hh*step(hs,.55)*.75*(.6+.6*vn(p*1.1+sd));}
    else if(ty<1.5){vec2 q=p-vec2(W*.5*(.6+.8*s2),2.2);e+=K27*exp(-dot(q,q)*1.6)*step(.45,s1)*step(.5,side)*1.4;}
    else if(ty<2.5){e+=K32*hh*.30*step(hs,.4);}
    else if(ty>5.5&&ty<6.5){vec2 q=vec2((fract(p.x/19.)-.5)*19.,p.y-4.6);e+=mix(K22,K50,step(.5,s1))*exp(-dot(q,q)*.22)*.9;}}
  atlas(p,W,H,ty,sd,bu,fw,vd,side,vec4(s0,s1,s2,s3),e,glass);
  // 繁華街の看板：袖看板と壁面
#ifdef SIGNS
  float sfar=smoothstep(.22,.5,fw.x);
#else
  float sfar=1.;
#endif
  if(sfar>0.&&(ty>2.5&&ty<3.5||ty<.5)&&bu>.34&&H>9.){float k=step(h1(vec2(sd,21.)),(bu-.3)*1.3)*mix(1.,.55,late);float q=pulse(p.x,.4,1.5,fw.x)*step(4.4,p.y)*step(p.y,min(H-1.5,24.));float c=floor(p.y/3.1);float hc=h1(vec2(c,sd));vec3 sc=hc<.42?K50:hc<.58?vec3(1.,.13,.08):hc<.70?vec3(1.,.74,.16):hc<.80?vec3(.14,.62,1.):hc<.88?vec3(.2,.9,.45):K32;e+=sc*q*k*sfar*1.25*pulse(fract(p.y/3.1),.06,.94,fw.y/3.1);}
  if(ty>2.5&&ty<3.5&&bu>.42&&H>13.&&W>9.){float k=step(h1(vec2(sd,33.)),(bu-.38)*.55);vec2 q=vec2(p.x/W,p.y/H);float m=pulse(q.x,.14,.86,fw.x/W)*pulse(q.y,.58,.90,fw.y/H)*k;if(m>0.){float hc=h1(vec2(sd,35.));vec3 a=hc<.3?vec3(1.,.96,.9):hc<.5?vec3(.25,.5,1.):hc<.68?vec3(1.,.2,.16):hc<.84?vec3(1.,.72,.25):vec3(.5,.95,.8);float n=vn(vec2(q.x*7.,q.y*13.)+sd+floor(uTime/9.)*3.);vec2 u=(q-vec2(.14,.58))/vec2(.72,.32);float ln=step(.18,fract(u.y*5.))*step(u.x,.35+.6*h1(vec2(floor(u.y*5.),sd)))*step(.06,u.x)*step(.45,h1(vec2(floor(u.x*22.),floor(u.y*5.)+sd)));vec3 im=mix(a*.22,a*.75,smoothstep(.3,.75,n))*(.7+.5*u.y);im=mix(im,vec3(.95,.93,.88),ln*step(hc,.6)*.8);
#ifdef SIGNS
  {float pi=floor(h1(vec2(sd,51.))*4.);vec2 as=vec2(W*.72,H*.32);vec2 uc=(u-.5)*as/max(as.x,as.y)+.5;vec3 tx=texture2D(tS,vec2(.5+.25*mod(pi,2.),.5+.25*floor(pi*.5))+vec2(clamp(uc.x,.01,.99),1.-clamp(uc.y,.01,.99))*.25).rgb;im=tx*tx*1.5;}
#endif
 e=mix(e,im*mix(.62,.28,late),m);}}
  return e;}`;
