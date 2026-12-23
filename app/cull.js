// 描く量を減らす：画面の外や、手前の建物に隠れて見えない物を省く。見え方は変えない
import * as THREE from 'three';

const { hypot, max, min, floor, ceil, abs, atan2, sin, cos, PI, tan } = Math, BE = 1.47e7;

/* 大きなひと続きの面を、区画ごとの面の番号に分ける。頂点は共有したまま、画面に入る区画だけを描ける。k=頂点の値をmに直す倍率 */
export function chunks(g, mt, cell, k = [1, 1, 1]) {
  const P = g.attributes.position, A = P.array, s = P.itemSize, I = g.index?.array, n = I ? I.length : P.count, M = new Map();
  for (let t = 0; t < n; t += 3) {
    const a = I ? I[t] : t, b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2; if (a === b) continue; const x = (A[a * s] + A[b * s] + A[c * s]) * k[0] / 3, z = (A[a * s + 2] + A[b * s + 2] + A[c * s + 2]) * k[2] / 3, e = floor(x / cell) * 4096 + floor(z / cell);
    let q = M.get(e); if (!q) M.set(e, q = { i: [], x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }); q.i.push(a, b, c);
    for (const v of [a, b, c]) { const X = A[v * s] * k[0], Y = A[v * s + 1] * k[1], Z = A[v * s + 2] * k[2]; if (X < q.x0) q.x0 = X; if (X > q.x1) q.x1 = X; if (Y < q.y0) q.y0 = Y; if (Y > q.y1) q.y1 = Y; if (Z < q.z0) q.z0 = Z; if (Z > q.z1) q.z1 = Z; }
  }
  const O = []; for (const q of M.values()) {
    const h = new THREE.BufferGeometry(); for (const e in g.attributes) h.setAttribute(e, g.attributes[e]); h.setIndex(new THREE.BufferAttribute(P.count > 65535 ? new Uint32Array(q.i) : new Uint16Array(q.i), 1));
    h.boundingSphere = new THREE.Sphere(new THREE.Vector3((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2 - 8, (q.z0 + q.z1) / 2), hypot(q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0) / 2 + 24); const o = new THREE.Mesh(h, mt); o.matrixAutoUpdate = false; O.push(o);
  }
  return O;
}
/* 区画の中心までの距離から半径を引いた値 */
export const gap = (o, c) => { const s = o.geometry.boundingSphere; return hypot(s.center.x - c.x, s.center.z - c.z) - s.radius; };

/* ほかと共有している頂点は残して、形を手放す */
const free = (g, share) => { for (const k in share) if (k !== 'index') g.deleteAttribute(k); g.setIndex(null); g.dispose(); };

/* 車と歩行者：近くを通る道にいるものだけを描く。立っている間は一度、飛んでいる間は40m動くごとに選び直す */
export class Traffic {
  // sets: { a, b:1台ずつの値(4つ組が2本), of:道ごとの[始まり,終わり], g:形, m:質感, r:見える距離, near:これより遠くは簡単な形へ, ro }
  constructor(G, P, buf, sets) {
    this.G = G; this.L = P.map(p => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = p.o * 4; i < (p.o + p.m) * 4; i += 4) { x0 = min(x0, buf[i]); x1 = max(x1, buf[i]); z0 = min(z0, buf[i + 2]); z1 = max(z1, buf[i + 2]); } return { p, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: hypot(x1 - x0, z1 - z0) / 2 }; });
    this.buf = buf; this.S = sets; this.far = max(...sets.map(s => s.r)); for (const s of sets) this.alloc(s, 256);
  }
  alloc(s, n) {
    if (s.o) { this.G.remove(s.o); free(s.o.geometry, s.g); } const g = new THREE.InstancedBufferGeometry(); for (const k in s.g) if (k !== 'index') g.setAttribute(k, s.g[k]); g.setIndex(s.g.index); s.n = n;
    for (const k of ['aA', 'aB']) { const t = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, t); } g.instanceCount = 0; const o = s.o = new THREE.Mesh(g, s.m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = s.ro; this.G.add(o);
  }
  // 道筋までのいちばん近い距離。高い展望台からは、真下の道も遠い
  dist(q, x, y, z) { if (hypot(q.x - x, q.z - z) - q.r > this.far + 60) return 1e9; const { o, m } = q.p, b = this.buf; let d = 1e9; for (let i = o * 4; i < (o + m - 1) * 4; i += 4) { const ax = b[i], az = b[i + 2], dx = b[i + 4] - ax, dz = b[i + 6] - az, t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = min(d, hypot(ax + dx * t - x, b[i + 1] + (b[i + 5] - b[i + 1]) * t - y, az + dz * t - z)); } return d; }
  update(c, on) {
    for (const s of this.S) s.o.visible = on(s) && s.o.geometry.instanceCount > 0; if (!this.S.some(on)) return; if (this.x != null && hypot(c.x - this.x, c.y - this.y, c.z - this.z) < 40) return; this.x = c.x; this.y = c.y; this.z = c.z; const D = []; this.L.forEach((q, i) => { const d = this.dist(q, c.x, c.y, c.z); if (d < this.far + 45) D.push([i, d]); });
    for (const s of this.S) {
      const R = []; let n = 0; for (const [i, d] of D) { if (d > s.r + 45) continue; const a = s.of[i * 2], b = s.of[i * 2 + 1]; if (b > a) { R.push(a, b); n += b - a; } } if (n > s.n) this.alloc(s, ceil(n * 1.4)); const g = s.o.geometry, A = g.attributes.aA, B = g.attributes.aB; let k = 0;
      for (let i = 0; i < R.length; i += 2) { A.array.set(s.a.subarray(R[i] * 4, R[i + 1] * 4), k * 4); B.array.set(s.b.subarray(R[i] * 4, R[i + 1] * 4), k * 4); k += R[i + 1] - R[i]; } g.instanceCount = n; for (const t of [A, B]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; } s.o.visible = on(s) && n > 0;
    }
  }
}

/* 立っている場所から、手前の建物に完全に隠れる建物を省く。
   方位を細かく区切り、近い順に「この高さまでは隠れる」という線を持ち上げていき、線より下にすっぽり入る建物を外す。少しでも見える余地があれば残す。
   タイルごとの箱の並びを、見える箱だけの並びに置き換える。近い順なので、隠れる画素の計算も減る。
   水面に映る側は、水面の下からの目でも同じことを調べる。映った建物は高さぶんだけ下へも延びるので、目より高い建物だけを隠す側に使う。低い建物は、岸に立つときだけ映り込みに入れる(all) */
const NB = 8192, KB = NB / (2 * PI), SEC = 12;
export class Seen {
  constructor(M, D, eye, wet) {
    this.M = M; this.D = D; this.q = M.q; this.O = []; const { x: ex, y: ey, z: ez } = eye, T = D.tiles, cut = M.v.uCut.value, q0 = M.q, [gd, gx, gz] = D.head.gd, [X0, Z0] = D.box, gh = D.gh;
    const ground = (x, z) => gh[max(0, min(gz, Math.round((z - Z0) / gd))) * (gx + 1) + max(0, min(gx, Math.round((x - X0) / gd)))] / 10, eyes = wet ? [ey, -ey] : [ey], all = wet && ey < 40, HZ = eyes.map(() => new Float32Array(NB).fill(-1e9));
    let n = 0; for (const t of T) n += t.n; const F = k => new Float32Array(k), X = F(n), Z = F(n), Y = F(n), H = F(n), W = F(n), E = F(n), C = F(n), S = F(n), R = F(n), DI = F(n), id = new Int32Array(n), ti = new Uint16Array(n), house = new Uint8Array(n); let m = 0;
    T.forEach((t, k) => { for (let i = 0; i < t.n; i++) {
      const o = i * 4, y = t.c[o + 1] / 10; if (y < -500) continue; const x = t.c[o] / 3 - ex, z = t.c[o + 2] / 3 - ez, h = t.c[o + 3] / 10, w = t.d[o] / 4, e = t.d[o + 1] / 4, d = hypot(x, z), dq = d / q0, hm = min(24, max(0, (dq - 2600) * .0021)); if (h + (dq < 2600 ? 9 : 0) <= hm - .5) continue;
      X[m] = x; Z[m] = z; Y[m] = y; H[m] = h; W[m] = w; E[m] = e; const a = t.d[o + 2] / 127.5 * PI; C[m] = cos(a); S[m] = sin(a); R[m] = hypot(w, e); DI[m] = d; id[m] = i; ti[m] = k; house[m] = (t.d[o + 3] & 7) === 1 && h < 13 ? 1 : 0; m++;
    } });
    // 壁だけの多角形の建物は、壁ごとに、隠す側としてだけ使う
    const hw = D.hideW, wa = hw?.at.array, wh = hw?.ib.array, wn = wa ? wa.length / 4 : 0, wr = F(wn); let far = 1; for (let i = 0; i < wn; i++) { const o = i * 4, x0 = wa[o] - ex, z0 = wa[o + 1] - ez, x1 = wa[o + 2] - ex, z1 = wa[o + 3] - ez; wr[i] = hypot(x1 - x0, z1 - z0) < 1.5 || wh[i * 5] < -500 || wh[i * 5] > ground((wa[o] + wa[o + 2]) / 2, (wa[o + 1] + wa[o + 3]) / 2) + 4 ? 1e9 : max(hypot(x0, z0), hypot(x1, z1)); if (wr[i] < 1e8) far = max(far, wr[i]); }
    // 距離ごとの組に分ける：調べる側は最も近い点、隠す側は最も遠い点で
    const BK = 6; for (let i = 0; i < m; i++) far = max(far, DI[i] + R[i]); const nb = ceil(far / BK) + 2, put = (len, key) => { const c = new Uint32Array(nb + 1), L = new Uint32Array(len); let u = 0; for (let i = 0; i < len; i++) { const k = key(i); if (k >= 0) { c[k + 1]++; u++; } } for (let k = 0; k < nb; k++) c[k + 1] += c[k]; const p = c.slice(); for (let i = 0; i < len; i++) { const k = key(i); if (k >= 0) L[p[k]++] = i; } return [c, L]; };
    const [cs, cl] = put(m, i => floor(max(0, DI[i] - R[i]) / BK)), [os, ol] = put(m, i => floor((DI[i] + R[i]) / BK)), [ws, wl] = put(wn, i => wr[i] < 1e8 ? floor(wr[i] / BK) : -1);
    const lift = (e, b, s) => { const h = HZ[e]; b = (b % NB + NB) % NB; if (s > h[b]) h[b] = s; };
    const box = i => { // 隠す側：箱。区切りの全体を覆うところだけ、線を持ち上げる
      const d = DI[i], r = R[i]; if (d <= r + 1.5 || W[i] < 1 || E[i] < 1) return; const x = X[i], z = Z[i]; if (cut.z > 0 && Y[i] + H[i] > cut.w && (d < cut.z + 2 || d < r + 3)) return; if (Y[i] > ground(x + ex, z + ez) + 4) return; const dq = d / q0; if (dq >= 2600 && H[i] < min(24, (dq - 2600) * .0021) * 1.12 + .7) return;
      const ne = (all || !T[ti[i]].low) && Y[i] + H[i] > ey + 2 ? eyes.length : 1, ca = x / d, sa = z / d, c = C[i], s = S[i], ux = (c * W[i]), uz = (s * W[i]), vx = (-s * E[i]), vz = (c * E[i]); let a0 = 9, a1 = -9; for (let k = 0; k < 4; k++) { const px = x + (k & 1 ? ux : -ux) + (k & 2 ? vx : -vx), pz = z + (k & 1 ? uz : -uz) + (k & 2 ? vz : -vz), a = atan2(-px * sa + pz * ca, px * ca + pz * sa); if (a < a0) a0 = a; if (a > a1) a1 = a; }
      const ac = atan2(z, x), b0 = ceil((ac + a0) * KB), b1 = floor((ac + a1) * KB) - 1; if (b1 < b0) return; const top = Y[i] + H[i] - (house[i] ? 1.9 : .05), near = max(1, d - r), fa = d + r;
      if (b1 - b0 < 3) { for (let e = 0; e < ne; e++) { const u = top - eyes[e], v = u > 0 ? u / fa - fa / BE : u / near - near / BE; for (let b = b0; b <= b1; b++) lift(e, b, v); } return; }
      // 幅のある箱は、区切りごとに光線との交わりを求める
      const hit = b => { const a = b / KB, dx = cos(a), dz = sin(a), lx = dx * c + dz * s, lz = -dx * s + dz * c, ox = -(x * c + z * s), oz = x * s - z * c; let t0 = -1e9, t1 = 1e9; if (abs(lx) > 1e-9) { const p = (-W[i] - ox) / lx, q = (W[i] - ox) / lx; t0 = max(t0, min(p, q)); t1 = min(t1, max(p, q)); } if (abs(lz) > 1e-9) { const p = (-E[i] - oz) / lz, q = (E[i] - oz) / lz; t0 = max(t0, min(p, q)); t1 = min(t1, max(p, q)); } return t1 >= t0 && t0 > 0 ? [t0, t1] : [fa, near]; };
      let p = hit(b0); for (let b = b0; b <= b1; b++) { const q = hit(b + 1), ri = max(p[0], q[0]), ro = min(p[1], q[1]); for (let e = 0; e < ne; e++) { const u = top - eyes[e]; lift(e, b, u > 0 ? u / ri - ri / BE : u / ro - ro / BE); } p = q; }
    }, wall = i => { const o = i * 4, x0 = wa[o] - ex, z0 = wa[o + 1] - ez, x1 = wa[o + 2] - ex, z1 = wa[o + 3] - ez, dx = x1 - x0, dz = z1 - z0; let a0 = atan2(z0, x0), a1 = atan2(z1, x1); if (a1 - a0 > PI) a1 -= 2 * PI; if (a0 - a1 > PI) a0 -= 2 * PI; if (a0 > a1) [a0, a1] = [a1, a0]; const b0 = ceil(a0 * KB), b1 = floor(a1 * KB) - 1; if (b1 < b0) return; const top = wh[i * 5] + wh[i * 5 + 1] - .05, ne = top > ey + 2 ? eyes.length : 1, hit = b => { const a = b / KB, cx = cos(a), cz = sin(a), k = cx * dz - cz * dx; return abs(k) < 1e-9 ? wr[i] : (x0 * dz - z0 * dx) / k; };
      let p = hit(b0); for (let b = b0; b <= b1; b++) { const q = hit(b + 1), lo = max(.5, min(p, q)), hi = max(p, q); for (let e = 0; e < ne; e++) { const u = top - eyes[e], r = u > 0 ? hi : lo; lift(e, b, u / r - r / BE); } p = q; } };
    const keep = [], over = (e, a0, a1, s) => { const h = HZ[e], b0 = floor(a0 * KB), b1 = floor(a1 * KB); if (b1 - b0 >= NB) return true; for (let b = b0; b <= b1; b++) if (h[(b % NB + NB) % NB] < s) return true; return false; };
    for (let k = 0; k < nb; k++) {
      if (k) { for (let j = os[k - 1]; j < os[k]; j++) box(ol[j]); for (let j = ws[k - 1]; j < ws[k]; j++) wall(wl[j]); }
      for (let j = cs[k]; j < cs[k + 1]; j++) {
        const i = cl[j], d = DI[i], r = R[i], low = T[ti[i]].low && !all; if (d <= r + 12) { keep.push(i); continue; } const hs = Math.asin(r / d) + .0006, ac = atan2(Z[i], X[i]), top = Y[i] + H[i] + (house[i] ? 1.7 : .3), near = d - r, fa = d + r; let v = false;
        for (let e = 0; e < (low ? 1 : eyes.length) && !v; e++) { const u = top - eyes[e]; v = over(e, ac - hs, ac + hs, (u > 0 ? u / near : u / fa) - near / BE + .0004); } if (v) keep.push(i);
      }
    }
    this.all = all; this.HZ = HZ; this.eyes = eyes; this.total = m; this.kept = keep.length;
    // 見える箱を、方位12区分×(映り込みに出る・出ない)に詰め直す
    const B = new Map(); for (const i of keep) { const low = T[ti[i]].low && !all ? 1 : 0, s = DI[i] < R[i] + 80 ? SEC : floor(((atan2(Z[i], X[i]) / (2 * PI) + 1) % 1) * SEC) % SEC, k = s * 2 + low; let b = B.get(k); if (!b) B.set(k, b = []); b.push(i); }
    for (const [k, L] of B) {
      const c = new Int16Array(L.length * 4), d = new Uint8Array(L.length * 4), b = new Uint8Array(L.length); let pad = 0; L.forEach((i, j) => { const t = T[ti[i]], o = id[i] * 4; for (let e = 0; e < 4; e++) { c[j * 4 + e] = t.c[o + e]; d[j * 4 + e] = t.d[o + e]; } b[j] = t.b[id[i]]; pad = max(pad, atan2(R[i], DI[i])); });
      const s = T[0].g, g = new THREE.InstancedBufferGeometry(); g.index = s.index; g.attributes.position = s.attributes.position; g.attributes.normal = s.attributes.normal; g.setAttribute('iC', new THREE.InstancedBufferAttribute(c, 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(d, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 1)); g.instanceCount = L.length;
      const o = new THREE.Mesh(g, D.bm), sc = k >> 1; o.matrixAutoUpdate = o.frustumCulled = false; o.renderOrder = sc === SEC ? .01 : .02; (k & 1 ? D.vis : D.refl).add(o); this.O.push({ o, g, s: sc, a: (sc + .5) / SEC * 2 * PI, h: PI / SEC + pad });
    }
    for (const t of T) t.m.visible = false; this.lights(ex, ey, ez);
  }
  // 街の外の灯り：地平線の上に出るものだけを選ぶ
  lights(ex, ey, ez) {
    const f = this.D.farP; if (!f) return; const { g, F, n, o: [ox, oy] } = f, [bx, bz, bw, bd] = this.D.box, I = []; for (let i = 0; i < n; i++) { const x = F[i * 2] * 4 + ox, z = -F[i * 2 + 1] * 4 + oy, u = (x - bx) / bw, v = (z - bz) / bd; if (min(u, 1 - u, v, 1 - v) > .012) continue; const dx = x - ex, dz = z - ez, d = hypot(dx, dz), b = floor((atan2(dz, dx) + 2 * PI) * KB); for (let e = 0; e < this.eyes.length; e++) { const s = (10 - this.eyes[e]) / d - d / BE + .0016, h = this.HZ[e]; if (s > min(h[b % NB], h[(b + 1) % NB], h[(b + NB - 1) % NB])) { I.push(i); break; } } }
    this.L = I.length; g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1));
  }
  // 画面に入る方位の組だけを見せる
  update(cam) {
    const v = new THREE.Vector3(), e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], fl = hypot(fx, fz); let half = PI; if (fl > .2) { half = 0; const a0 = atan2(fz, fx); for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) { v.set(x, y, .5).unproject(cam).sub(cam.position); if (v.x * fx + v.z * fz <= 0) { half = PI; break; } const d = atan2(v.z, v.x) - a0; half = max(half, abs(atan2(sin(d), cos(d)))); } }
    const a = atan2(fz, fx); for (const q of this.O) { const d = q.a - a; q.o.visible = q.s === SEC || half >= PI || abs(atan2(sin(d), cos(d))) < half + q.h + .02; }
  }
  dispose() { for (const { o, g } of this.O) { o.parent?.remove(o); free(g, { position: 1, normal: 1 }); } this.O = []; this.D.farP?.g.setIndex(null); }
}
