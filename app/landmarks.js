// 自作のランドマーク。位置と高さは実際の値、明かりは演出
import { MARKS } from './marks.js';
import * as THREE from 'three';
import { HASH, SKY as SKY0, AIRU } from './air.js';
const SKY = SKY0 + AIRU + 'vec4 fogm(vec3 c,vec3 w){return vec4(clamp(air(c,w),0.,6.),1.);}';

export function landmarks(N, city, eye, map) {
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
  const near = k => { const m = M[k]; return Math.hypot(m[0] - eye[0], m[1] - eye[2]); };

  /* つり橋・斜張橋 */
  const W1 = [1.25, 1.3, 1.35], DECK = [.16, .17, .19];
  if (city === 'tokyo') {
    if (near('tokyotower') > 60) {
      const [x, z] = M.tokyotower, g = 21, c = [1, .43, .10];
      lattice(x, z, g, [[0, 43], [18, 35], [40, 27], [66, 20], [96, 14.2], [124, 10.4], [146, 8.6]], 4, .7854, c, { th: 1.15, br: 1.5 });
      drum(x, z, g + 145, 12, 15, 16, 24, [1.5, 1.25, .95], [1.7, 1.4, 1]);
      lattice(x, z, g, [[157, 7.4], [190, 5.2], [222, 3.9], [247, 3.2]], 4, .7854, c, { th: 1.5, br: 1.5 }); drum(x, z, g + 246, 7, 6, 6.5, 14, [1.5, 1.2, .9], [1.6, 1.3, 1]);
      lattice(x, z, g, [[253, 2.4], [300, 1.5], [333, .5]], 4, .7854, c, { th: 2, br: 1.5 });
      beam(V(x, g + 253, z), V(x, g + 333, z), .55, [1.3, .62, .2]); line(V(x, g + 258, z), V(x, g + 330, z), 9, [1.6, .8, .32], .7);
      for (let i = 0; i < 4; i++) { const a = .7854 + i * 1.5708, k = 1.414; for (const [y, r] of [[3, 42], [40, 27], [66, 20], [96, 14.2], [124, 10.4]]) lamp(V(x + Math.sin(a) * r * k, g + y, z - Math.cos(a) * r * k), [1.8, .85, .3], 1.3); }
    }
    if (near('skytree') > 60) {
      const [x, z] = M.skytree, g = 2, c = [.42, .66, 1];
      lattice(x, z, g, [[0, 31], [50, 27.5], [100, 24], [160, 20], [220, 16.6], [280, 14], [338, 12.4]], 9, 0, c, { th: .95, br: .95, panel: 1.5 });
      drum(x, z, g + 338, 8, 13, 19.5, 30, [.55, .72, 1.0], [1.1, 1.35, 1.7]); drum(x, z, g + 346, 14, 19.5, 18.4, 30, [.85, 1.0, 1.25], [1.5, 1.6, 1.8]);
      lattice(x, z, g, [[360, 9.6], [400, 9], [440, 8.6]], 9, 0, c, { th: 1.3, br: 1, panel: 1.5 }); drum(x, z, g + 440, 12, 10.5, 14, 24, [.8, .95, 1.2], [1.5, 1.6, 1.8]);
      lattice(x, z, g, [[452, 6], [497, 4.6]], 9, 0, [.8, .9, 1.1], { th: 2, br: 1.2 }); beam(V(x, g + 490, z), V(x, g + 634, z), 2.2, [.85, .95, 1.1]);
      for (const y of [500, 520, 540, 560, 580, 600, 620, 633]) lamp(V(x, g + y, z), [1.6, 1.7, 1.9], 1.4);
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
      for (const o of [7, -7]) { const pl = new THREE.PlaneGeometry(21, 10.5), m = new THREE.MeshBasicMaterial({ map: tx, side: THREE.FrontSide, toneMapped: false }); m.color.setScalar(1.5); const q = add(pl, m, {}); const v = at(0, 0, o); q.position.copy(v); q.rotation.y = o > 0 ? Math.PI / 2 - az + Math.PI / 2 * 0 : 0; q.lookAt(v.clone().add(new THREE.Vector3(uz * o, 0, -ux * o))); }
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
  if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); add(g, mat(`void main(){vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));float hi=smoothstep(.38,.6,max(vC.r,max(vC.g,vC.b))),y=vW.y+uAlt0;float fl=(.26+.60*exp(-max(0.,y)/38.)+.55*exp(-max(0.,y-56.)/46.)*step(56.,y))*mix(.48,1.12,abs(n.x)*.7+abs(n.z)*.3)*(.86+.28*vn(vec2(y*.16,vW.x*.3)));gl_FragColor=fogm(vC*mix(1.,fl,hi)*(.8+.28*abs(n.x)+.08*n.y)*mix(.55,1.,clamp(uLit+.2,0.,1.))+mix(uHor,uMid,.5)*uAmb*.25,vW);}`)); }
  if (L.length) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(L.flatMap(l => l.slice(0, 3))), pa = new THREE.BufferAttribute(p, 3); g.setAttribute('position', pa); g.setAttribute('aL', new THREE.Float32BufferAttribute(L.flatMap(l => l.slice(3)), 4));
    const m = N.mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: `attribute vec4 aL;uniform float uPx,uDpr,uLit;varying vec3 vC;varying float vG;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float s=uPx*2.1*aL.w/max(1.,-v.z),mn=1.6*uDpr;gl_PointSize=clamp(s,mn,26.*uDpr);vC=aL.rgb*min(1.,s/mn+.3)*mix(.6,1.,clamp(uLit+.2,0.,1.));vG=smoothstep(5.,16.,gl_PointSize/uDpr);}`, fragmentShader: `varying vec3 vC;varying float vG;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(vC*exp(-r*r*mix(3.,7.,vG)),1.);}` });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; G.add(o); const u = ups.slice(); ups.length = 0; ups.push(t => { u.forEach(f => f(t, p)); if (u.length) pa.needsUpdate = true; });
  }
  return { group: G, update: t => ups.forEach(f => f(t)) };
}
