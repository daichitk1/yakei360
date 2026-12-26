// 自作のランドマーク。位置と高さは実際の値、明かりは演出
import { MARKS } from './marks.js';
import * as THREE from 'three';
import { HASH, SKY as SKY0, AIRU } from './air.js';
const SKY = SKY0 + AIRU + 'vec4 fogm(vec3 c,vec3 w){return vec4(clamp(air(c,w),0.,6.),1.);}';

export function landmarks(N, city, eye, map) {
  let disposeClock;
  const G = new THREE.Group(), ups = [], M = MARKS[city], E = new THREE.Vector3(eye[0], eye[1], eye[2]);
  const V = (x, y, z) => new THREE.Vector3(x, y, z).sub(E);
  const mat = (fs, uni = {}, o = {}) => N.mat({ side: THREE.DoubleSide, uniforms: uni, vertexShader: `attribute vec3 aC;varying vec3 vC,vW;varying vec2 vU;void main(){vC=aC;vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: HASH + SKY + `varying vec3 vC,vW;varying vec2 vU;uniform float uAmb,uLit;` + fs, ...o });
  const add = (g, m, o) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; Object.assign(x, o); G.add(x); return x; };
  /* 色つきの面をためて1つにまとめる */
  const P = [], C = [], quad = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) { P.push(v.x, v.y, v.z); C.push(...k); } };
  const beam = (a, b, r, k) => { const d = b.clone().sub(a).normalize(), s = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(r), t = new THREE.Vector3().crossVectors(d, s).normalize().multiplyScalar(r), c = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => s.clone().multiplyScalar(i).addScaledVector(t, j)); for (let i = 0; i < 4; i++) { const u = c[i], v = c[(i + 1) % 4]; quad(a.clone().add(u), b.clone().add(u), b.clone().add(v), a.clone().add(v), k); } };
  const box = (c, w, h, d, az, k, kt = k) => { const s = Math.sin(az), o = Math.cos(az), p = (i, j, y) => new THREE.Vector3(c.x + i * w / 2 * o - j * d / 2 * s, c.y + y, c.z + i * w / 2 * s + j * d / 2 * o), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; quad(p(...a, 0), p(...a, h), p(...b, h), p(...b, 0), k); } quad(p(-1, -1, h), p(1, -1, h), p(1, 1, h), p(-1, 1, h), kt); };
  const L = []; const lamp = (v, c, s = 1) => L.push([v.x, v.y, v.z, ...c, s]);
  const line = (a, b, n, c, s) => { for (let i = 0; i <= n; i++) lamp(a.clone().lerp(b, i / n), c, s); };

  /* 鉄骨の塔：輪郭(高さ,半幅)に沿った面に、骨組みを線で描く */
  const lattice = (x, z, y0, prof, sides, rot, col, o = {}) => {
    const p = [], u = [], c = [], pan = o.panel || 1.25; let t = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [ya, ra] = prof[i], [yb, rb] = prof[i + 1], w = (ra + rb) * Math.tan(Math.PI / sides), dt = Math.max(1, Math.round((yb - ya) / (w * pan)));
      for (let s = 0; s < sides; s++) {
        const a0 = rot + (s - .5) * 2 * Math.PI / sides, a1 = a0 + 2 * Math.PI / sides, k = 1 / Math.cos(Math.PI / sides), q = (r, a, y) => V(x + Math.sin(a) * r * k, y0 + y, z - Math.cos(a) * r * k);
        const A = q(ra, a0, ya), B = q(ra, a1, ya), D = q(rb, a1, yb), F = q(rb, a0, yb), wm = Math.max(.2, w);
        [[A, 0, t], [B, 1, t], [D, 1, t + dt], [A, 0, t], [D, 1, t + dt], [F, 0, t + dt]].forEach(([v, U, W]) => { p.push(v.x, v.y, v.z); u.push(U, W); c.push(wm, (yb - ya) / dt, (W === t ? ya : yb)); });
      }
      t += dt;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3));
    add(g, mat(`uniform vec3 uC;uniform float uTh,uBr;float ln(float d,float t,float f){return 1.-smoothstep(t-f*.5,t+f*.9,d);}
      void main(){float w=vC.x,ph=vC.y,y=vC.z,s=vU.x,t=fract(vU.y),th=uTh*(.35+w*.032);float fs=max(fwidth(vU.x)*w,1e-3),ft=max(fwidth(vU.y)*ph,1e-3),f=max(fs,ft);
      float l=ph*w/sqrt(ph*ph+w*w);float d1=abs(s-t)*l,d2=abs(1.-s-t)*l,dh=min(t,1.-t)*ph,dv=min(s,1.-s)*w;
      float c=max(max(ln(d1,th*.62,f),ln(d2,th*.62,f)),max(ln(dh,th*.7,f),ln(dv,th*1.5,f)));float av=clamp(.34+.2*uTh,0.,.8);c=mix(c,av,smoothstep(.12,.55,f/min(w,ph)));
      vec3 e=uC*uBr*(.82+.3*sin(y*.021+1.));e*=mix(.42,1.,clamp(uLit+.25,0.,1.));gl_FragColor=vec4(fogm(e,vW).rgb,c*.96);}`,
      { uC: { value: new THREE.Color(...col) }, uTh: { value: o.th || 1 }, uBr: { value: o.br || 1.15 } }, { transparent: true, depthWrite: false }), { renderOrder: 3 });
  };
  /* 展望台などの胴まわり */
  const drum = (x, z, y, h, r0, r1, n, col, lit) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = (r, t, yy) => V(x + Math.sin(t) * r, yy, z - Math.cos(t) * r); quad(q(r0, a, y), q(r1, a, y + h), q(r1, b, y + h), q(r0, b, y), col); quad(V(x, y + h, z), q(r1, a, y + h), q(r1, b, y + h), V(x, y + h, z), col.map(v => v * .4)); quad(V(x, y, z), q(r0, a, y), q(r0, b, y), V(x, y, z), col.map(v => v * .6)); if (lit) { lamp(q(r0 + .4, a, y + h * .3), lit, .55); lamp(q(r1 + .4, a + .1, y + h * .72), lit, .55); } } };
  /* 鋼管を1本ずつ立体で組む。遠くでは画素より細くならないよう太さを保ち、その分だけ暗くする */
  const TB = [], tube = (a, b, r, c, k = 0) => TB.push([a.x, a.y, a.z, b.x, b.y, b.z, r, ...c, k]);
  const tubesDone = () => {
    if (!TB.length) return; const n = TB.length, A = new Float32Array(n * 3), B = new Float32Array(n * 4), K = new Float32Array(n * 4), p = [], q = [], S = 7; TB.forEach((t, i) => { A.set(t.slice(0, 3), i * 3); B.set(t.slice(3, 7), i * 4); K.set(t.slice(7, 11), i * 4); }); for (let i = 0; i < S; i++) { const a = i / S * 6.28319; p.push(Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1); const j = i * 2, k = (i * 2 + 2) % (S * 2); q.push(j, j + 1, k, k, j + 1, k + 1); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(q); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iK', new THREE.InstancedBufferAttribute(K, 4)); g.instanceCount = n;
    const m = N.mat({ side: THREE.DoubleSide, vertexShader: `attribute vec3 iA;attribute vec4 iB,iK;uniform float uPx;varying vec3 vC,vW,vN;varying float vF;flat varying float vK;void main(){vec3 d=normalize(iB.xyz-iA),u=normalize(abs(d.y)>.95?cross(d,vec3(1,0,0)):cross(d,vec3(0,1,0))),w=cross(d,u);vec3 c=mix(iA,iB.xyz,position.z);float ds=distance(c,cameraPosition),mn=ds/uPx*.62,r=max(iB.w,mn);vF=min(1.,iB.w/mn*1.05);vec3 n=u*position.x+w*position.y;vN=n;vC=iK.rgb;vK=iK.w;vW=c+n*r;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader: HASH + SKY + `varying vec3 vC,vW,vN;varying float vF;flat varying float vK;uniform float uAmb,uLit;void main(){vec3 n=normalize(vN);float y=vW.y+uAlt0;float lv=fract(y/vK),up=vK>0.?(vK>35.?.50+.42*exp(-lv*1.5)+.10*smoothstep(.86,1.,lv):.42+.80*exp(-lv*1.7)+.2*smoothstep(.8,1.,lv)):1.;float sh=.34+.66*clamp(.45-n.y*.75+.25*n.x,0.,1.);vec3 c=vC*up*sh*mix(.35,1.,clamp(uLit+.25,0.,1.))+mix(uHor,uMid,.5)*uAmb*.3;gl_FragColor=fogm(c*mix(.55,1.,vF),vW);}` });
    add(g, m, {});
  };
  // 輪になった帯（展望台の窓や縁）。win を付けると窓に区切る
  const ring = (x, z, y, h, r0, r1, col, win = 0, n = 48) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, q = (r, t, yy) => V(x + Math.sin(t) * r, yy, z - Math.cos(t) * r), k = win && (i * 7 % 11 < win) ? .16 : 1; quad(q(r0, a, y), q(r1, a, y + h), q(r1, b, y + h), q(r0, b, y), col.map(v => v * k * (.86 + .28 * ((i * 37) % 9) / 9) * (.72 + .28 * Math.sin(a + 2.2)))); } };
  const near = k => { const m = M[k]; return Math.hypot(m[0] - eye[0], m[1] - eye[2]); };

  /* つり橋・斜張橋 */
  const W1 = [1.25, 1.3, 1.35], DECK = [.16, .17, .19];
  if (city === 'tokyo') {
    if (near('tokyotower') > 60) {
      const [x, z] = M.tokyotower, g = 21, W2 = y => { const P = [[0, 43], [18, 35.5], [40, 27], [66, 20], [96, 14.2], [124, 10.4], [150, 8.4], [190, 5.4], [222, 4.1], [250, 3.2]]; for (let i = 0; i + 1 < P.length; i++) if (y <= P[i + 1][0]) return P[i][1] + (P[i + 1][1] - P[i][1]) * (y - P[i][0]) / (P[i + 1][0] - P[i][0]); return 3.2; }, LW = y => Math.max(.9, 5.6 - y * .036), O = [1.12, .36, .058], Oh = [1.4, .52, .11], SG = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
      const leg = (s, y) => { const w = W2(y), l = Math.min(LW(y), w * .8); return [[w, w], [w - l, w], [w - l, w - l], [w, w - l]].map(([a, b]) => V(x + a * s[0], g + y, z + b * s[1])); }, Y = [0]; for (let y = 0; y < 250;) { y += Math.max(3.6, W2(y) * .30); Y.push(Math.min(250, y)); }
      for (let i = 0; i + 1 < Y.length; i++) { const y0 = Y[i], y1 = Y[i + 1], r = y0 < 60 ? .42 : y0 < 150 ? .30 : .2; for (const s of SG) { const a = leg(s, y0), b = leg(s, y1); for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; tube(a[k], b[k], r, O, 26); if (y0 < 150) { tube(a[k], b[j], r * .5, Oh, 26); tube(a[j], b[k], r * .5, Oh, 26); } tube(b[k], b[j], r * .55, Oh, 26); } }
        for (let e = 0; e < 4; e++) { const s = SG[e], t = SG[(e + 1) % 4], w0 = W2(y0), w1 = W2(y1), P = (q, w, y) => V(x + q[0] * w, g + y, z + q[1] * w); if (y0 > 24) { tube(P(s, w1, y1), P(t, w1, y1), r * .7, O, 26); if (i % 2) { const yy = Y[Math.min(Y.length - 1, i + 2)], ww = W2(yy); tube(P(s, w1, y1), P(t, ww, yy), r * .75, O, 26); tube(P(t, w1, y1), P(s, ww, yy), r * .75, O, 26); } } } }
      for (let e = 0; e < 4; e++) { const s = SG[e], t = SG[(e + 1) % 4]; let p = null; for (let k = 0; k <= 14; k++) { const u = k / 14 * 2 - 1, yy = 25 * (1 - u * u * .93) + 1, w = W2(yy), c = [(s[0] + t[0]) / 2 + (t[0] - s[0]) / 2 * u * .82, (s[1] + t[1]) / 2 + (t[1] - s[1]) / 2 * u * .82], q = V(x + c[0] * w, g + yy, z + c[1] * w); if (p) tube(p, q, .5, O, 0); p = q; } }
      // メインデッキ（2層）とトップデッキ
      for (const [y, h, w, c] of [[143, 1.6, 13, [.10, .07, .045]], [144.6, 3.2, 14.4, [.02, .016, .012]], [147.8, .9, 15, [.10, .075, .05]], [148.7, 3.4, 14.4, [.02, .016, .012]], [152.1, 1.4, 14.8, [.085, .065, .045]], [153.5, 3, 7.5, [.14, .06, .025]]]) box(V(x, g + y, z), w * 2, h, w * 2, .7854 * 2, c);
      for (let e = 0; e < 4; e++) for (const y of [144.9, 149]) for (let i = 0; i < 14; i++) { const s = SG[e], t = SG[(e + 1) % 4], f = u => [(s[0] + (t[0] - s[0]) * u) * 14.5, (s[1] + (t[1] - s[1]) * u) * 14.5], a = f((i + .10) / 14), b = f((i + .90) / 14), k = .75 + .5 * ((i * 5 + e * 3) % 7) / 7, c = [.95 * k, .66 * k, .36 * k]; quad(V(x + a[0], g + y, z + a[1]), V(x + a[0], g + y + 2.6, z + a[1]), V(x + b[0], g + y + 2.6, z + b[1]), V(x + b[0], g + y, z + b[1]), c); }
      ring(x, z, g + 246, 2, 4.6, 6.6, [.12, .08, .05]); ring(x, z, g + 248, 3, 6.6, 6.8, [.9, .64, .36], 3, 24); ring(x, z, g + 251, 2, 6.8, 4.2, [.08, .06, .04]);
      for (let y = 253; y < 300; y += 3.2) for (let e = 0; e < 4; e++) { const s = SG[e], t = SG[(e + 1) % 4], w = 1.9 - (y - 253) * .018; tube(V(x + s[0] * w, g + y, z + s[1] * w), V(x + s[0] * w, g + y + 3.2, z + s[1] * w), .16, O); tube(V(x + s[0] * w, g + y, z + s[1] * w), V(x + t[0] * w, g + y + 3.2, z + t[1] * w), .09, Oh); }
      tube(V(x, g + 300, z), V(x, g + 312, z), .75, [.7, .22, .05]); tube(V(x, g + 312, z), V(x, g + 333, z), .32, [.6, .5, .42]); line(V(x, g + 258, z), V(x, g + 330, z), 5, [1.7, .30, .12], .8);
      for (let i = 0; i < 4; i++) for (const y of [2, 24, 44, 70, 98, 126]) { const w = W2(y) - 1; lamp(V(x + SG[i][0] * w, g + y, z + SG[i][1] * w), [2, 1.05, .42], 1.1); }
    }
    if (near('skytree') > 60) {
      // 足もとは三角形、上へ行くほど円になる鋼管の骨組み。中央の柱が水色に光る「粋」の灯り
      const [x, z] = M.skytree, g = 2, NN = 24, cir = y => 27 - 14.2 * Math.min(1, y / 340) ** .8, R = (a, y) => { const t = Math.min(1, y / 300), s = t * t * (3 - 2 * t), b = ((a % 2.0944) + 2.0944) % 2.0944 - 1.0472, tri = Math.min(39, 19.6 / Math.cos(b)) * (1 - .30 * t); return tri * (1 - s) + cir(y) * s; }, P = (i, y) => { const a = i / NN * 6.28319 + .3, r = R(a - .3, y); return V(x + Math.sin(a) * r, g + y, z - Math.cos(a) * r); }, C1 = [.23, .31, .41], C2 = [.38, .50, .64];
      const Y = []; for (let y = 0; y <= 340; y += 11.72) Y.push(Math.min(340, y)); for (let i = 0; i + 1 < Y.length; i++) for (let k = 0; k < NN; k++) { const r = i < 10 ? .62 : .46, o = i % 2; tube(P(k, Y[i]), P(k + 1, Y[i + 1]), r * .8, C1, 47); tube(P(k + 1, Y[i]), P(k, Y[i + 1]), r * .8, C1, 47); if (o) tube(P(k, Y[i + 1]), P(k + 1, Y[i + 1]), r * .7, C2, 47); if (k % 2 === 0) tube(P(k, Y[i]), P(k, Y[i + 1]), r * (k % 8 === 4 && i < 16 ? 2 : 1.1), C2, 47); }
      for (let y = 0; y < 340; y += 10) tube(V(x, g + y, z), V(x, g + y + 10, z), 4.6, [.11, .48, .80], 47); for (let i = 0; i < 6; i++) { const a = i * 1.0472; tube(V(x + Math.sin(a) * 8.4, g, z - Math.cos(a) * 8.4), V(x + Math.sin(a) * 8.4, g + 338, z - Math.cos(a) * 8.4), .5, [.03, .09, .14], 47); }
      for (let y = 6; y < 334; y += 7.8) ring(x, z, g + y, .5, 4.75, 4.75, [.012, .05, .085], 0, 14); for (let y = 364; y < 438; y += 7.8) ring(x, z, g + y, .5, 4.35, 4.35, [.012, .05, .085], 0, 14);
      // 天望デッキ（350m）：上へ広がる胴と、3層の窓
      const deck = (y, r0, r1, h, w) => { ring(x, z, g + y, h * .30, r0, r0 + (r1 - r0) * .55, [.055, .080, .110]); let yy = y + h * .30, rr = r0 + (r1 - r0) * .55; for (let k = 0; k < w; k++) { const dh = h * .5 / w, r2 = rr + (r1 - r0) * .45 / w; ring(x, z, g + yy, dh * .68, rr, r2, [.70, .52, .32], 5, 72); ring(x, z, g + yy + dh * .68, dh * .32, r2 + .3, r2 + .3, [.030, .045, .062], 0, 60); yy += dh; rr = r2; } ring(x, z, g + yy, h * .20, r1 + .4, r1 * .86, [.025, .036, .05]); ring(x, z, g + yy + h * .20, .2, r1 * .86, 6, [.05, .06, .08]); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28319; lamp(V(x + Math.sin(a) * (r1 + .6), g + yy, z - Math.cos(a) * (r1 + .6)), [.8, 1.15, 1.5], .4); } };
      deck(334, 12.8, 20.5, 27, 3); { const Q = (i, y) => { const a = i / 16 * 6.28319, r = 9.6 - (y - 360) * .013; return V(x + Math.sin(a) * r, g + y, z - Math.cos(a) * r); }; for (let y = 360; y < 440; y += 8) for (let k = 0; k < 16; k++) { tube(Q(k, y), Q(k + 1, y + 8), .3, C1, 40); tube(Q(k + 1, y), Q(k, y + 8), .3, C1, 40); if (k % 2) tube(Q(k, y), Q(k, y + 8), .42, C2, 40); tube(Q(k, y + 8), Q(k + 1, y + 8), .28, C2, 40); } } tube(V(x, g + 360, z), V(x, g + 440, z), 4.2, [.11, .44, .73], 40);
      deck(438, 9.6, 14.6, 16, 2);
      // ゲイン塔（アンテナ）：段になった円筒
      for (const [a, b, r, c] of [[454, 497, 3.3, [.13, .17, .225]], [497, 520, 2.9, [.085, .115, .155]], [520, 555, 2.3, [.15, .20, .265]], [555, 590, 1.9, [.085, .115, .155]], [590, 621, 1.5, [.13, .17, .225]], [621, 634, .5, [.8, .9, 1]]]) { for (let y = a; y < b; y += 6) tube(V(x, g + y, z), V(x, g + Math.min(b, y + 6), z), r, c, 0); ring(x, z, g + b - .8, .8, r + .5, r + .5, [.2, .24, .3], 0, 14); }
      for (const y of [497, 555, 621, 633]) for (let i = 0; i < 3; i++) lamp(V(x + Math.sin(i * 2.09) * 3, g + y, z - Math.cos(i * 2.09) * 3), [1.7, 1.8, 2], 1);
      const n = 16, r = []; for (let i = 0; i < n; i++) r.push(L.length), lamp(V(x, g + 361, z), [2, 2.1, 2.3], 1); ups.push((t, pos) => { r.forEach((k, i) => { const a = t * .9 - i * .055; pos[k * 3] = x + Math.sin(a) * 19 - E.x; pos[k * 3 + 2] = z - Math.cos(a) * 19 - E.z; }); });
    }
    { // レインボーブリッジ
      const [cx, cz] = M.rainbow, dx = .951, dz = .309, nx = -dz, nz = dx, at = (s, y, o = 0) => V(cx + dx * s + nx * o, y, cz + dz * s + nz * o), T = 285, A = 399;
      for (const s of [-T, T]) for (const o of [-14.5, 14.5]) { beam(at(s, 0, o), at(s, 126, o), 3, [.72, .77, .83]); }
      for (const s of [-T, T]) { for (const y of [44, 84, 122]) beam(at(s, y, -14.5), at(s, y, 14.5), 2.4, [.7, .75, .81]); for (const o of [-14.5, 14.5]) for (let y = 8; y <= 126; y += 14) lamp(at(s, y, o * 1.22), [.9, .98, 1.1], 1.1); beam(at(s, -2, 0), at(s, 7, 0), 21, [.12, .13, .15]); }
      const cab = s => { const a = Math.abs(s); return a <= T ? 60 + 65 * (a / T) ** 2 : 125 - 73 * (a - T) / (A - T); };
      for (const o of [-14.5, 14.5]) for (let s = -A; s < A; s += 19) { beam(at(s, cab(s), o), at(Math.min(A, s + 19), cab(Math.min(A, s + 19)), o), .55, [.42, .47, .53]); lamp(at(s, cab(s) + 1, o), [.95, 1.15, 1.1], .9); if (Math.abs(s) < A - 20) beam(at(s, cab(s), o), at(s, 55, o), .16, [.2, .22, .25]); }
      for (let s = -A; s < A; s += 21) { const b = Math.min(A, s + 21); for (const o of [-14, 14]) { beam(at(s, 54, o), at(b, 54, o), .8, DECK); beam(at(s, 46, o), at(b, 46, o), .8, DECK); beam(at(s, 46, o), at(b, 54, o), .4, DECK); } quad(at(s, 54, -14), at(b, 54, -14), at(b, 54, 14), at(s, 54, 14), [.10, .095, .09]); quad(at(s, 46, -14), at(b, 46, -14), at(b, 46, 14), at(s, 46, 14), [.05, .05, .05]); lamp(at(s, 48, 14), [1.1, .82, .5], .8); lamp(at(s, 58, 12), [1.2, .98, .72], .9); }
      const road = (p, h) => { for (let i = 0; i + 1 < p.length; i++) { const a = V(p[i][0], h[i], p[i][1]), b = V(p[i + 1][0], h[i + 1], p[i + 1][1]), n = Math.max(1, Math.round(a.distanceTo(b) / 34)); beam(a, b, 1.6, [.1, .1, .1]); const s = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(9); quad(a.clone().sub(s), b.clone().sub(s), b.clone().add(s), a.clone().add(s), [.09, .085, .08]); for (let k = 0; k < n; k++) { const q = a.clone().lerp(b, k / n); lamp(q.clone().add(new THREE.Vector3(0, 8, 0)).add(s), [1.2, .95, .66], .9); if (k % 2) beam(q, new THREE.Vector3(q.x, -E.y, q.z), 1.2, [.06, .06, .065]); } } };
      const e0 = [cx - dx * A, cz - dz * A], e1 = [cx + dx * A, cz + dz * A]; if (!map) road([e0, [250, 3190], [130, 3235], [70, 3330], [120, 3430], [215, 3410]], [50, 44, 36, 28, 20, 12]); if (!map) road([e1, [1225, 3480], [1420, 3425], [1600, 3345], [1790, 3315], [1975, 3345], [2120, 3440]], [50, 46, 38, 30, 24, 18, 14]);
    }
    { // 東京ゲートブリッジ
      const [cx, cz] = M.gate, a0 = Math.atan2(1, .75), dx = Math.sin(a0), dz = -Math.cos(a0), at = (s, y, o) => V(cx + dx * s - dz * o, y, cz + dz * s + dx * o), up = s => { const a = Math.abs(s); return a < 90 ? 62 : a < 240 ? 62 + 25 * Math.sin((a - 90) / 150 * 1.5708) : a < 380 ? 87 - 27 * (a - 240) / 140 : 60; };
      for (const o of [-12, 12]) for (let s = -380; s < 380; s += 20) { beam(at(s, up(s), o), at(s + 20, up(s + 20), o), 1, [.5, .6, .72]); beam(at(s, 56, o), at(s + 20, 56, o), 1.2, [.3, .32, .36]); lamp(at(s, up(s) + 1, o), [.85, 1.1, 1.5], .9); if (Math.abs(s) > 80) beam(at(s, 56, o), at(s + 20, up(s + 20), o), .5, [.3, .36, .44]); }
      for (const s of [-240, 240]) for (const o of [-12, 12]) beam(at(s, 0, o), at(s, 56, o), 3, [.2, .22, .26]); line(at(-900, 40, 0), at(900, 40, 0), 60, [1.1, .9, .6], .8);
    }
  } else {
    if (near('wheel') > 60) { // コスモクロック21
      const x = M.wheel[0] - 14, z = M.wheel[1] + 6, az = 1.692, R = 50, hy = 62, ux = Math.cos(az), uz = Math.sin(az), at = (a, r, o = 0) => V(x + ux * Math.cos(a) * r + uz * o, hy + Math.sin(a) * r, z + uz * Math.cos(a) * r - ux * o);
      for (const o of [-5, 5]) for (const s of [-1, 1]) beam(V(x + ux * s * 26 + uz * o * 1.6, 3, z + uz * s * 26 - ux * o * 1.6), at(0, 0, o * .8), .75, [.42, .5, .54]);
      for (const o of [-2.4, 2.4]) for (let i = 0; i < 60; i++) beam(at(i / 60 * 6.2832, R, o), at((i + 1) / 60 * 6.2832, R, o), .38, [.7, .8, .85]);
      const g = new THREE.BufferGeometry(), p = [], u = [], c = []; for (const o of [-2.4, 2.4]) for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832, da = .55 / 30; for (const [aa, r] of [[a - da, 12], [a + da, 12], [a + da * .5, R], [a - da, 12], [a + da * .5, R], [a - da * .5, R]]) { const v = at(aa, r, o); p.push(v.x, v.y, v.z); u.push(i / 60, (r - 12) / (R - 12)); c.push(0, 0, 0); } }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 3));
      add(g, mat(`vec3 hue(float h){return clamp(abs(fract(h+vec3(0,.667,.333))*6.-3.)-1.,0.,1.);}void main(){float i=floor(vU.x*60.+.5),t=uTime;float ph=mod(floor(t/9.),3.);vec3 c;if(ph<1.)c=mix(hue(i/60.+t*.05),vec3(1),.22);else if(ph<2.)c=mix(vec3(.25,.75,1.),vec3(1.,.35,.6),.5+.5*sin(i*.314-t*1.4));else c=mix(hue(vU.y*.5-t*.12+.5),vec3(1),.25);
        float w=.35+.65*smoothstep(-.2,.6,sin(vU.y*9.-t*2.2+i*.4));c*=w*1.5;gl_FragColor=vec4(fogm(c*(uLit>.45?1.:.05),vW).rgb,.92);}`, {}, { transparent: true, depthWrite: false }), { renderOrder: 3 });
      for (let i = 0; i < 60; i++) { const a = i / 60 * 6.2832; box(at(a, R + 2.2).add(new THREE.Vector3(0, -1.5, 0)), 3, 3, 3, az, [.75, .78, .8]); lamp(at(a, R + 2), [1.15, 1.2, 1.25], .8); }
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const cx = cv.getContext('2d'), tx = new THREE.CanvasTexture(cv); let last = ''; const clock = () => { const s = new Intl.DateTimeFormat('ja-JP', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Tokyo' }).format(new Date()); if (s === last) return; last = s; cx.fillStyle = '#02070a'; cx.fillRect(0, 0, 256, 128); cx.fillStyle = '#fff0d0'; cx.font = '700 84px "Helvetica Neue",Arial,sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(s, 128, 68); tx.needsUpdate = true; }; clock(); ups.push(clock);
      // 時計の両面は1枚の画像を共有する。地図を破棄するときだけここで解放する
      const faces = [];
      disposeClock = () => {
        for (const m of faces) m.dispose();
        tx.dispose();
      };
      for (const o of [7, -7]) { const pl = new THREE.PlaneGeometry(21, 10.5), m = new THREE.MeshBasicMaterial({ map: tx, side: THREE.FrontSide, toneMapped: false }); faces.push(m); m.color.setScalar(1.5); const q = add(pl, m, {}); const v = at(0, 0, o); q.position.copy(v); q.rotation.y = o > 0 ? Math.PI / 2 - az + Math.PI / 2 * 0 : 0; q.lookAt(v.clone().add(new THREE.Vector3(uz * o, 0, -ux * o))); }
    }
    { // 横浜ベイブリッジ
      const [cx, cz] = M.baybridge, dx = .535, dz = -.845, nx = -dz, nz = dx, at = (s, y, o = 0) => V(cx + dx * s + nx * o, y, cz + dz * s + nz * o);
      for (const s of [-230, 230]) { for (const o of [-1, 1]) { beam(at(s, 0, o * 26), at(s, 55, o * 20), 3.2, [.62, .72, .86]); beam(at(s, 55, o * 20), at(s, 172, o * 9), 2.7, [.75, .86, 1.0]); for (let y = 60; y <= 172; y += 12) lamp(at(s, y, o * (20 - (y - 55) / 117 * 11) * 1.15), [1.2, 1.38, 1.7], 1.2); } for (const y of [50, 100, 168]) beam(at(s, y, -20 + (y > 60 ? (y - 55) / 11.5 : 0)), at(s, y, 20 - (y > 60 ? (y - 55) / 11.5 : 0)), 2.2, [1, 1.1, 1.25]); beam(at(s, -2, 0), at(s, 6, 0), 26, [.1, .11, .13]);
        for (let k = 1; k <= 11; k++) for (const g of [-1, 1]) for (const o of [-1, 1]) { const e = s + g * k * 20.5; beam(at(s, 172 - k * 4.4, o * 9.5), at(e, 57, o * 18), .32, [.4, .46, .55]); lamp(at(s, 172 - k * 4.4, o * 9.5).lerp(at(e, 57, o * 18), .5), [.62, .74, .95], .55); } }
      for (let s = -470; s < 470; s += 20) { for (const o of [-18, 18]) { beam(at(s, 56, o), at(s + 20, 56, o), 1, [.24, .26, .3]); beam(at(s, 47, o), at(s + 20, 47, o), 1, [.18, .2, .23]); beam(at(s, 47, o), at(s + 20, 56, o), .5, [.18, .2, .23]); lamp(at(s, 60, o), [1.25, 1.02, .7], .95); } quad(at(s, 56, -18), at(s + 20, 56, -18), at(s + 20, 56, 18), at(s, 56, 18), [.09, .09, .095]); }
      for (const g of map ? [] : [-1, 1]) for (let k = 0; k < 26; k++) { const s = g * (470 + k * 34), y = 56 - k * 1.5, c = k * k * .75 * (g > 0 ? 1 : -.6); lamp(at(s, y + 4, c - 12), [1.2, .95, .62], .9); lamp(at(s, y + 4, c + 12), [1.2, .95, .62], .9); beam(at(s, y, c), at(s + g * 34, y - 1.5, (k + 1) ** 2 * .75 * (g > 0 ? 1 : -.6)), 2.4, [.12, .12, .13]); if (k % 2 == 0) beam(at(s, 0, c), at(s, y, c), 2, [.08, .08, .09]); }
    }
    if (near('marinetower') > 40) {
      const [x, z] = M.marinetower; box(V(x, 3, z), 40, 14, 34, .6, [.34, .27, .19]); lattice(x, z, 3, [[14, 8.4], [40, 6.2], [70, 5], [88, 4.8]], 10, 0, [1, .72, .5], { th: .8, br: .8, panel: 2.6 });
      drum(x, z, 91, 9, 7.2, 8.2, 20, [1.2, 1.05, .85], [1.5, 1.3, 1]); lattice(x, z, 3, [[97, 3.4], [103, 2.2]], 8, 0, [1, .8, .6], { th: 2 }); beam(V(x, 105, z), V(x, 109, z), .5, [1.2, 1, .8]); lamp(V(x, 110, z), [1.8, 1.7, 1.5], 1.6);
    }
    { // 氷川丸
      const [x, z] = M.hikawa, a = -.52, s = Math.sin(a), o = Math.cos(a), at = (l, y, w = 0) => V(x + s * l + o * w, y, z - o * l + s * w), K = [.012, .014, .018], n = 14, hw = t => 10 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 3)), .6);
      for (let i = 0; i < n; i++) { const t = i / n * 2 - 1, u = (i + 1) / n * 2 - 1; for (const g of [-1, 1]) { quad(at(t * 81, 0, g * hw(t)), at(t * 81, 11 + t * t * 3, g * hw(t)), at(u * 81, 11 + u * u * 3, g * hw(u)), at(u * 81, 0, g * hw(u)), K); lamp(at(t * 78, 8, g * hw(t) * 1.02), [1.1, .85, .55], .35); } quad(at(t * 81, 11, -hw(t)), at(u * 81, 11, -hw(u)), at(u * 81, 11, hw(u)), at(t * 81, 11, hw(t)), [.16, .14, .11]); }
      box(at(4, 11), 13, 5, 74, a, [.30, .27, .21]); box(at(12, 16), 11, 5, 40, a, [.34, .31, .24]); box(at(24, 21), 10, 3, 12, a, [.36, .32, .25]); drum(x + s * 2, z - o * 2, 19, 12, 3.4, 3.2, 12, [.5, .1, .06]);
      const ms = [[-76, 13], [-46, 34], [46, 36], [78, 14]]; beam(at(-46, 11), at(-46, 34), .4, [.5, .45, .35]); beam(at(46, 11), at(46, 36), .4, [.5, .45, .35]); for (let i = 0; i < 3; i++) for (let k = 0; k <= 16; k++) { const t = k / 16, p = ms[i], q = ms[i + 1]; lamp(at(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - Math.sin(t * Math.PI) * 4), [1.5, 1.2, .78], .5); }
    }
    { // 横浜三塔
      const t = (k, y, w, h, top, c, dome) => { const [x, z] = M[k]; box(V(x, y, z), w, h, w, .55, c); if (dome) drum(x, z, y + h, top, w * .5, .6, 12, dome); else drum(x, z, y + h, top, w * .62, .3, 4, c.map(v => v * .8)); lamp(V(x, y + h + top + 1, z), [1.4, 1.2, .9], .8); for (let i = 0; i < 4; i++) lamp(V(x + Math.sin(i * 1.57 + .55) * w * .75, y + 1, z - Math.cos(i * 1.57 + .55) * w * .75), [1.3, 1, .6], .7); };
      t('king', 27, 10, 15, 7, [.95, .74, .45]); t('queen', 24, 9, 17, 9, [.95, .85, .62], [.3, .62, .5]); t('jack', 15, 7, 17, 6, [1.0, .48, .3]);
    }
  }
  tubesDone();
  if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); add(g, mat(`void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float hi=smoothstep(.38,.6,max(vC.r,max(vC.g,vC.b))),y=vW.y+uAlt0;float fl=(.26+.60*exp(-max(0.,y)/38.)+.55*exp(-max(0.,y-56.)/46.)*step(56.,y))*mix(.48,1.12,abs(n.x)*.7+abs(n.z)*.3)*(.86+.28*vn(vec2(y*.16,vW.x*.3)));gl_FragColor=fogm(vC*mix(1.,fl,hi)*(.8+.28*abs(n.x)+.08*n.y)*mix(.55,1.,clamp(uLit+.2,0.,1.))+mix(uHor,uMid,.5)*uAmb*.25,vW);}`)); }
  if (L.length) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(L.flatMap(l => l.slice(0, 3))), pa = new THREE.BufferAttribute(p, 3); g.setAttribute('position', pa); g.setAttribute('aL', new THREE.Float32BufferAttribute(L.flatMap(l => l.slice(3)), 4));
    const m = N.mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: `attribute vec4 aL;uniform float uPx,uDpr,uLit;varying vec3 vC;varying float vG;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float s=uPx*2.1*aL.w/max(1.,-v.z),mn=1.6*uDpr;gl_PointSize=clamp(s,mn,26.*uDpr);vC=aL.rgb*min(1.,s/mn+.3)*mix(.6,1.,clamp(uLit+.2,0.,1.));vG=smoothstep(5.,16.,gl_PointSize/uDpr);}`, fragmentShader: `varying vec3 vC;varying float vG;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(vC*exp(-r*r*mix(3.,7.,vG)),1.);}` });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; G.add(o); const u = ups.slice(); ups.length = 0; ups.push(t => { u.forEach(f => f(t, p)); if (u.length) pa.needsUpdate = true; });
  }
  return { group: G, disposeClock, update: t => ups.forEach(f => f(t)) };
}
