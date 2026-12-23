// 道路の面：街全体の路面と白線、足もとの近くの路面
import * as THREE from 'three';
import { HASH, SKY, AIRU, BEND } from './air.js';
import { chunks } from './cull.js';
import { road, stations, shape, drape } from './ways.js';

const { max, min, abs, floor, hypot } = Math, PV = 'projectionMatrix*viewMatrix*', seed = w => (w.o * 7 + w.m) % 8;

/* 足もとの道の形の画像。R=車道の縁まで(内側が正) G=歩道の外側の縁まで B=床から測った地面の高さ A=この画像を使う場所。スポットを離れると A=0 の1画素に戻る */
export const RD = `uniform sampler2D tRd;uniform vec4 uRd;vec4 rdv(vec2 p){return textureLod(tRd,(p-uRd.xy)*uRd.z+.5,0.);}float rdy(vec2 p,float y){vec4 r=rdv(p);return mix(y,uRd.w+r.z,r.w);}`;
export const NONE = () => { const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; return t; };

/* 白線。x=中央からの横の距離(右が正) s=道のり h=車道の半分の幅 U=交差点の中心から hk=交差点の半分の長さ+64×種類 sd=道ごとの番号 f=1画素の大きさ
   ye=黄色い線の割合 md=中央の分離帯 */
export const LINES = `
  float ln(float x,float w,float f){return clamp((w+f-abs(x))/max(f,.02),0.,1.)*min(1.,w*2./max(f,.02));}
  float bx(float x,float a,float b,float f){return clamp((x-a)/f+.5,0.,1.)*clamp((b-x)/f+.5,0.,1.);}
  float dash(float s,float per,float on,float f){float x=abs(mod(s,per)-per*.5);return mix(clamp((on*.5-x)/max(f,.02)+.5,0.,1.),on/per,smoothstep(per*.2,per*.6,f));}
  float arrow(vec2 p,float tr,float f){if(p.y<0.||p.y>5.)return 0.;float a=abs(p.x),d;if(tr<.5)d=p.y<3.1?.085-a:.36*(5.-p.y)/1.9-a;else{float q=-p.x-.42;d=p.y<3.35?.085-a:-1.;d=max(d,min(.5-abs(p.y-3.35)*1.9,min(p.x+.5,.085-p.x)));if(q>0.)d=max(d,(1.-q/.62)*.42-abs(p.y-3.35)*.36);}return clamp(d/f+.5,0.,1.);}
  float marks(float x,float s,float h,float U,float hk,float sd,vec2 f,out float ye,out float md){
    float kd=floor(hk/64.),c=abs(U)-(hk-64.*kd),n=h>8.5?3.:h>5.6?2.:1.,lw=h/n,ax=abs(x),zb=kd>1.5?1.:kd>.5&&h>3.3?1.:0.,z0=kd>1.5?3.:1.8,zl=kd>1.5?4.:3.;
    float go=zb>.5?z0+zl+2.6:kd>.5?3.5:1.5,op=clamp((c-go)/f.y+.5,0.,1.),ap=step(0.,x*sign(U)),a=0.;ye=0.;md=0.;
    if(h>3.3){float ov=step(5.6,h),so=max(ov,step(.55,fract(sd*.37+.1)));if(n>2.5){md=bx(ax,-1.,.62,f.x)*op;a=ln(ax-.80,.075,f.x);}else{a=ln(x,.08,f.x)*mix(dash(s,10.,5.,f.y),1.,so);ye=so*step(fract(sd*.61+.2),mix(.75,.30,ov))*step(ax,.6);}}
    if(n>1.5){float k=clamp(floor(ax/lw+.5),1.,n-1.);a=max(a,ln(ax-k*lw,.075,f.x)*max(dash(s,12.,6.,f.y),ap*step(c,40.)*step(1.5,kd)));}
    a=max(a,ln(ax-h+(h>3.3?.58:.42),.075,f.x))*op;
    if(zb>.5){float st=mix(clamp((.25-abs(fract(x/.9)-.5))*.9/max(f.x,.01)+.5,0.,1.),.5,smoothstep(.25,.8,f.x));a=max(a,st*bx(c,z0,z0+zl,f.y)*step(ax,h-.25));}
    if(h>3.3||fract(sd*.43)>.5||kd>.5)a=max(a,ln(c-go+.5,.22,f.y)*ap*step(ax,h-.3)*step(max(.1,.8*step(2.5,n)),ax));
    if(kd>1.5&&h>4.2&&c>14.&&c<54.){float l=floor(min(ax/lw,n-1.));vec2 q=vec2(ax-(l+.5)*lw,c<30.?21.-c:54.-c);a=max(a,arrow(q,step(l,.5)*step(1.5,n),max(f.x,.02))*ap*(1.-smoothstep(.15,.5,f.x)));}
    return a;}`;
const PAINT = 'vec3(.60,.60,.58)', YEL = 'vec3(.58,.33,.045)';

/* 帯の頂点：節ごとに左右1点ずつ。wd=帯の半分の幅 */
function band(Q, buf, wd) {
  const p = [], q = [], u = [], ix = []; for (const w of Q) { const { h, e } = road(w), W = wd(h, e), sd = seed(w), O = stations(w, buf); let o = p.length / 3; O.forEach((t, k) => { for (const s of [-W, W]) { p.push(t[0] + t[3] * s, t[1], t[2] + t[4] * s); q.push(s, t[5]); u.push(h + 32 * sd, t[6], t[7], e); } if (k && t[5] - O[k - 1][5] > 1e-3) ix.push(o - 2, o, o - 1, o - 1, o, o + 1); o += 2; }); } return { p, q, u, ix };
}

/* 街全体の路面。足もとの細かい地面があるところは、そちらに任せて抜く */
export function lines(M, D, Q, buf) {
  const { p, q, u, ix } = band(Q, buf, (h, e) => e), g = new THREE.BufferGeometry(); for (let i = 1; i < p.length; i += 3) p[i] += .12; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 4)); g.setIndex(ix);
  const m = M.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...D.T }, vertexShader: BEND + `attribute vec2 aQ;attribute vec4 aU;varying vec3 vP;varying vec2 vQ;varying vec4 vU;void main(){vP=position;vQ=aQ;vU=aU;vec3 q=cameraPosition-position;gl_Position=${PV}vec4(bend(position+q*min(.02,.5/length(q))),1.);}`,
    fragmentShader: HASH + SKY + AIRU + RD + LINES + `uniform float uStreet,uAmb;uniform sampler2D l0,l1;uniform vec4 b0,b1;varying vec3 vP;varying vec2 vQ;varying vec4 vU;
      void main(){float d=distance(vP,cameraPosition);vec2 f=max(fwidth(vQ),vec2(.01));if(d>1500.||rdv(vP.xz).a>.5)discard;float sd=floor(vU.x/32.),h=vU.x-32.*sd,x=vQ.x,s=vQ.y,ax=abs(x),kd=floor(vU.z/64.),c=abs(vU.y)-(vU.z-64.*kd),n=h>8.5?3.:h>5.6?2.:1.,lw=h/n,ye,md,W_=vU.w;
        float a=marks(x,s,h,vU.y,vU.z,sd,f,ye,md)*(.62+.3*vn(vP.xz*.7)),nr=1.-smoothstep(150.,700.,d);
        vec2 u=(vP.xz-b0.xy)/b0.z;vec3 L=texture2D(l0,u).rgb;if(b1.w>.5){vec2 v=(vP.xz-b1.xy)/b1.z;if(max(abs(v.x-.5),abs(v.y-.5))<.48)L=textureLod(l1,v,.5).rgb;}L=L*L*7.;
        float rd=clamp((h-ax)/f.x+.5,0.,1.),grain=vn(vP.xz*3.3)*.5+vn(vP.xz*.35)*.5;vec3 asp=vec3(.088,.089,.092)*(.72+.56*grain)*(1.-.12*nr*exp(-pow((fract(ax/lw)-.5)*3.2,2.)));
        vec2 ti=fract(vec2(s,x)/vec2(.9,.9));float jt=max(step(.93,ti.x),step(.93,ti.y))*nr*(1.-smoothstep(.15,.5,f.x));vec3 wk=mix(vec3(.25,.24,.225),vec3(.27,.21,.17),step(.6,h1(floor(vP.xz/420.))))*(.8+.4*grain)*(1.-.25*jt);
        float cu=ln(ax-h-.1,.10,f.x)*step(0.,c);vec3 al=mix(wk,asp,rd);al=mix(al,vec3(.42),cu*.7);al=mix(al,vec3(.19,.188,.18)*(.8+.4*grain),md);al=mix(al,mix(${PAINT},${YEL},ye),a*rd);
        float al_=mix(.80*(1.-smoothstep(W_-1.2,W_,ax))*smoothstep(.5,2.5,c),.90,rd)*mix(1.,smoothstep(-.3,.3,c),step(.5,kd)*step(kd,1.5));al_*=1.-smoothstep(900.,1500.,d); /* 広い道に出る細い道は、広い道の車道の上には塗らない */
        vec3 col=al*(L*uStreet*1.25+domeL(vec3(0,1,0))*uAmb*.8+vec3(.038,.037,.037)*uStreet);gl_FragColor=vec4(air(col,vP),al_);}` });
  D.line = { geometry: g, L: chunks(g, m, 800) }; for (const o of D.line.L) { o.renderOrder = 2; D.vis.add(o); }
}

/* 足もとの地面に塗る道：アスファルト、街渠、縁石、歩道、点字ブロック、マンホール。戻り値は塗る割合。pv=歩道の舗装を、まわりの広場のまま残す割合 */
export const STREET = `
  float street(vec2 p,vec4 r,float pv,out vec3 al,out float ro){float F=r.x,G=r.y,w=clamp(fwidth(F),.004,2.),px=length(fwidth(p)),n=vn(p*.35)*.45+vn(p*3.3)*.35+vn(p*11.)*.2,Ws=G-F;
    float fine=((vn(p*38.)-.5)*.5*(1.-smoothstep(.008,.03,px))+(vn(p*97.)-.5)*.7*(1.-smoothstep(.003,.012,px)));
    al=vec3(.080,.080,.083)*(.68+.60*n+fine)*mix(.84,1.08,smoothstep(.35,.62,vn(p*.052+8.)));ro=.58;
    if(F>1.2){vec2 g=p/17.,i=floor(g),o=vec2(h1(i+1.3),h1(i+7.7))*.64+.18;float q=length((g-i-o)*17.);if(q<.5&&h1(i+4.1)<.5){float k=clamp((.34-q)/max(px,.004)+.5,0.,1.),z=.55+.45*step(.5,fract(q*14.))*(1.-smoothstep(.01,.05,px));al=mix(al,vec3(.060,.056,.052)*z,k);ro=mix(ro,.44,k);}}
    float gt=clamp((.46-F)/w+.5,0.,1.);al=mix(al,vec3(.170,.166,.158)*(.72+.52*n+fine*.6),gt);al*=1.-.42*exp(-pow((F-.03)/(.035+w*.6),2.))*min(1.,.05/w);
    float cb=clamp((-F)/w+.5,0.,1.),sw=clamp((-F-.17)/w+.5,0.,1.);al=mix(al,vec3(.275,.27,.255)*(.78+.4*n),cb);
    float S=clamp(G/w+.5,0.,1.);vec2 t=abs(fract(p/vec2(.6,.3))-.5);float jt=max(smoothstep(.485,.497,t.x),smoothstep(.47,.494,t.y))*(1.-smoothstep(.02,.10,px));vec3 wk=mix(vec3(.225,.215,.20),vec3(.215,.165,.135),step(.6,h1(floor(p/420.))))*(.78+.44*n)*(1.-.35*jt);al=mix(al,wk,sw);ro=mix(ro,.66,cb);
    float tc=-F-.17-1.25,tk=Ws>3.1&&F<0.?clamp((.15-abs(tc))/w+.5,0.,1.)*min(1.,.3/w):0.;vec3 tc_=vec3(.275,.205,.060)*(.75+.4*n);al=mix(al,tc_,tk);
    return max(1.-sw,max(S*sw*(1.-pv),tk*sw));}`;

/* 足もとの道の形を求める。use=道を塗れる場所か(1:陸 0:水の上 -1:自前の橋の上)。at=その場所の、車道の縁までの距離(内側が正) */
export function area(D, x, z, use) {
  const n = 512, d = .8, H = n * d / 2, x0 = x - H, z0 = z - H, b = D.tw.image.data, W = D.P.filter(w => { if (w.c !== 1 && w.c !== 2) return 0; for (let i = w.o * 4; i < (w.o + w.m) * 4; i += 4) if (abs(b[i] - x) < H + 40 && abs(b[i + 2] - z) < H + 40) return 1; return 0; });
  const { F, G } = shape(W, b, x0, z0, n, d, (a, c) => use(a, c) < 0); return { W, F, G, n, d, x, z, x0, z0, use, at: (a, c) => { const i = floor((a - x0) / d), j = floor((c - z0) / d); return i < 0 || j < 0 || i >= n || j >= n || use(a, c) <= 0 ? -60 : F[j * n + i]; } };
}
/* それを画像にする。hy=地面の高さ fy=高さの基準 */
export function field({ F, G, n, d, x, z, x0, z0, use }, fy, hy) {
  const H = n * d / 2, T = new Uint16Array(n * n * 4), hf = THREE.DataUtils.toHalfFloat; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = j * n + i, X = x0 + (i + .5) * d, Z = z0 + (j + .5) * d, r = max(abs(X - x), abs(Z - z)) / H; T[o * 4] = hf(F[o]); T[o * 4 + 1] = hf(G[o]); T[o * 4 + 2] = hf(hy(X, Z) - fy); T[o * 4 + 3] = hf(use(X, Z) > 0 ? max(0, min(1, (.97 - r) * 9)) : 0); }
  const t = new THREE.DataTexture(T, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { t, u: [x, z, 1 / (n * d), fy] };
}

/* 足もとの白線。地形にぴったり載せ、下の路面の明るさを何倍かにする塗り方で、街灯の光や影をそのまま受ける */
export function near(M, D, W, X, Z, Y) {
  const { p, q, u, ix } = band(W, D.tw.image.data, h => h), v = i => [p[i * 3], p[i * 3 + 2], q[i * 2], q[i * 2 + 1], u[i * 4], u[i * 4 + 1], u[i * 4 + 2]], T = [], x0 = X[0], x1 = X[X.length - 1], z0 = Z[0], z1 = Z[Z.length - 1]; for (let i = 0; i < ix.length; i += 3) { const t = [v(ix[i]), v(ix[i + 1]), v(ix[i + 2])]; if (t.every(a => a[0] < x0) || t.every(a => a[0] > x1) || t.every(a => a[1] < z0) || t.every(a => a[1] > z1)) continue; T.push(t); }
  const O = drape(T, X, Z, Y); if (!O.length) return null; const g = new THREE.BufferGeometry(), A = new Float32Array(O.length * 3), B = new Float32Array(O.length * 2), C = new Float32Array(O.length * 3); O.forEach((a, i) => { A.set(a.slice(0, 3), i * 3); B.set(a.slice(3, 5), i * 2); C.set(a.slice(5, 8), i * 3); });
  g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(B, 2)); g.setAttribute('aU', new THREE.BufferAttribute(C, 3));
  const m = M.mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, vertexShader: BEND + `attribute vec2 aQ;attribute vec3 aU;varying vec3 vP;varying vec2 vQ;flat varying float vH;varying vec2 vU;void main(){vP=position;vQ=aQ;vH=aU.x;vU=aU.yz;gl_Position=${PV}vec4(bend(position+vec3(0.,.004,0.)+(cameraPosition-position)*.006),1.);}`,
    fragmentShader: HASH + RD + LINES + `varying vec3 vP;varying vec2 vQ;flat varying float vH;varying vec2 vU;void main(){vec2 f=max(fwidth(vQ),vec2(.004)),p=vP.xz;vec4 r=rdv(p);if(r.a<=.5)discard;float px=length(fwidth(p)),sd=floor(vH/32.),h=vH-32.*sd,ye,md,a=marks(vQ.x,vQ.y,h,vU.x,vU.y,sd,f,ye,md);
      float in_=1.-smoothstep(.35,1.1,r.x-(h-abs(vQ.x))),w=.70+.34*vn(p*.7);w*=1.-.55*smoothstep(.62,.80,vn(p*vec2(5.,5.))*.6+vn(p*19.)*.4)*(1.-smoothstep(.02,.08,px));a*=in_*w;md*=in_;if(a+md<.004)discard; /* ほかの道の車道の中には引かない */
      vec3 k=mix(vec3(5.4,5.4,5.0),vec3(5.0,2.4,-.35),ye)*a;k=max(k,vec3(1.25)*md);gl_FragColor=vec4(k,1.);}` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
}
