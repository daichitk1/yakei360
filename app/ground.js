// 地面と水面の描き方。街全体の粗い地形、足もとの細かい地形、平らな水面で同じ部品を使う
import { HASH, SKY, AIRU } from './air.js';
import { RD, STREET } from './road.js';

/* 航空写真から起こした地面と屋上の色（国土地理院） */
export const PHOTO = `uniform sampler2D tP;uniform vec4 bP;vec4 photo(vec2 p){vec2 u=(p-bP.xy)/bP.z,a=abs(u-.5);float mg=1.-smoothstep(.15,1.1,length(fwidth(p)));vec3 c=texture2D(tP,clamp(u,0.,1.)).rgb,g=textureLod(tP,clamp(u,0.,1.),4.).rgb;c=mix(c,g,.42*mg);c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.12+.38*mg);c=max(c*c*(.75*c+.25)*1.12-.012,vec3(.006));return vec4(c,(1.-smoothstep(.46,.495,max(a.x,a.y)))*bP.w);}`;

/* 芝の葉先：目から見て縦に細く並ぶ筋。遠くでは消える。P=世界の位置 */
export const BLADE = `float bladeW(vec3 P){vec2 q=P.xz-cameraPosition.xz,n=vec2(q.y,-q.x)/max(length(q),.3);return abs(dot(dFdx(q),n))+abs(dot(dFdy(q),n));}
  float bl1(vec2 p,float f,float g){float k=1.-smoothstep(.2,.7,g);return k>0.?(vn(p*vec2(f,1.))-.5)*k:0.;}
  float blade(vec3 P,float w){vec3 q=P-cameraPosition;float r=max(length(q.xz),.3);if(r>30.)return 0.;float a=atan(q.x,q.z),L=log2(r),i=floor(L),f=L-i,s=exp2(i),v=log(r)*clamp(abs(q.y),.4,6.),g=w*s/r;vec2 A=vec2(a*s,v*13.),B=vec2(a*s,v*24.+3.),C=vec2(a*s,v*31.+5.);
  return (mix(bl1(A,28.,g*28.),bl1(A,56.,g*56.),f)*.75+mix(bl1(B,90.,g*90.),bl1(B,180.,g*180.),f)*1.1+mix(bl1(C,260.,g*260.),bl1(C,520.,g*520.),f)*1.)*(1.-smoothstep(12.,30.,r));}`;

/* 街灯や店明かりが路面に落とす光（照度の画像） */
export const LMAP = `uniform sampler2D l0,l1;uniform vec4 b0,b1;
  vec3 lsat(vec3 L){return max(vec3(0),mix(vec3(dot(L,vec3(.3,.55,.15))),L,1.28));}
  vec3 lcut(vec2 p,float a,float b){vec3 L=textureLod(l0,(p-b0.xy)/b0.z,a).rgb;if(b1.w>.5){vec2 v=(p-b1.xy)/b1.z;if(max(abs(v.x-.5),abs(v.y-.5))<.48)L=textureLod(l1,v,b).rgb;}return L*L*7.;}`;

/* 近くの灯具：広がりと路面の照り。uLp=位置と強さ uLc=色 */
export const LAMPN = 12;
export const LAMPS = `uniform vec4 uLp[${LAMPN}];uniform vec3 uLc[${LAMPN}];vec4 gSv=vec4(1.);
  vec3 lampLit(vec3 p,vec3 n,vec3 v,float ro,float ks,float wrap,out vec3 sp){vec3 s=vec3(0);sp=vec3(0);float a2=ro*ro*ro*ro;for(int i=0;i<${LAMPN};i++){vec4 q=uLp[i];if(q.w<=0.)continue;vec3 l=q.xyz-p;float r2=dot(l,l);if(r2>4900.)continue;l*=inversesqrt(r2);float sh=q.w/(r2+.35)*(1.-smoothstep(2500.,4900.,r2))*mix(.16,1.,smoothstep(-.12,.35,l.y));if(i<3)sh*=i==0?gSv.x:i==1?gSv.y:gSv.z;float nl=(dot(n,l)+wrap)/(1.+wrap);if(nl<=0.)continue;s+=uLc[i]*sh*nl;
    vec3 h=normalize(l+v);float nh=max(0.,dot(n,h)),k=nh*nh*(a2-1.)+1.,F=ks+(1.-ks)*pow(1.-max(0.,dot(h,v)),5.);sp+=uLc[i]*sh*min(a2/(3.1416*k*k),40.)*F*.25*max(nl,0.)/max(.12,dot(n,v)*nl*1.6+.1);}return s;}`;

/* 水面：遠くは縦に長くのびる光の柱、近くは波の面ごとに映る場所が変わる */
export const WATER = `uniform sampler2D uRef,uRefB;
  vec2 wslope(vec2 p,float t,float d){vec2 w=vec2(0);w+=(vec2(vn(p*.055+vec2(t*.13,-t*.10)),vn(p*.06+vec2(-t*.11,t*.12)+40.))-.5)*.75;w+=(vec2(vn(p*.21+vec2(t*.35,t*.2)),vn(p*.23-vec2(t*.25,-t*.3)+9.))-.5)*.85*clamp(1.-d/5200.,0.,1.);
    if(d<1100.){float k=1.-d/1100.;w+=(vec2(vn(p*.83+vec2(t*.8,t*.45)),vn(p*.9-vec2(t*.62,-t*.7)+3.))-.5)*.62*k;if(d<260.){float q=1.-d/260.;w+=(vec2(vn(p*2.7+vec2(t*1.5,-t*.9)),vn(p*2.9+vec2(-t*1.2,t*1.4)+17.))-.5)*.42*q;if(d<60.)w+=(vec2(vn(p*8.3+vec2(t*2.4,t*1.7)),vn(p*8.9-vec2(t*2.1,-t*2.5)+31.))-.5)*.24*(1.-d/60.);}}return w;}
  vec3 water(vec3 P,vec4 R,vec3 L,vec3 skyA){float t=uTime;vec3 V=P-cameraPosition;float d=length(V);V/=d;vec2 w=wslope(P.xz,t,d);float gz=clamp(-V.y,0.,1.);vec2 uv=R.xy/R.w;
    float lo=smoothstep(.0,.35,gz),ds=1.-.45*smoothstep(0.,6000.,d);vec2 off=w*vec2(.020,.092)*ds*mix(1.,.55,lo);
    vec3 a=vec3(0);float sm=(.016+.034*(1.-smoothstep(200.,5000.,d)))*mix(1.2,.7,lo);for(int i=0;i<7;i++){float k=(float(i)-3.)/3.;a+=min(texture2D(uRef,clamp(uv+off+vec2(w.y*.012*k,k*sm),.002,.998)).rgb,vec3(9.))*(1.-.35*abs(k));}a/=5.6;
    vec3 b=texture2D(uRefB,clamp(uv+off*vec2(.6,1.25),.002,.998)).rgb;float gl=.55+1.1*smoothstep(-.35,.55,w.y+.6*w.x);vec3 r=mix(a,b*gl,mix(.42,.72,smoothstep(60.,1800.,d)));
    float F=.022+.978*pow(1.-gz,4.7);F=min(F*(.84+.34*w.x),.80);vec3 deep=skyA*.20+vec3(.0018,.0050,.0068)*uStreet+L*vec3(.010,.020,.020);return deep+r*vec3(.90,.97,1.)*F*1.7+r*.022;}`;

/* 街全体の地面（上空・遠景） */
export const LAND = `
  vec3 land(vec2 p,float d,vec3 L,float R,float dk,vec3 skyA){float n=vn(p*.21)*.6+vn(p*1.3)*.4,nr=1.-smoothstep(300.,1400.,d);
    vec3 al=mix(vec3(.30,.285,.265)*(.7+.6*n),vec3(.33,.325,.32)*(.86+.28*n*nr),R);vec4 ph=photo(p);float gk=1.;
    if(ph.a<1.&&d<2600.&&R<.9){vec2 g=mat2(.91,.41,-.41,.91)*p/vec2(21.,15.),i=floor(g),f=fract(g);float j=h1(i*1.7+3.),w=length(fwidth(p)),e=min(min(f.x,1.-f.x)*21.,min(f.y,1.-f.y)*15.);if(h1(floor(g*.5)+9.)<.45){i=floor(g*.5);j=h1(i+5.);e=9.;}vec3 lo=mix(vec3(.092,.091,.092),vec3(.182,.174,.160),smoothstep(.15,.95,j))*(.68+.64*n)*(1.-.30*(1.-smoothstep(.10,.28+w,e)));lo*=.86+.28*vn(p*.09+4.);al=mix(al,lo,(1.-ph.a)*(1.-R)*(1.-smoothstep(1500.,2600.,d)));}
    al=mix(al,vec3(.035,.05,.03)*(.5+n),smoothstep(.2,.8,dk));if(ph.a>0.){float nf=(1.-smoothstep(120.,900.,d));vec3 pa=ph.rgb*(1.+(vn(p*.9)-.5)*.35*nf+(vn(p*3.7)-.5)*.30*nf);pa=mix(pa,vec3(.115,.112,.108)*(.75+.5*n),.62*R);{float lk=smoothstep(.05,.45,dot(L,vec3(.33)));float gm=max(pa.r,pa.b)*1.05;pa.g=mix(pa.g,min(pa.g,gm),lk);pa=mix(pa,vec3(dot(pa,vec3(.3,.5,.2))),.45*lk);float gv=smoothstep(.02,.09,(ph.g-max(ph.r,ph.b))/max(ph.g,.01));vec2 jt=abs(fract(p/vec2(2.4,2.4))-.5);float jl=smoothstep(.485,.497,max(jt.x,jt.y))*(1.-smoothstep(60.,220.,d));vec3 pv=mix(vec3(.115,.114,.115),vec3(.185,.178,.165),step(.55,vn(p*.035+7.)))*(.80+.40*n)*(1.-.3*jl);pa=mix(pa,pv,.88*lk*(1.-.8*gv)*(1.-smoothstep(500.,1600.,d)));}al=mix(al,pa,ph.a);gk=mix(1.,1.75,ph.a);}
    vec3 c=al*(L*uStreet*mix(.36,.70,R)*gk+skyA*.8+vec3(.022,.021,.021)*uStreet*gk);
    if(d<500.&&R>.5&&ph.a<.5){float s=step(.80,vn(p*.09+30.));vec2 z=fract(p/vec2(.95,3.))-.5;c+=L*uStreet*.22*s*step(abs(z.x),.24)*(1.-smoothstep(200.,500.,d));}return c;}`;

/* 足もとの素材。uFl.x=舗装の種類 1:石の平板 2:れんが 3:小さな舗石 4:アスファルト 5:芝 */
const NEARLAND = `uniform vec4 uFl;uniform vec3 uFc;
  vec3 tile(vec2 p,vec2 s,float sh,float jw){vec2 q=p/s;q.x+=sh*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q),e=min(f,1.-f)*s,w=fwidth(p);float m=min(e.x-w.x*.4,e.y-w.y*.4),W=max(w.x/s.x,w.y/s.y);return vec3((1.-smoothstep(jw,jw+.008+max(w.x,w.y)*.9,max(m,0.)))*(1.-smoothstep(.12,.55,W)),h1(i+3.7),1.-smoothstep(.3,1.,W));}
  float gPx,gBw;vec3 grass(vec2 p){float px=gPx;vec4 k=1.-smoothstep(vec4(.25),vec4(.9),px*vec4(20.,46.,110.,3.));vec2 w=p+.03*vec2(vn(p*6.),vn(p*6.+9.));float a=(vn(w*vec2(21.,9.))+vn(w*vec2(9.,27.)+7.)-1.)*k.x*.55+(vn(w*vec2(52.,17.)+3.)+vn(w*vec2(15.,58.))-1.)*k.y*.75+(vn(w*vec2(120.,44.))-.5)*k.z*.9,b=vn(p*1.7)*.45+vn(p*.31)*.35+vn(p*5.3)*.2;return mix(vec3(.034,.043,.023),vec3(.072,.075,.043),b)*max(.16,1.+a*.6+blade(vW,gBw));}
  void ground(vec2 p,float d,float R,vec4 ph,out vec3 al,out float ro,out vec3 N,out float gr){gPx=length(fwidth(p));gBw=bladeW(vW);float k=uFl.x;vec2 q=vec2(p.x*uFl.y+p.y*uFl.z,-p.x*uFl.z+p.y*uFl.y);float n=vn(p*.33)*.5+vn(p*2.1)*.3+vn(p*9.)*.2,st=smoothstep(.45,.85,vn(p*.19+11.)*.6+vn(p*.9)*.4);N=vec3(0,1,0);gr=0.;
    vec3 T=vec3(0,.5,1);al=uFc;ro=.62;if(k<1.5){T=tile(q,vec2(.9,.45),.5,.002);al*=mix(1.,.84+.32*T.y,T.z);ro=.56;}else if(k<2.5){T=tile(q,vec2(.23,.115),.5,.004);al*=mix(1.,.62+.76*T.y,T.z);ro=.66;}else if(k<3.5){T=tile(q,vec2(.2,.1),.5,.003);float B=h1(floor(q/vec2(3.6,3.6)));al*=mix(1.,.72+.56*T.y,T.z)*(.88+.24*B);ro=.60;}else if(k<4.5){al=vec3(.074,.074,.077)*(.75+.5*n);ro=.52;}else{al=grass(p);ro=.95;gr=1.;}
    if(k<4.5){float g=smoothstep(.10,.32,(ph.g-max(ph.r,ph.b))/max(ph.g,.012))*ph.a*(1.-R);gr=smoothstep(.35,.6,g+.25*(vn(p*.8)-.5));al*=(1.-(k<1.5?.30:.42)*T.x)*(.82+.36*n)*(1.-.24*st);al=mix(al,vec3(.072,.072,.075)*(.72+.56*n),R);ro=mix(ro,.55,R);if(gr>.003)al=mix(al,grass(p),gr);ro=mix(ro,.95,gr);}
    if(gr<.5&&d<40.){float e=.03;vec2 g=vec2(vn((p+vec2(e,0.))*7.)-vn((p-vec2(e,0.))*7.),vn((p+vec2(0.,e))*7.)-vn((p-vec2(0.,e))*7.));N=normalize(vec3(-g.x*.35,1.,-g.y*.35)*vec3(1.-d/40.,1.,1.-d/40.));}}`;

const HEAD = HASH + SKY + AIRU + PHOTO + LMAP + `uniform sampler2D m0,m1,tF;uniform vec4 bF,bX,uPat;uniform float uStreet,uAmb,uLit;varying vec3 vW;varying vec4 vR;` + WATER + LAND;
export const GROUND_VS = (bend, pv) => bend + `uniform mat4 uTM;varying vec3 vW;varying vec4 vR;void main(){vW=position;vec3 p=bend(position);vR=uTM*vec4(p,1.);gl_Position=${pv}vec4(p,1.);}`;

/* 粗い地形。足もとの細かい地形があるところは抜く */
export const GROUND_FS = HEAD + `void main(){vec2 p=vW.xz;if(uPat.w>.5){vec2 a=abs((p-uPat.xy)/uPat.z-.5);if(max(a.x,a.y)<.5)discard;}float d=length(vW-cameraPosition);vec2 q=(p-bX.xy)/bX.zw;float ed=min(min(q.x,1.-q.x),min(q.y,1.-q.y));float in_=smoothstep(0.,.03,ed+.012*(vn(p*.0021)-.5));
  vec2 uf=(p-bF.xy)/bF.z;vec3 fr=texture2D(tF,uf).rgb;float inF=step(abs(uf.x-.5),.499)*step(abs(uf.y-.5),.499);vec3 L=vec3(0),M=vec3(0);
  if(in_>0.){vec2 u=(p-b0.xy)/b0.z;L=texture2D(l0,u).rgb;M=texture2D(m0,u).rgb;if(b1.w>.5){vec2 v=(p-b1.xy)/b1.z,a=abs(v-.5);float k=1.-smoothstep(.47,.495,max(a.x,a.y));if(k>0.){L=mix(L,texture2D(l1,v).rgb,k);M=mix(M,texture2D(m1,v).rgb,k);}}L*=L*7.;}
  float g=fr.r*fr.r;vec3 Lf=vec3(1.,.80,.56)*g*.24*(.35+vn(p*.004)+1.1*vn(p*.02)*vn(p*.011+5.));float Wf=1.-smoothstep(.35,.65,fr.g);if(inF<.5){Lf=vec3(0);Wf=step(0.,p.y)*1.;}
  L=lsat(mix(Lf,L,in_));float W=mix(Wf,smoothstep(.40,.60,M.g),in_),R=smoothstep(.25,.7,M.r)*in_;vec3 skyA=domeL(vec3(0,1,0))*uAmb,c=land(p,d,L*mix(1.,max(1.,uTw.z*.45),farK(d)),R,M.b*in_,skyA);
  if(W>.01)c=mix(c,water(vW,vR,L*uStreet,skyA),W);gl_FragColor=vec4(clamp(air(c,vW),0.,12.),1.);}`;

/* 平らな水面（足もとの範囲）。陸の下まで敷き、陸の面との段差から見えるところは岸壁として塗る */
export const WATER_FS = HEAD + `uniform sampler2D tN;void main(){vec2 p=vW.xz;vec3 L=lsat(lcut(p,2.,3.)),skyA=domeL(vec3(0,1,0))*uAmb;if(texture2D(tN,(p-uPat.xy)/uPat.z).g<.3){vec3 q=vec3(.175,.168,.155)*(.6+.8*vn(p*.12))*(L*uStreet*.14+skyA*.55+vec3(.020,.019,.018)*uStreet);gl_FragColor=vec4(clamp(air(q,vW),0.,12.),1.);return;}gl_FragColor=vec4(clamp(air(water(vW,vR,L*uStreet,skyA),vW),0.,12.),1.);}`;

/* 足もとの細かい地形。水のところは抜いて、下の水面を見せる */
export const NEAR_FS = HEAD + LAMPS + BLADE + NEARLAND + RD + STREET + `uniform sampler2D tN,tSh;uniform vec4 uSh;uniform float uGl,uGv;void main(){vec2 p=vW.xz,u=(p-uPat.xy)/uPat.z;vec3 M=texture2D(tN,u).rgb;if(M.g>.5)discard;vec3 V=vW-cameraPosition;float d=length(V);V/=d;
  vec2 a=(p-b0.xy)/b0.z;vec3 L=texture2D(l0,a).rgb,mm=texture2D(m0,a).rgb;if(b1.w>.5){vec2 v=(p-b1.xy)/b1.z;if(max(abs(v.x-.5),abs(v.y-.5))<.48){L=texture2D(l1,v).rgb;mm=texture2D(m1,v).rgb;}}L=lsat(L*L*7.);float R=smoothstep(.3,.7,M.r);vec3 skyA=domeL(vec3(0,1,0))*uAmb,c=land(p,d,L,R,mm.b,skyA);
  float k=1.-smoothstep(uFl.w*.55,uFl.w,d),sr=.6,sc;vec4 rr=rdv(p);vec3 sa;sc=street(p,rr,uFl.x<4.5&&uGv<.5?k:0.,sa,sr)*min(1.,rr.a*2.);if(rr.a<=0.)sc=0.;if(sc>0.)c=mix(c,sa*(L*uStreet*1.05+skyA*1.15+vec3(.034,.033,.034)*uStreet),sc);if(k>0.){vec3 al,N,sp;float ro,gr;ground(p,d,R,photo(p),al,ro,N,gr);{vec3 tn=normalize(cross(dFdx(vW),dFdy(vW)));float sl=smoothstep(.978,.955,abs(tn.y))*(1.-R)*(1.-gr);if(sl>0.){al=mix(al,grass(p)*mix(.8,1.25,vn(p*.45)),sl);gr=max(gr,sl);ro=mix(ro,.95,sl);N=normalize(mix(N,tn*sign(tn.y),sl));}}if(uGv>.5){float gp=(1.-gr)*(1.-R);al=mix(al,vec3(.205,.185,.150)*(.70+.6*vn(p*17.))*(.8+.4*vn(p*.6)),gp);ro=mix(ro,.9,gp);}if(sc>0.){al=mix(al,sa,sc);ro=mix(ro,sr,sc);gr*=1.-sc;N=normalize(mix(N,vec3(0,1,0),sc*.6));}float so=1.;gSv=vec4(1.);if(uSh.w>.5){vec2 u=(p-uSh.xy)/uSh.z;if(max(abs(u.x-.5),abs(u.y-.5))<.5&&abs(vW.y-uSh.w+100.)<.8){vec4 s=texture2D(tSh,u);gSv.xyz=s.rgb;so=s.a;}}vec3 e=lampLit(vW,N,-V,ro,.04,gr*.4,sp);float edge=smoothstep(.5,.30,M.g);vec3 q=al*((L*uStreet*1.05+skyA*1.15+vec3(.034,.033,.034)*uStreet)*so+e*uStreet*.62)+sp*uStreet*(1.-gr)*.9;
    float gz=pow(1.-max(0.,-V.y),5.);vec3 rf=texture2D(uRefB,clamp(vR.xy/vR.w,.002,.998)).rgb;q+=rf*gz*(1.-gr)*(1.-smoothstep(.4,.7,ro))*(.05+.11*smoothstep(.45,.8,vn(p*.23+5.)))*uGl;c=mix(c,q*mix(.55,1.,edge),k);}
  gl_FragColor=vec4(clamp(air(c,vW),0.,12.),1.);}`;
