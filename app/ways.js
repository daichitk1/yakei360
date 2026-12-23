// 道筋の計算：交差点の場所、行き過ぎた端の切り落とし、路面の帯の節、足もとの道の形
const { max, min, abs, hypot, floor, sqrt } = Math;

/* 道の幅。h=車道の半分の幅 e=中央から歩道の外側まで n=片側の車線の数 */
export const road = w => { const h = max(2.8, min(12.5, w.w * (w.c === 2 ? .66 : .56))); return { h, e: max(3.6, w.w * .97), n: h > 8.5 ? 3 : h > 5.6 ? 2 : 1 }; };
const BIG = 4.2, CELL = 48; // これより広い車道は、横断歩道と停止線のある交差点を作る

/* 道どうしの交わりを、線と線の交点から求める。交差点を通り過ぎてのびた端は、相手の道の向こう側の縁で切る。
   w.S=点ごとの道のり w.X=[[交差点の中心の道のり, 半分の長さ, 種類],…]。種類 2:広い道どうし 1:広い道に出る細い道 0:細い道どうし */
export function joints(Q, buf) {
  const G = new Map(), key = (i, j) => i * 100003 + j;
  Q.forEach((w, q) => {
    const S = w.S = [0], b = buf; w.H = []; for (let k = 1; k < w.m; k++) { const i = (w.o + k) * 4; S.push(S[k - 1] + hypot(b[i] - b[i - 4], b[i + 2] - b[i - 2])); }
    for (let k = 0; k + 1 < w.m; k++) { const i = (w.o + k) * 4, x0 = min(b[i], b[i + 4]) - 1, x1 = max(b[i], b[i + 4]) + 1, z0 = min(b[i + 2], b[i + 6]) - 1, z1 = max(b[i + 2], b[i + 6]) + 1; for (let u = floor(x0 / CELL); u <= floor(x1 / CELL); u++) for (let v = floor(z0 / CELL); v <= floor(z1 / CELL); v++) { const e = key(u, v), g = G.get(e); if (g) g.push(q * 4096 + k); else G.set(e, [q * 4096 + k]); } }
  });
  const hs = Q.map(w => road(w).h), seg = e => { const q = floor(e / 4096), k = e - q * 4096, w = Q[q], i = (w.o + k) * 4; return { q, k, w, x: buf[i], y: buf[i + 1], z: buf[i + 2], u: buf[i + 4] - buf[i], v: buf[i + 6] - buf[i + 2], l: w.S[k + 1] - w.S[k] || 1e-6 }; };
  for (const [e, L] of G) { // 交点
    if (L.length < 2) continue; const A = L.map(seg); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {
      const a = A[i], b = A[j]; if (a.q === b.q) continue; const d = a.u * b.v - a.v * b.u, sn = abs(d) / a.l / b.l; if (sn < .5) continue; const rx = b.x - a.x, rz = b.z - a.z, t = (rx * b.v - rz * b.u) / d, r = (rx * a.v - rz * a.u) / d; if (t < -.6 / a.l || t > 1 + .6 / a.l || r < -.6 / b.l || r > 1 + .6 / b.l) continue;
      if (key(floor((a.x + a.u * t) / CELL), floor((a.z + a.v * t) / CELL)) !== e || abs(a.y - b.y) > 5) continue; a.w.H.push([a.w.S[a.k] + t * a.l, hs[b.q], sn]); b.w.H.push([b.w.S[b.k] + r * b.l, hs[a.q], sn]);
    }
  }
  Q.forEach((w, q) => { // 端が相手の道の手前で終わっているところ
    const L = w.S[w.m - 1], T = []; for (const end of [0, 1]) {
      if (w.H.some(h => end ? h[0] > L - 30 : h[0] < 30)) continue; const i = (w.o + (end ? w.m - 1 : 0)) * 4, j = i + (end ? -4 : 4), x = buf[i], z = buf[i + 2], ux = x - buf[j], uz = z - buf[j + 2], ul = hypot(ux, uz) || 1; let best = null;
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const e of G.get(key(floor(x / CELL) + u, floor(z / CELL) + v)) || []) { if (floor(e / 4096) === q) continue; const b = seg(e), t = max(0, min(1, ((x - b.x) * b.u + (z - b.z) * b.v) / b.l / b.l)), d = hypot(b.x + b.u * t - x, b.z + b.v * t - z); if (d > hs[b.q] + 8 || abs(ux * b.v - uz * b.u) / ul / b.l < .5 || abs(b.y - buf[i + 1]) > 5) continue; if (!best || d < best.d) best = { d, b, t }; }
      if (best) { T.push([end ? L + best.d : -best.d, hs[best.b.q], 1]); best.b.w.H.push([best.b.w.S[best.b.k] + best.t * best.b.l, hs[q], 1]); }
    } w.E = T;
  });
  Q.forEach((w, q) => {
    const H = [...w.H, ...w.E].sort((a, b) => a[0] - b[0]), h = hs[q]; let L = w.S[w.m - 1]; delete w.H; delete w.E;
    if (H.length) { // 行き過ぎた端を切る
      const f = H[0], g = H[H.length - 1], a = f[0] > 0 && f[0] < 30 ? max(0, f[0] - f[1] / f[2]) : 0, z = g[0] < L && g[0] > L - 30 ? min(L, g[0] + g[1] / g[2]) : L;
      if ((a > .3 || z < L - .3) && z - a > 8) {
        const at = s => { let k = 0; while (k < w.m - 2 && w.S[k + 1] <= s) k++; return [k, (s - w.S[k]) / (w.S[k + 1] - w.S[k] || 1)]; }, [k0, t0] = at(a), [k1, t1] = at(z), pt = (k, t) => { const i = (w.o + k) * 4; return [0, 1, 2].map(c => buf[i + c] + (buf[i + 4 + c] - buf[i + c]) * t); }, p = pt(k0, t0), e = pt(k1, t1);
        for (let c = 0; c < 3; c++) { buf[(w.o + k0) * 4 + c] = p[c]; buf[(w.o + k1 + 1) * 4 + c] = e[c]; } w.o += k0; w.m = k1 + 2 - k0; const S = w.S = [0]; for (let k = 1; k < w.m; k++) { const i = (w.o + k) * 4; S.push(S[k - 1] + hypot(buf[i] - buf[i - 4], buf[i + 2] - buf[i - 2])); } L = w.L = S[w.m - 1]; for (const h of H) h[0] -= a;
      }
    }
    const X = w.X = []; for (const [s, o, sn] of H) {
      const big = h > BIG, ob = o > BIG; if (big && !ob) continue; const r = min(36, o / sn + h * sqrt(max(0, 1 - sn * sn)) / sn * .8), k = big ? 2 : ob ? 1 : 0, p = X[X.length - 1], a = s - r, z = s + r; if (p && a - p[0] - p[1] < (k + p[2] ? 14 : 6)) { const a0 = min(p[0] - p[1], a), z0 = max(p[0] + p[1], z); p[0] = (a0 + z0) / 2; p[1] = min(60, (z0 - a0) / 2); p[2] = max(p[2], k); } else X.push([s, r, k]);
    }
    for (const [p, e] of X.length ? [[X[0], 0], [X[X.length - 1], 1]] : []) { let a = p[0] - p[1], z = p[0] + p[1]; const m = p[2] ? 14 : 6; if (e ? z < L && z > L - m : a > 0 && a < m) { if (e) z = L + 1; else a = -1; p[0] = (a + z) / 2; p[1] = (z - a) / 2; } } // 端に残る短い切れはしには、線を引かない
  });
}

/* 帯の節。点ごとに [x,y,z, 右向きの横の向き x,z, 道のり, 交差点の中心から, 交差点の半分の長さ+64×種類]。となりの交差点との真ん中で、どちらから測るかを切り替える */
export function stations(w, buf) {
  const { S, X } = w, O = [], cut = []; for (let i = 1; i < X.length; i++) cut.push((X[i - 1][0] + X[i - 1][1] + X[i][0] - X[i][1]) / 2); let c = 0;
  const nm = k => { const a = (w.o + max(0, k - 1)) * 4, b = (w.o + min(w.m - 1, k + 1)) * 4, x = buf[b] - buf[a], z = buf[b + 2] - buf[a + 2], l = hypot(x, z) || 1; return [-z / l, x / l]; }, put = (x, y, z, n, s, r) => { const q = X[r]; O.push([x, y, z, n[0], n[1], s, q ? s - q[0] : 999, q ? q[1] + 64 * q[2] : 0]); };
  let p = null; for (let k = 0; k < w.m; k++) { const i = (w.o + k) * 4, n = nm(k); while (c < cut.length && cut[c] <= S[k]) { if (p) { const t = (cut[c] - S[k - 1]) / (S[k] - S[k - 1] || 1), f = (a, b) => a + (b - a) * t, u = [f(p[0], n[0]), f(p[1], n[1])], l = hypot(...u) || 1, a = [f(buf[i - 4], buf[i]), f(buf[i - 3], buf[i + 1]), f(buf[i - 2], buf[i + 2]), [u[0] / l, u[1] / l], cut[c]]; put(...a, c); put(...a, c + 1); } c++; } put(buf[i], buf[i + 1], buf[i + 2], n, S[k], c); p = n; }
  return O;
}

/* 地形の三角形ごとに切り分けて、ぴったり載せる。T=[[x,z,…付け足す値]×3,…] X,Z=地形の格子の線 Y=格子の高さ。戻り値は [x,y,z,…付け足す値] を3つずつ */
export function drape(T, X, Z, Y) {
  const nx = X.length, O = [], at = (A, v) => { let a = 0, b = A.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (A[m] <= v) a = m; else b = m; } return a; };
  const clip = (P, f) => { const R = [], n = P.length; if (!n) return R; let a = P[n - 1], fa = f(a); for (const b of P) { const fb = f(b); if (fa >= 0 !== fb >= 0) { const t = fa / (fa - fb); R.push(a.map((v, k) => v + (b[k] - v) * t)); } if (fb >= 0) R.push(b); a = b; fa = fb; } return R; };
  for (const P of T) {
    const xs = P.map(p => p[0]), zs = P.map(p => p[1]), i0 = at(X, min(...xs)), i1 = at(X, max(...xs)), j1 = at(Z, max(...zs)); for (let j = at(Z, min(...zs)); j <= j1; j++) {
      const R = clip(clip(P, p => p[1] - Z[j]), p => Z[j + 1] - p[1]); if (R.length < 3) continue; for (let i = i0; i <= i1; i++) {
        const C = clip(clip(R, p => p[0] - X[i]), p => X[i + 1] - p[0]); if (C.length < 3) continue; const dx = X[i + 1] - X[i], dz = Z[j + 1] - Z[j], a = Y[j * nx + i], b = Y[j * nx + i + 1], c = Y[(j + 1) * nx + i], e = Y[(j + 1) * nx + i + 1];
        for (const sd of [1, -1]) { const q = clip(C, p => sd * (1 - (p[0] - X[i]) / dx - (p[1] - Z[j]) / dz)); if (q.length < 3) continue; const v = q.map(p => { const u = (p[0] - X[i]) / dx, w = (p[1] - Z[j]) / dz; return [p[0], sd > 0 ? a + (b - a) * u + (c - a) * w : e + (c - e) * (1 - u) + (b - e) * (1 - w), p[1], ...p.slice(2)]; }); for (let k = 1; k + 1 < v.length; k++) O.push(v[0], v[k], v[k + 1]); }
      }
    }
  }
  return O;
}

/* 足もとの道の形。1マスごとに、車道の縁までの距離(内側が正)と、歩道の外側の縁までの距離。道どうしが出会う角は丸くつなぐ。W=道 (x0,z0)=左上 n=マスの数 d=1マスの大きさ skip=この道筋の区間は塗らない */
export function shape(W, buf, x0, z0, n, d, skip) {
  const F = new Float32Array(n * n).fill(-60), G = new Float32Array(n * n).fill(-60), f = new Float32Array(n * n).fill(-1e3), g = new Float32Array(n * n).fill(-1e3);
  for (const w of W) {
    const { h, e } = road(w), R = e + 7, T = []; for (let k = 0; k + 1 < w.m; k++) {
      const i = (w.o + k) * 4, ax = buf[i] - x0, az = buf[i + 2] - z0, ux = buf[i + 4] - buf[i], uz = buf[i + 6] - buf[i + 2], l = hypot(ux, uz); if (l < 1e-3 || skip?.(buf[i] + ux / 2, buf[i + 2] + uz / 2)) continue; const i0 = max(0, floor((min(ax, ax + ux) - R) / d)), i1 = min(n - 1, floor((max(ax, ax + ux) + R) / d)), j0 = max(0, floor((min(az, az + uz) - R) / d)), j1 = min(n - 1, floor((max(az, az + uz) + R) / d)); if (i0 > i1 || j0 > j1) continue;
      const A = k === 0, B = k === w.m - 2; for (let j = j0; j <= j1; j++) for (let q = i0; q <= i1; q++) {
        const px = (q + .5) * d - ax, pz = (j + .5) * d - az, t = (px * ux + pz * uz) / l, c = abs(px * uz - pz * ux) / l, o = j * n + q; let a, b; const over = t < 0 ? -t : t > l ? t - l : 0;
        if (over && (t < 0 ? A : B)) { a = -hypot(max(c - h, 0), over); b = -hypot(max(c - e, 0), over); } else { const r = over ? hypot(c, over) : c; a = h - r; b = e - r; if (!over) { if (A) { a = min(a, t); b = min(b, t); } if (B) { a = min(a, l - t); b = min(b, l - t); } } }
        if (f[o] === -1e3) T.push(o); if (a > f[o]) f[o] = a; if (b > g[o]) g[o] = b;
      }
    }
    for (const o of T) { const a = F[o], b = f[o], k = max(0, 4 - abs(a - b)) / 4; F[o] = max(a, b) + k * k; G[o] = max(G[o], g[o]); f[o] = g[o] = -1e3; }
  }
  return { F, G };
}
