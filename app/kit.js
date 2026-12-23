// 足もとの部品：床、柵、街灯、ベンチ、人、木。近くの灯具の光と影を受ける。座標は目の位置からの相対(m)
import * as THREE from 'three';
import { HASH, SKY, AIRU, ACROSS } from './air.js';
import { LMAP, LAMPS, BLADE } from './ground.js';

const V3 = THREE.Vector3, norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const rand = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* 素材の番号 */
export const M_ = { paint: 0, wood: 1, stone: 2, brick: 3, conc: 4, asph: 5, grass: 6, lamp: 7, metal: 8, flood: 9 };

const VREL = 'uniform vec3 uEye;', POS = 'projectionMatrix*vec4(mat3(viewMatrix)*';
/* 物の明るさ：街灯の照度、空、近くの灯具、映り込み */
const LIT = HASH + SKY + AIRU + LMAP + LAMPS + `uniform float uAmb,uStreet,uLit;
  vec3 env(vec3 r){vec3 c=r.y>0.?sky(r):vec3(.030,.027,.024)*uStreet;return c+vec3(.17,.135,.10)*uStreet*exp(-abs(r.y-.03)*11.)*(.35+1.3*vn(vec2(atan(r.x,r.z)*9.,r.y*7.)));}
  vec3 lit(vec3 al,float ro,float ks,float met,vec3 P,vec3 N,vec3 V,float ao,float wrap){vec3 L=lsat(lcut(P.xz+N.xz*.8,1.,1.5))*uStreet,sk=domeL(N)*uAmb,sp;vec3 e=lampLit(P,N,V,ro,ks,wrap,sp)*uStreet;
    vec3 d=L*(N.y>0.?mix(.42,1.05,N.y):mix(.42,.20,-N.y))+sk*(.78+.42*N.y)+vec3(.034,.033,.034)*uStreet*(.8+.2*N.y);vec3 r=reflect(-V,N),tn=mix(vec3(1.),al*1.9,met);float F=wrap>.3?ks*.4:ks+(1.-ks)*pow(1.-max(0.,dot(N,V)),5.);
    return al*(1.-met*.85)*(d*ao+e*.62)+(sp*.9*uStreet+mix(env(r),domeL(r)+vec3(.045,.038,.030)*uStreet,step(0.,r.y)*min(ro*1.3,.8))*F*(1.-ro*ro)*ao)*tn;}`;

export class Kit {
  constructor(M, eye) { this.M = M; this.eye = eye; this.P = []; this.N = []; this.C = []; this.U = []; this.Q = []; this.T = []; this.GP = []; this.GN = []; this.lamps = []; this.dots = []; this.ppl = []; this.wk = []; this.trs = []; this.ao = []; }
  /* 四角い面。uv は m 単位。u0 を向きにそろえる */
  quad(a, b, c, d, col, m = 0, ro = .6, uv) {
    const n = norm(cross(sub(b, a), sub(d, a))), u = uv || (Math.abs(n[1]) > .6 ? [a, b, c, d].map(p => [p[0], p[2]]) : (() => { const t = norm(sub(b, a)); return [a, b, c, d].map(p => { const q = sub(p, a); return [q[0] * t[0] + q[1] * t[1] + q[2] * t[2], p[1]]; }); })());
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = [a, b, c, d][i]; this.P.push(...p); this.N.push(...n); this.C.push(...col); this.U.push(...u[i]); this.Q.push(m, ro); }
  }
  /* 向きのある箱。(x,y,z)=底の中心 az=長手の向き(北0・時計回り) l=長手 w=幅 h=高さ */
  box(x, y, z, l, h, w, az, col, m = 0, ro = .6, top = col) {
    const s = Math.sin(az), c = -Math.cos(az), p = (i, j, k) => [x + s * i * l / 2 - c * j * w / 2, y + k, z + c * i * l / 2 + s * j * w / 2], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; this.quad(p(...a, 0), p(...b, 0), p(...b, h), p(...a, h), col, m, ro); }
    const uv = q.map(([i, j]) => [i * l / 2, j * w / 2]); this.quad(p(-1, -1, h), p(1, -1, h), p(1, 1, h), p(-1, 1, h), top, m, ro, uv);
  }
  /* ろくろで挽いた形。prof=[[半径,高さ]…] */
  lathe(x, y, z, prof, n, col, m = 0, ro = .5) { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, q = (r, t, h) => [x + Math.sin(t) * r, y + h, z - Math.cos(t) * r]; for (let k = 0; k + 1 < prof.length; k++) { const [r0, h0] = prof[k], [r1, h1] = prof[k + 1], A = q(r0, a, h0), B = q(r0, b, h0), C = q(r1, b, h1), D = q(r1, a, h1), sl = Math.atan2(r0 - r1, h1 - h0 || 1e-6), nn = t => [Math.sin(t) * Math.cos(sl), Math.sin(sl), -Math.cos(t) * Math.cos(sl)], na = nn(a), nb = nn(b); for (const [p, w] of [[A, na], [B, nb], [C, nb], [A, na], [C, nb], [D, na]]) { this.P.push(...p); this.N.push(...w); this.C.push(...col); this.U.push(p[0] + p[2], p[1]); this.Q.push(m, ro); } } } }
  /* 鋼管・柱。遠くでも1画素より細くならない */
  tube(a, b, r, col, met = 1) { this.T.push(...a, r, ...b, met, ...col); }
  glass(a, b, c, d) { const n = norm(cross(sub(b, a), sub(d, a))); for (const p of [a, b, c, a, c, d]) { this.GP.push(...p); this.GN.push(...n); } }
  /* 灯具：I=強さ。床の1.5倍ほど離れた所で、街灯の下の明るさになる */
  lamp(p, I, col, r = .16, dot = 1) { this.lamps.push({ p, I, c: col }); if (dot) this.dots.push(...p, ...col, Math.min(3.2, .5 + I * .05) * dot, r); }
  person(x, y, z, yaw, seed, pose = 0) { this.ppl.push([x, y, z, yaw, seed, pose]); this.ao.push([x, z, .42]); }
  /* 行ったり来たり歩く人。len=歩く長さ v=速さ */
  walker(x, y, z, yaw, seed, len, v) { this.wk.push([x, y, z, yaw, seed, len, v]); }
  tree(x, y, z, h, r, seed, kind = 0) { this.trs.push([x, y, z, h, r, seed, kind]); if (!kind) this.ao.push([x, z, .5 + r * .15]); }

  /* ───────── 組み立て ───────── */
  uni(o = {}) { return { ...this.D.T, ...this.lu, ...o }; }
  build(D, G, lu) {
    this.D = D; this.lu = lu; const M = this.M, F = (a, n) => new THREE.Float32BufferAttribute(a, n), add = (g, m, ro = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ro; G.add(o); return o; }; this.cast = [];
    if (this.P.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.P, 3)); g.setAttribute('normal', F(this.N, 3)); g.setAttribute('aC', F(this.C, 3)); g.setAttribute('uv', F(this.U, 2)); g.setAttribute('aM', F(this.Q, 2));
      const o = add(g, M.mat({ side: THREE.DoubleSide, uniforms: this.uni(), vertexShader: VREL + `attribute vec3 aC;attribute vec2 aM;varying vec3 vP,vN,vC;varying vec2 vU;flat varying vec2 vM;void main(){vP=position+uEye;vN=normal;vC=aC;vU=uv;vM=aM;gl_Position=${POS}position,1.);}`, fragmentShader: LIT + SOLID })); this.cast.push([g, 0]);
    }
    if (this.T.length) {
      const n = this.T.length / 11, S = 8, p = [], q = [], ib = new THREE.InstancedInterleavedBuffer(new Float32Array(this.T), 11), g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < S; i++) { const a = i / S * 6.28319; p.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); const j = i * 2, k = (i * 2 + 2) % (S * 2); q.push(j, k, j + 1, k, k + 1, j + 1); }
      g.setAttribute('position', F(p, 3)); g.setIndex(q); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.setAttribute('iK', new THREE.InterleavedBufferAttribute(ib, 3, 8)); g.instanceCount = n;
      add(g, M.mat({ transparent: true, uniforms: this.uni(), vertexShader: VREL + `attribute vec4 iA,iB;attribute vec3 iK;uniform float uPx;varying vec3 vP,vN,vC;varying float vF;flat varying float vM;` + TUBEV + `void main(){vec3 n;vec3 c=tubeC(n);float mn=max(length(c),.05)/uPx*.52,r=max(iA.w,mn);vF=min(1.,iA.w/mn);c+=n*r;vN=n;vC=iK;vM=iB.w;vP=c+uEye;gl_Position=${POS}c,1.);}`,
        fragmentShader: LIT + `varying vec3 vP,vN,vC;varying float vF;flat varying float vM;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);vec3 c=lit(vC*(.92+.16*vn(vP.xy*3.+vP.z)),vM>.5?.34:.6,vM>.5?.55:.04,vM,vP,N,V,.9,0.);gl_FragColor=vec4(clamp(air(c,vP),0.,12.),vF);}` }), 1); this.cast.push([g, 1]);
    }
    if (this.GP.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', F(this.GP, 3)); g.setAttribute('normal', F(this.GN, 3)); add(g, M.mat({ side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.uni(), vertexShader: VREL + `varying vec3 vP,vN;void main(){vP=position+uEye;vN=normal;gl_Position=${POS}position,1.);}`, fragmentShader: LIT + ACROSS + `uniform vec2 uBh;varying vec3 vP,vN;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;float F=.045+.955*pow(1.-max(0.,dot(N,V)),5.);vec3 sp,r=reflect(-V,N);lampLit(vP,N,V,.12,.05,0.,sp);vec3 e=across(r,N,vP.xz,uBh.x,uBh.y,vec3(.040,.036,.032)*uStreet,domeL(vec3(-r.x,0.,-r.z))*uAmb,0.)+vec3(.17,.135,.10)*uStreet*exp(-abs(r.y-.03)*11.)*(.2+.8*vn(vec2(atan(r.x,r.z)*9.,r.y*7.)));vec3 c=e*F*.8+min(sp,vec3(2.))*uStreet*.35;gl_FragColor=vec4(c,.05+F*.55);}` }), 3); }
    if (this.dots.length) { const n = this.dots.length / 8, p = new Float32Array(n * 3), c = new Float32Array(n * 4), r = new Float32Array(n); for (let i = 0; i < n; i++) { const d = this.dots, o = i * 8; for (let k = 0; k < 3; k++) { p[i * 3 + k] = d[o + k] + this.eye[k]; c[i * 4 + k] = d[o + 3 + k]; } c[i * 4 + 3] = d[o + 6]; r[i] = d[o + 7]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); g.setAttribute('aR', new THREE.BufferAttribute(r, 1)); const o = new THREE.Points(g, M.ptMat('put(position,aC.rgb,aC.a*uStreet,aR*2.6,.35);', 'attribute vec4 aC;attribute float aR;')); o.frustumCulled = false; o.renderOrder = 6; o.userData.r = 1; G.add(o); }
    if (this.ppl.length) this.people(add, this.ppl, 0); if (this.wk.length) this.people(add, this.wk, 1); if (this.trs.length) this.trees(add);
  }
  people(add, L, walk) {
    const M = this.M, g = personGeo(), I = new THREE.InstancedBufferGeometry(), F = (a, n) => new THREE.InstancedBufferAttribute(new Float32Array(a), n); for (const k of ['position', 'normal', 'aP']) I.setAttribute(k, g.attributes[k]); I.setIndex(g.index); const a = [], b = []; for (const p of L) { a.push(p[0], p[1], p[2], p[3]); b.push(p[4], p[5]); } I.setAttribute('iA', F(a, 4)); I.setAttribute('iB', F(b, 2)); if (walk) I.setAttribute('iV', F(L.map(p => p[6]), 1)); I.instanceCount = L.length;
    // 歩く人は、端まで行くと向きを変えて戻る
    const go = 'attribute float iV;void stroll(out vec3 o,out float yaw,out float ph){float L=iB.y,s=uTime*iV+iB.x*2.*L,c=mod(s,2.*L),q=c<L?c:2.*L-c,t=c<L*.5?1.+smoothstep(-.35,.35,c):c<L*1.5?smoothstep(L-.35,L+.35,c):1.+smoothstep(2.*L-.35,2.*L+.35,c);yaw=iA.w+3.14159*t;o=iA.xyz+vec3(sin(iA.w),0.,-cos(iA.w))*(q-L*.5);ph=s*4.4;}';
    add(I, M.mat({ side: THREE.DoubleSide, uniforms: this.uni(), vertexShader: VREL + 'uniform float uTime;attribute vec4 iA;attribute vec2 iB;attribute vec2 aP;varying vec3 vP,vN;varying vec2 vQ;flat varying float vS;' + PERSONV + (walk ? go : '') + `void main(){vec3 p,n,o=iA.xyz;float yw=iA.w,ph=0.;${walk ? 'stroll(o,yw,ph);' : ''}person(position,normal,aP,iB.x,${walk ? '0.' : 'iB.y'},ph,p,n);float c=cos(yw),s=sin(yw);p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+o;vN=vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c);vP=p+uEye;vQ=vec2(aP.x,position.y);vS=iB.x;gl_Position=${POS}p,1.);}`, fragmentShader: LIT + 'varying vec3 vP,vN;varying vec2 vQ;flat varying float vS;' + PERSONF + `void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;vec3 em,al=dressC(vQ,vS,N,em);vec3 c=lit(al,.7,.035,0.,vP,N,V,.95,.25)+em;gl_FragColor=vec4(air(c,vP),1.);}` })); if (!walk) { this.cast.push([I, 2]); return; }
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); q.setIndex([0, 2, 1, 0, 3, 2]); for (const k of ['iA', 'iB', 'iV']) q.setAttribute(k, I.attributes[k]); q.instanceCount = L.length;
    add(q, M.mat({ side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: VREL + 'uniform float uTime;attribute vec4 iA;attribute vec2 iB;varying vec2 vU;' + go + `void main(){vec3 o;float yw,ph;stroll(o,yw,ph);vU=position.xz;vec3 p=o+vec3(position.x*.55,.012,position.z*.55);gl_Position=${POS}p*.998,1.);}`, fragmentShader: 'varying vec2 vU;void main(){gl_FragColor=vec4(0.,0.,0.,.62*(1.-smoothstep(.1,1.,length(vU))));}', uniforms: { uEye: this.lu.uEye } }), 2);
  }
  trees(add) {
    const M = this.M, by = new Map(); for (const t of this.trs) { const k = t[6] * 10 + Math.floor(t[5] * 977 % (t[6] ? 1 : 3)); let a = by.get(k); if (!a) by.set(k, a = []); a.push(t); }
    if (!M._leaf) M._leaf = leafTex(M.small ? 128 : 256); this.lu.tLeaf = { value: M._leaf };
    const m = M.mat({ side: THREE.DoubleSide, alphaToCoverage: true, uniforms: this.uni(), vertexShader: VREL + `attribute vec4 iA,iB;attribute vec3 aT;uniform float uTime;varying vec3 vP,vN;varying vec2 vU;varying vec3 vT;flat varying float vS;` + TREEV + `void main(){vec3 n,p=treeP(n);vN=n;vP=p+uEye;vU=uv;vT=aT;vS=iB.x;gl_Position=${POS}p,1.);}`,
      fragmentShader: LIT + `uniform sampler2D tLeaf;varying vec3 vP,vN;varying vec2 vU;varying vec3 vT;flat varying float vS;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float a=1.;vec3 al;float wr=0.,ao=vT.y;
        if(vT.x>.5){vec4 q=texture2D(tLeaf,vU);a=clamp((q.a-.42)/max(fwidth(q.a),.02)+.5,0.,1.);if(a<.05)discard;float k=h1(vec2(vS*31.,vT.z*57.));al=mix(vec3(.038,.050,.027),vec3(.072,.080,.041),k)*mix(.55,1.45,q.r);al=mix(al,al*vec3(1.35,1.05,.7),step(.72,vS)*.6);wr=.55;}
        else{al=vec3(.105,.088,.070)*(.65+.7*vn(vec2(vU.x*9.,vU.y*2.)));if(dot(N,V)<0.)N=-N;}
        vec3 c=lit(al,vT.x>.5?.62:.85,.03,0.,vP,N,V,ao,wr);if(vT.x>.5)c*=mix(.55,1.,ao);gl_FragColor=vec4(clamp(air(c,vP),0.,12.),a);}` });
    for (const [k, a] of by) { const kd = Math.floor(k / 10), g = treeGeo(k + 3, kd, M.small), I = new THREE.InstancedBufferGeometry(); for (const n of ['position', 'normal', 'uv', 'aT']) I.setAttribute(n, g.attributes[n]); I.setIndex(g.index); const x = [], y = []; for (const t of a) { x.push(t[0], t[1], t[2], t[3]); y.push(t[5], t[4], t[5] * 40 % 6.28, 0); } I.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(x), 4)); I.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(y), 4)); I.instanceCount = a.length; add(I, m); this.cast.push([I, 3, g.userData.sh]); }
  }
  /* 灯具3つ分の影と、物の根もとの暗がりを、真上から見た1枚の絵にする */
  shadow(r, S, f) {
    const L = this.lu.uLp.value, z = this.M.small ? 512 : 1024, t = new THREE.WebGLRenderTarget(z, z, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), sc = new THREE.Scene(), cam = new THREE.Camera(), old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(), ac = r.autoClear;
    const mk = (kind, l, i) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor, uniforms: { uL: { value: l }, uS: { value: S }, uF: { value: f }, uK: { value: new THREE.Vector4(...[0, 1, 2, 3].map(k => k === i ? 0 : 1)) }, tLeaf: this.lu.tLeaf || { value: null }, uTime: { value: 0 } },
      vertexShader: 'uniform vec3 uL;uniform float uS,uF;varying vec2 vU;varying float vK;varying vec3 vO;' + [`void main(){vec3 p=position;vK=0.;vU=vec2(0.);`, 'attribute vec4 iA,iB;' + TUBEV + 'void main(){vec3 n;vec3 p=tubeC(n);p+=n*max(iA.w,.02);vK=0.;vU=vec2(0.);', 'attribute vec4 iA;attribute vec2 iB;attribute vec2 aP;' + PERSONV + 'void main(){vec3 p,n;person(position,normal,aP,iB.x,iB.y,0.,p,n);float c=cos(iA.w),s=sin(iA.w);p=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+iA.xyz;vK=0.;vU=vec2(0.);', 'attribute vec4 iA,iB;attribute vec3 aT;uniform float uTime;' + TREEV + 'void main(){vec3 n,p=treeP(n);vK=aT.x;vU=uv;'][kind] + `float w=uL.y-p.y;vec2 q=uL.xz*w+(p.xz-uL.xz)*(uL.y-uF);if(p.y<uF+.015)w=-1.;vO=p-uL;gl_Position=vec4(q/uS,0.,w);}`,
      fragmentShader: 'uniform vec4 uK;uniform sampler2D tLeaf;varying vec2 vU;varying float vK;varying vec3 vO;void main(){if(dot(vO,vO)<.36)discard;if(vK>.5&&texture2D(tLeaf,vU).a<.45)discard;gl_FragColor=uK;}' });
    r.autoClear = false; r.setRenderTarget(t); r.setClearColor(0xffffff, 1); r.clear(); const ms = [];
    for (let i = 0; i < 3; i++) { if (!(L[i].w > 0)) continue; const l = new V3(L[i].x - this.eye[0], L[i].y - this.eye[1], L[i].z - this.eye[2]); if (l.y < f + .3) continue; for (const [g, kind, from] of this.cast) { if (from) g.setDrawRange(from, Infinity); // 低木の影は、葉の一部と芯だけで足りる
      const m = mk(kind, l, i), o = new THREE.Mesh(g, m); o.frustumCulled = false; sc.add(o); ms.push(m); } }
    if (this.ao.length) { const p = [], u = []; for (const [x, z_, q] of this.ao) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push((x + a * q * 1.6) / S, (z_ + b * q * 1.6) / S, 0); u.push(a, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;void main(){float d=length(vU);gl_FragColor=vec4(1.,1.,1.,1.-.72*(1.-smoothstep(.1,1.,d)));}' }), o = new THREE.Mesh(g, m); o.frustumCulled = false; sc.add(o); ms.push(m); }
    if (sc.children.length) r.render(sc, cam); for (const c of this.cast) c[0].setDrawRange(0, Infinity); r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac; ms.forEach(m => m.dispose()); return t;
  }
}

/* ───────── シェーダーの部品 ───────── */
const TUBEV = `vec3 tubeC(out vec3 n){vec3 d=normalize(iB.xyz-iA.xyz),u=normalize(abs(d.y)>.95?cross(d,vec3(1,0,0)):cross(d,vec3(0,1,0))),w=cross(d,u);n=u*position.x+w*position.y;return mix(iA.xyz,iB.xyz,position.z);}`;
const TREEV = `vec3 treeP(out vec3 n){float c=cos(iB.z),s=sin(iB.z);vec3 p=position*vec3(iB.y,iA.w,iB.y);if(aT.x>.5){float w=uTime*.9+iB.x*40.+aT.z*9.;p+=vec3(sin(w),.4*sin(w*1.7+2.),cos(w*.8))*.018*iB.y*smoothstep(.2,1.,position.y);}n=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c);return vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+iA.xyz;}`;
/* 人：aP.x=体の部分(0,1脚 2胴 3,4腕 5頭 6髪 7靴 8鞄 9電話) aP.y=関節の高さ */
export const PERSONV = `mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
  void person(vec3 q,vec3 m,vec2 pt,float sd,float pose,float ph,out vec3 p,out vec3 n){float h=.92+.15*fract(sd*7.31);p=q;n=m;float k=pt.x,a=0.;if(k<.5)a=sin(ph)*.52;else if(k<1.5)a=-sin(ph)*.52;else if(k>2.5&&k<3.5)a=-sin(ph)*.42+(pose>.5&&pose<1.5?-1.18:0.);else if(k>3.5&&k<4.5)a=sin(ph)*.42+(pose>.5&&pose<1.5?-1.18:0.);
    if(k>8.5){if(pose<.5||pose>1.5)p=vec3(0.,1.2,0.);}else if(k>7.5&&fract(sd*3.77)<.55)p=vec3(0.,1.1,0.);if(k<1.5||k>6.5&&k<7.5){float y0=.86;if(k>6.5)a=(q.x>0.?-1.:1.)*sin(ph)*.52;p.y-=y0;p.yz=rt(a)*p.yz;n.yz=rt(a)*n.yz;p.y+=y0;}else if(k>2.5&&k<4.5){float y0=1.36;p.y-=y0;p.yz=rt(a)*p.yz;n.yz=rt(a)*n.yz;p.y+=y0;}float g=fract(sd*5.17);p.xz*=k>1.5&&k<2.5?mix(.92,1.08,g):1.;p*=h;}`;
export const PERSONF = `vec3 dressC(vec2 q,float s,vec3 N,out vec3 em){float k=q.x,h=fract(s*13.7),g=fract(s*29.3);em=vec3(0);vec3 coat=h<.26?vec3(.030,.031,.036):h<.42?vec3(.20,.165,.12):h<.55?vec3(.040,.050,.085):h<.68?vec3(.34,.33,.31):h<.78?vec3(.075,.080,.070):h<.84?vec3(.105,.030,.030):h<.92?vec3(.115,.085,.055):vec3(.11,.11,.12);vec3 pan=g<.6?vec3(.028,.031,.042):g<.85?vec3(.05,.048,.046):vec3(.16,.14,.115);
  if(k<1.5)return pan;if(k<2.5)return q.y<.80&&g>.3?pan:coat;if(k<4.5)return q.y<.84?vec3(.36,.24,.17):coat*.94;if(k<5.5)return vec3(.38,.255,.18);if(k<6.5)return h<.8?vec3(.020,.016,.014):vec3(.075,.045,.026);if(k<7.5)return vec3(.03);if(k<8.5)return g<.5?vec3(.05,.045,.04):vec3(.24,.17,.10);em=vec3(.55,.68,.85)*step(N.y,.95)*.55;return vec3(.02);}`;
/* 床や台など。素材ごとの模様 */
const SOLID = BLADE + `varying vec3 vP,vN,vC;varying vec2 vU;flat varying vec2 vM;uniform sampler2D tSh;uniform vec4 uSh;
  float jnt(vec2 p,vec2 s,float sh,out float id){vec2 q=p/s;q.x+=sh*mod(floor(q.y),2.);vec2 i=floor(q),f=fract(q),e=min(f,1.-f)*s,w=fwidth(p);id=h1(i+3.7);float W=max(w.x/s.x,w.y/s.y);return (1.-smoothstep(.003,.010+max(w.x,w.y)*.9,min(e.x,e.y)))*(1.-smoothstep(.12,.55,W));}
  void main(){vec3 N=normalize(vN),V=cameraPosition-vP;float d=length(V);V/=d;if(dot(N,V)<0.)N=-N;float m=vM.x;if(m>6.5&&m<7.5){gl_FragColor=vec4(clamp(air(vC*mix(.18,1.,uStreet),vP),0.,14.),1.);return;}
    vec3 al=vC;float ro=vM.y,ks=.04,met=0.,ao=1.;vec2 p=vU,w=fwidth(p);float nf=1.-smoothstep(8.,40.,d),n=vn(p*.7)*.5+vn(p*3.1)*.3+vn(p*11.)*.2;
    if(m<.5)al*=.90+.2*n;
    else if(m<1.5){float W=.145,l=3.6,r=floor(p.y/W),x=p.x+h1(vec2(r,3.1))*l,k=floor(x/l);vec2 f=vec2(fract(x/l)*l,fract(p.y/W)*W);float e=min(f.y,W-f.y),ex=min(f.x,l-f.x),s=h1(vec2(r,k)+.7),fd=1.-smoothstep(.25,.9,w.y/W);float gp=max(1.-smoothstep(.0025,.006+w.y,e),(1.-smoothstep(.002,.005+w.x,ex))*.8)*fd;
      float g=vn(vec2(x*1.9+s*40.,p.y*64.))*.6+vn(vec2(x*7.,p.y*170.+s*9.))*.4;float gd=1.-smoothstep(.004,.02,w.y);al*=mix(1.,mix(.70,1.26,s),fd)*mix(1.,.72+.56*g,gd)*(.86+.28*n);al=mix(al,vec3(dot(al,vec3(.35,.5,.15)))*vec3(1.02,1.,.96),.35*vn(p*vec2(.5,1.7)+s*3.));
      float sc=0.;{vec2 q=vec2(mod(x,.9)-.45,abs(f.y-W*.5)-W*.27);sc=1.-smoothstep(.0035,.006+w.x,length(q));}al*=1.-.55*sc*fd;al*=1.-.93*gp;ro=mix(.44,.62,n);float b=smoothstep(.012,.0,e)*sign(f.y-W*.5)*fd;if(N.y>.7){N=normalize(N+vec3(0.,0.,0.)+(g-.5)*.10*gd*vec3(1.,0.,1.));}ao=1.-.6*gp;}
    else if(m<2.5){float id;float j=jnt(p,vec2(.9,.45),.5,id);al*=mix(1.,.82+.36*id,1.-smoothstep(.3,1.,w.x/.45))*(.84+.32*n)*(1.-.34*j);ro=mix(.38,.58,n);}
    else if(m<3.5){float id;float j=jnt(p,vec2(.23,.076),.5,id);al*=mix(1.,.62+.76*id,1.-smoothstep(.3,1.,w.x/.08))*(.82+.36*n);al=mix(al,vec3(.20,.19,.175),j*.8);ro=.8;}
    else if(m<4.5){float st=vn(vec2(p.x*2.3,p.y*.16+3.));al*=(.74+.52*n)*(1.-.30*smoothstep(.5,.85,st)*step(N.y,.6));if(N.y<.6){float y=vP.y;al*=mix(.34,1.,smoothstep(.15,1.05,y+.25*vn(vec2(p.x*1.3,1.))));al=mix(al,al*vec3(.72,.86,.62),1.-smoothstep(.5,1.2,y));}ro=.78;}
    else if(m<5.5){float g=vn(p*31.)*.5+vn(p*67.)*.5;al*=(.72+.4*n)*mix(1.,.6+.8*g,nf);ro=.55;}
    else if(m<6.5){float px=length(fwidth(p));vec3 k=1.-smoothstep(vec3(.25),vec3(.9),px*vec3(20.,46.,110.));float a=(vn(p*vec2(21.,9.))+vn(p*vec2(9.,27.)+7.)-1.)*k.x*.55+(vn(p*vec2(52.,17.)+3.)+vn(p*vec2(15.,58.))-1.)*k.y*.75+(vn(p*vec2(120.,44.))-.5)*k.z*.9;al=mix(vec3(.034,.043,.023),vec3(.072,.075,.043),n)*max(.16,1.+a*.6+blade(vP,bladeW(vP)));ro=.95;}
    else if(m<8.5){met=1.;ks=.5;al*=.9+.2*vn(p*vec2(2.,40.));}
    vec3 fl=vec3(0);if(m>8.5)fl=vC*uStreet*(.55+.75*clamp(.5-N.y*.5,0.,1.)+.35*abs(N.x))*(.82+.36*vn(p*.23));
    gSv=vec4(1.);if(N.y>.6&&uSh.w>.5){vec2 u=(vP.xz-uSh.xy)/uSh.z;if(max(abs(u.x-.5),abs(u.y-.5))<.5&&abs(vP.y-uSh.w+100.)<.5){vec4 s=texture2D(tSh,vec2(u.x,u.y),.7);gSv.xyz=s.rgb;ao*=s.a;}}
    vec3 c=lit(al,ro,ks,met,vP,N,V,ao,0.)+fl;gl_FragColor=vec4(clamp(air(c,vP),0.,12.),1.);}`;

/* 人の形：楕円の輪を積んで作る */
let _pg; export function personGeo() {
  if (_pg) return _pg; const P = [], N = [], A = [], I = [], S = 10;
  const loft = (R, k, y0 = 0) => { const b = P.length / 3, n = R.length; R.forEach(([x, y, z, rx, rz], i) => { const [xa, ya, za, ra] = R[Math.max(0, i - 1)], [xb, yb, zb, rb] = R[Math.min(n - 1, i + 1)], sl = (ra - rb) / (Math.abs(yb - ya) + 1e-4) * Math.sign(yb - ya || 1); for (let j = 0; j < S; j++) { const a = j / S * 6.28319, c = Math.cos(a), s = Math.sin(a), nn = norm([c / (rx + 1e-3), sl * 6, s / (rz + 1e-3)].map((v, q) => q === 1 ? Math.max(-3, Math.min(3, sl)) * 6 : v * .06 * 10)); P.push(x + c * rx, y, z + s * rz); N.push(...nn); A.push(k, y0); } }); for (let i = 0; i + 1 < n; i++) for (let j = 0; j < S; j++) { const p = b + i * S + j, q = b + i * S + (j + 1) % S; I.push(p, p + S, q, q, p + S, q + S); } };
  for (const s of [-1, 1]) { const k = s < 0 ? 0 : 1; loft([[s * .085, .05, .01, .045, .05], [s * .085, .28, .0, .052, .058], [s * .087, .50, 0, .058, .064], [s * .088, .88, 0, .085, .09]], k); loft([[s * .085, 0, -.03, .046, .12], [s * .085, .045, -.03, .046, .12], [s * .085, .085, .005, .042, .06], [s * .085, .1, .01, .01, .01]], 7); const a = s < 0 ? 3 : 4; loft([[s * .20, 1.41, 0, .035, .035], [s * .225, 1.37, 0, .058, .06], [s * .25, 1.10, .01, .046, .05], [s * .262, .87, -.02, .037, .040], [s * .262, .82, -.025, .030, .034], [s * .262, .74, -.03, .026, .036], [s * .262, .70, -.03, .008, .012]], a); }
  loft([[0, .62, 0, .175, .125], [0, .80, 0, .180, .130], [0, 1.0, 0, .168, .115], [0, 1.22, 0, .195, .125], [0, 1.36, 0, .205, .115], [0, 1.43, 0, .13, .085], [0, 1.47, 0, .062, .062]], 2); loft([[0, 1.44, 0, .05, .052], [0, 1.50, -.01, .05, .055], [0, 1.53, -.018, .062, .074], [0, 1.58, -.015, .076, .090], [0, 1.64, -.008, .077, .092], [0, 1.70, 0, .058, .072], [0, 1.725, 0, .01, .012]], 5);
  loft([[0, 1.50, .035, .070, .062], [0, 1.58, .022, .089, .090], [0, 1.65, .010, .090, .100], [0, 1.71, .006, .070, .082], [0, 1.745, .004, .012, .014]], 6); loft([[.235, .74, .02, .05, .13], [.235, .76, .02, .06, .15], [.235, .98, .02, .055, .13], [.235, 1.0, .02, .01, .02]], 8); loft([[0, 1.24, -.56, .04, .005], [0, 1.245, -.56, .04, .005], [0, 1.39, -.565, .04, .005]], 9);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); return _pg = g;
}

/* 葉のかたまりの絵 */
function leafTex(n) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), R = rand(77); x.clearRect(0, 0, n, n); for (let i = 0; i < 150; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * .40 * n, l = n * (.055 + .05 * R()), k = Math.floor(70 + 185 * (i / 150) * (.55 + .45 * R())); x.save(); x.translate(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); x.rotate(a + (R() - .5) * 2.4); x.fillStyle = `rgb(${k},${k},${k})`; x.beginPath(); x.moveTo(-l, 0); x.quadraticCurveTo(0, -l * .62, l, 0); x.quadraticCurveTo(0, l * .62, -l, 0); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}
/* 木の形：幹と枝、枝先の葉の面。高さ1・枝張りの半径1に正規化。kind 1=低木 */
const TG = new Map(); function treeGeo(seed, kind, small) {
  const key = seed + '|' + kind + '|' + small; if (TG.has(key)) return TG.get(key); const R = rand(seed * 7919 + 13), P = [], N = [], U = [], T = [], I = [], S = 6;
  const seg = (a, b, r0, r1) => { const d = norm(sub(b, a)), u = norm(cross(d, Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u), o = P.length / 3; for (const [q, r, v] of [[a, r0, 0], [b, r1, 1]]) for (let i = 0; i <= S; i++) { const t = i / S * 6.28319, n = [0, 1, 2].map(k => u[k] * Math.cos(t) + w[k] * Math.sin(t)); P.push(q[0] + n[0] * r * 2.4, q[1] + n[1] * r, q[2] + n[2] * r * 2.4); N.push(...n); U.push(i / S, v * 3 + q[1] * 9); T.push(0, .85 - .35 * Math.min(1, q[1] * 1.6), 0); } for (let i = 0; i < S; i++) { const p = o + i; I.push(p, p + 1, p + S + 1, p + 1, p + S + 2, p + S + 1); } };
  const tips = [], cy = kind ? .38 : .64, ry = kind ? .56 : .36;
  if (!kind) {
    const th = .26 + R() * .08, b0 = [(R() - .5) * .05, th, (R() - .5) * .05]; seg([0, -.02, 0], [b0[0] * .4, th * .5, b0[2] * .4], .021, .017); seg([b0[0] * .4, th * .5, b0[2] * .4], b0, .017, .015); const nb = 5 + Math.floor(R() * 2), a0 = R() * 6.28;
    for (let i = 0; i < nb; i++) { const a = a0 + i / nb * 6.283 + (R() - .5) * .7, le = i ? .30 + R() * .1 : .1, m = [b0[0] + Math.sin(a) * le, th + .16 + R() * .08, b0[2] + Math.cos(a) * le]; seg(b0, m, .012, .008); for (let j = 0; j < 3; j++) { const b = a + (R() - .5) * 1.7, l2 = .20 + R() * .22, e = [m[0] + Math.sin(b) * l2, m[1] + .08 + R() * .20, m[2] + Math.cos(b) * l2]; seg(m, e, .007, .004); tips.push(e); for (let k = 0; k < 2; k++) { const c = b + (R() - .5) * 2, f = [e[0] + Math.sin(c) * .13, e[1] + .03 + R() * .09, e[2] + Math.cos(c) * .13]; seg(e, f, .0035, .002); tips.push(f); } } }
  }
  // 枝先と、外側の殻に葉のかたまり
  const cl = tips.map(t => [t, .17]), add = kind ? (small ? 22 : 34) : 20; for (let i = 0; i < add; i++) { const y = 1 - 2 * (i + .5) / add, a = i * 2.39996 + R(), q = kind && y < 0 ? .97 : Math.sqrt(1 - y * y), k = .74 + R() * .16; if (y < (kind ? -.70 : -.62)) continue; cl.push([[Math.cos(a) * q * k, cy + y * ry * k, Math.sin(a) * q * k], .24]); }
  const per = kind ? (small ? 5 : 9) : (small ? 4 : 8); for (const [c, sp] of cl) for (let k = 0; k < per; k++) {
    const g = () => (R() + R() + R()) / 1.5 - 1, p = [c[0] + g() * sp * 1.25, c[1] + g() * sp * .42, c[2] + g() * sp * 1.25], o = [p[0], (p[1] - cy) / ry, p[2]], l = Math.hypot(...o); if (l > 1.16 || p[1] < .02) continue; const n = norm([o[0] + (R() - .5) * .5, o[1] * .9 + .18 + (R() - .5) * .5, o[2] + (R() - .5) * .5]), f = norm([R() - .5, (R() - .5) * .8, R() - .5]), u = norm(cross(f, [0, 1, .01])), w = cross(f, u), s = (kind ? .20 : small ? .235 : .175) * (.75 + .5 * R()), b = P.length / 3, ao = Math.min(1, .22 + .78 * Math.pow(Math.min(1, l), 2.2)) * (.72 + .28 * Math.max(0, Math.min(1, (p[1] - cy) / ry + .6)));
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(p[0] + (u[0] * i + w[0] * j) * s, p[1] + (u[1] * i + w[1] * j) * s * (kind ? .8 : .62), p[2] + (u[2] * i + w[2] * j) * s); N.push(...n); U.push((i + 1) / 2, (j + 1) / 2); T.push(1, ao, R()); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  let sh = 0; if (kind) { const q = [[], []]; for (let k = 0; k < I.length; k += 6) q[k / 6 % 4 ? 0 : 1].push(...I.slice(k, k + 6)); sh = q[0].length; I.length = 0; I.push(...q[0], ...q[1]); const K = 9, o = P.length / 3, H = [[0, .70], [.30, .80], [.58, .70], [.78, .42], [.86, 0]]; H.forEach(([y, r]) => { for (let i = 0; i < K; i++) { const t = i / K * 6.28319, q = 1 + .1 * Math.sin(t * 3 + seed); P.push(Math.cos(t) * r * q, y, Math.sin(t) * r * q); N.push(...norm([Math.cos(t), (y - .2) * 1.4, Math.sin(t)])); U.push(.5, .5); T.push(1, .15, .5); } }); for (let j = 0; j + 1 < H.length; j++) for (let i = 0; i < K; i++) { const a = o + j * K + i, b = o + j * K + (i + 1) % K; I.push(a, a + K, b, b, a + K, b + K); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 3)); g.setIndex(I); g.userData.sh = sh; TG.set(key, g); return g;
}
