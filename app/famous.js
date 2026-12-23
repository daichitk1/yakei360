// 名所の建物：横浜赤レンガ倉庫、東京駅丸の内駅舎、新宿のコクーンタワー。位置と外形はPLATEAUの寸法、窓・飾り・投光は自作
import * as THREE from 'three';
import { HASH, SKY, AIRU, BEND, ACROSS } from './air.js';

/* 面の種類 */
const S = { slate: 0, stone: 1, brick: 2, station: 3, gate: 4, drum: 5, ware: 6, ver: 7, tile: 8, iron: 9, light: 10, clock: 11, copper: 12, rail: 13, dormer: 14, under: 15 };
/* 赤レンガ倉庫：[東端までの向き, 西南の角, 地面の高さ] / 東京駅：2つのドームの中点と、南へ向かう向き */
const AK = { u: [.9709, -.2396], one: [225.1, -15.0], two: [140, -58.3], y: 2.9 }, ST = { o: [910.46, -1651.2], u: [-.2949, .9555], y: 3.4 };
/* コクーンタワー：[東, 南, 地面, 高さ, 太さ] */
const CO = [-5343.5, -2792, 39, 204, 24.6];
const loc = (o, u) => ([s, t]) => [o[0] + u[0] * s - u[1] * t, o[1] + u[1] * s + u[0] * t];
/* 元のデータの建物を外す範囲(世界の座標)。b=箱も外す広い範囲 */
export const CLEAR = {
  yokohama: [{ p: [[-2, -28], [-2, 6], [79, 6], [79, -28]].map(loc(AK.one, AK.u)) }, { p: [[-2, -31], [-2, 1.2], [151, 1.2], [151, -31]].map(loc(AK.two, AK.u)) }],
  tokyo: [{ p: [[-146, 17], [-124, 17], [-113, 31], [-87, 31], [-76, 17], [76, 17], [87, 31], [113, 31], [124, 17], [140, 17], [176, -20], [181, -46], [150, -42], [126, -13.5], [116, -13.5], [108, -20.8], [92, -20.8], [82, -12.35], [-82, -12.35], [-92, -20.8], [-108, -20.8], [-118, -12.5], [-146, -17]].map(loc(ST.o, ST.u)), b: [[-146, 46], [-70, 76], [70, 76], [146, 46], [146, -24], [108, -24], [108, 10], [-146, 10]].map(loc(ST.o, ST.u)) }, { p: Array.from({ length: 20 }, (_, i) => [CO[0] + 28 * Math.cos(i * .314159), CO[1] + 28 * Math.sin(i * .314159)]) }]
};
/* 元のデータの直し。TYPES=[東,南,用途,ずらし2つ,高さ,幅]：その場所の建物の用途を変える。1/3m単位でずらすと、壁の色や窓の並びの番号が変わる。高さと幅(m)は、実物と違いすぎる建物だけ（ぷかりさん橋は、海に浮かぶ2階建ての待合所）。TUNNEL=地下を走る線路の、この範囲の電車を隠す。QUIET=車の通らない道 */
export const TYPES = { yokohama: [[-141, -100.7, 4, 0, -1], [-120.1, -247.1, 3], [993, 1126, 4], [-192, -718, 1, -4, -3, 9.8, 15.5]], tokyo: [] };
export const TUNNEL = { yokohama: [], tokyo: [
  p => p.near(850, -1690, 260) && p.near(3716, -3251, 60) && (x => x < 3350), // 総武快速線：東京–錦糸町
  p => p.near(897, -1772, 60) && p.near(-1670, 5100, 60) && ((x, z) => z < 3150), // 横須賀線：東京–品川
  p => p.near(737, -1268, 60) && p.near(5726, 1242, 60) && (x => x < 3900) // 京葉線：東京–越中島
] };
export const QUIET = { yokohama: [], tokyo: [[793.5, -1689.3]] };
export const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };

/* 面をためる。[s,t]=建物の向きに沿った座標(m)、y=地面からの高さ */
class Mass {
  constructor(o, u, y) { this.o = o; this.u = u; this.y = y; this.A = [[], [], [], []]; this.R = [[], [], [], []]; this.L = []; this.at = loc(o, u); }
  put(q, n, uv, st, W, sd, fl) { const X = st === S.rail ? this.R : this.A; for (const i of q.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { X[0].push(q[i][0], this.y + q[i][1], q[i][2]); X[1].push(...n); X[2].push(...uv[i]); X[3].push(st, W, sd, fl); } }
  /* 壁。a→b は外から見て左→右 */
  wall(a, b, y0, y1, st, fl = 1, o = {}) { const A = this.at(a), B = this.at(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), T = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], v = o.v ?? 0, x = o.x ?? 0; this.put([[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]]], [-T[1], 0, T[0]], [[x, y0 - v], [x + L, y0 - v], [x + L, y1 - v], [x, y1 - v]], st, o.W ?? L, o.sd ?? (Math.abs(a[0] * 7.3 + a[1] * 3.1) % 97 | 0) + 1, fl); }
  ring(P, y0, y1, st, fl, o = {}) { P.forEach((a, i) => { if (!o.skip?.includes(i)) this.wall(a, P[(i + 1) % P.length], y0, y1, o.st?.[i] ?? st, fl, o); }); }
  /* 三角の妻壁 */
  gable(a, b, y0, y1, yr, st, fl) { this.wall(a, b, y0, y1, st, fl); const A = this.at(a), B = this.at(b), L = Math.hypot(B[0] - A[0], B[1] - A[1]), T = [(B[0] - A[0]) / L, (B[1] - A[1]) / L]; this.put([[A[0], y1, A[1]], [B[0], y1, B[1]], [(A[0] + B[0]) / 2, yr, (A[1] + B[1]) / 2]], [-T[1], 0, T[0]], [[0, y1], [L, y1], [L / 2, yr]], st, L, 5, fl); }
  /* 屋根などの傾いた面。点は[s,t,高さ] */
  face(P, st, fl = .3, sd = 1) { const Q = P.map(([s, t, y]) => { const [x, z] = this.at([s, t]); return [x, y, z]; }), a = new THREE.Vector3(...Q[0]), b = new THREE.Vector3(...Q[1]), c = new THREE.Vector3(...Q[2]), n = b.clone().sub(a).cross(c.clone().sub(a)); if (n.lengthSq() < 1e-6) return; n.normalize(); if (n.y < 0) n.negate(); const e = Math.abs(n.y) > .995 ? new THREE.Vector3(this.u[0], 0, this.u[1]) : new THREE.Vector3(n.z, 0, -n.x).normalize(), f = new THREE.Vector3().crossVectors(n, e); this.put(Q, [n.x, n.y, n.z], Q.map(q => { const v = new THREE.Vector3(...q).sub(a); return [v.dot(e), v.dot(f)]; }), st, 0, sd, fl); }
  box(s0, s1, t0, t1, y0, y1, st, fl = .5, top = st, under) { this.ring([[s0, t1], [s1, t1], [s1, t0], [s0, t0]], y0, y1, st, fl); this.face([[s0, t1, y1], [s1, t1, y1], [s1, t0, y1], [s0, t0, y1]], top, fl); if (under !== undefined) { const q = [[s0, t1], [s1, t1], [s1, t0], [s0, t0]].map(this.at); this.put(q.map(([x, z]) => [x, y0, z]), [0, -1, 0], q, under, 0, 1, fl); } }
  /* 四角錐・寄せ棟。ridge=棟の両端のs */
  hip(s0, s1, t0, t1, y0, y1, st, fl, r0 = (s0 + s1) / 2, r1 = r0, tr = (t0 + t1) / 2) { this.face([[s0, t1, y0], [s1, t1, y0], [r1, tr, y1], [r0, tr, y1]], st, fl); this.face([[s1, t0, y0], [s0, t0, y0], [r0, tr, y1], [r1, tr, y1]], st, fl); this.face([[s1, t1, y0], [s1, t0, y0], [r1, tr, y1]], st, fl); this.face([[s0, t0, y0], [s0, t1, y0], [r0, tr, y1]], st, fl); }
  /* n角の塔。prof=[[半径,高さ,面の種類,投光]…] */
  tower(cs, ct, prof, n, rot = 0, W) { const q = (r, i) => { const a = (i + .5) / n * 6.28319 + rot, k = r / Math.cos(Math.PI / n); return [cs + Math.sin(a) * k, ct + Math.cos(a) * k]; }; for (let j = 0; j + 1 < prof.length; j++) { const [r0, y0, st, fl = .5] = prof[j], [r1, y1] = prof[j + 1]; for (let i = 0; i < n; i++) { const a = q(r0, i), b = q(r0, i + 1); if (Math.abs(r0 - r1) < .02) this.wall(a, b, y0, y1, st, fl, { sd: i + 3 }); else this.face([[...a, y0], [...b, y0], [...q(r1, i + 1), y1], [...q(r1, i), y1]].slice(0, r1 < .02 ? 3 : 4), st, fl, i + 3); } } }
  lamp(s, t, y, c, k = .5) { const [x, z] = this.at([s, t]); this.L.push([x, this.y + y, z, ...c, k]); }
}

/* ───────── 横浜赤レンガ倉庫 ───────── */
function warehouse(m, len, ver, o = {}) {
  const w = 22.9, H = 14.9, R = 17.9, bay = 3.85;
  // 階段室：正面に張り出す
  const south = [], cut = [0, ...ver.south.flat(), len]; let px = 0;
  for (const [a, b] of ver.south) { if (a > px) south.push([px, a, 1]); south.push([a, b, 0]); px = b; } if (px < len) south.push([px, len, 1]);
  for (const [a, b, out] of south) { const t = out && ver.south.length ? 3.8 : 0; if (b - a < .5) continue; if (t) { m.gable([a, t], [b, t], 0, H, H + Math.min(4.2, (b - a) * .42), S.ware, 1); m.wall([a, 0], [a, t], 0, H, S.brick, .8); m.wall([b, t], [b, 0], 0, H, S.brick, .8); const y = H + Math.min(4.2, (b - a) * .42), c = (a + b) / 2; m.face([[a - .2, t + .15, H], [c, t + .15, y + .15], [c, -6, y + .15], [a - .2, -6, H]], S.tile, .12); m.face([[c, t + .15, y + .15], [b + .2, t + .15, H], [b + .2, -6, H], [c, -6, y + .15]], S.tile, .12); } else m.wall([a, 0], [b, 0], 0, H, ver.south.length ? S.ver : S.ware, 1); }
  // 北側と妻
  if (ver.north) { let q = len; for (const [a, b] of [...ver.north].reverse()) { if (b < q) m.wall([q, -w], [b, -w], 0, H, S.ware, 1); m.wall([b, -w], [a, -w], 0, H, S.ver, 1); q = a; } if (q > 0) m.wall([q, -w], [0, -w], 0, H, S.ware, 1); } else m.wall([len, -w], [0, -w], 0, H, S.ware, 1);
  m.gable([len, 0], [len, -w], 0, H, R + .6, S.ware, 1); m.gable([0, -w], [0, 0], 0, H, R + .6, S.ware, 1);
  // 屋根と防火壁
  for (const [t0, t1] of [[.7, -w / 2], [-w - .7, -w / 2]]) m.face([[0, t0, H - .1], [len, t0, H - .1], [len, t1, R], [0, t1, R]], S.tile, .10);
  const nf = Math.max(1, Math.round(len / 26)); for (let i = 1; i < nf; i++) { const s = len / nf * i; for (const e of [-1, 1]) m.wall([s + e * .28, e > 0 ? .4 : -w - .4], [s + e * .28, e > 0 ? -w - .4 : .4], H - .3, H + .35, S.brick, .25); for (const [a, b] of [[.45, -w / 2], [-w - .45, -w / 2]]) { m.face([[s - .32, a, H + .55], [s + .32, a, H + .55], [s + .32, b, R + .6], [s - .32, b, R + .6]], S.stone, .22); for (const e of [-1, 1]) { const A = m.at([s + e * .3, a]), B = m.at([s + e * .3, b]); m.put([[A[0], H - .1, A[1]], [B[0], R, B[1]], [B[0], R + .6, B[1]], [A[0], H + .55, A[1]]], [m.u[0] * e, 0, m.u[1] * e], [[0, H], [11, R], [11, R + .6], [0, H + .6]], S.brick, 12, 3, .2); } } }
  // ベランダ：鉄の柱と床、手すり
  const deck = (a, b, sg) => { const t0 = sg > 0 ? 0 : -w, d = 3.7, T = v => t0 + sg * v, n = Math.max(1, Math.round((b - a) / bay)), sp = (b - a) / n; for (const y of [5.05, 9.75]) { m.box(a, b, Math.min(T(0), T(d)), Math.max(T(0), T(d)), y - .22, y, S.iron, .55, S.iron, S.under); const f = sg > 0 ? [[a, T(d - .05)], [b, T(d - .05)]] : [[b, T(d - .05)], [a, T(d - .05)]]; m.wall(...f, y, y + 1.12, S.rail, .8, { v: y }); } for (let i = 0; i <= n; i++) { const s = a + sp * i, c = T(d - .1); m.box(s - .09, s + .09, c - .09, c + .09, 0, 10.8, S.iron, .8); if (i < n) for (const y of [4.6, 9.3]) m.lamp(s + sp / 2, T(1.7), y, [1.25, .86, .50], .42); } };
  for (const [a, b] of ver.south) deck(a, b, 1); for (const [a, b] of ver.north || []) deck(a, b, -1);
  // 足もとの投光器の光
  for (let s = 3; s < len; s += 7.7) m.lamp(s, (ver.south.length ? 5 : 1.6), .25, [1.5, 1.02, .58], .5);
  if (o.tower) m.box(o.tower, o.tower + 5.4, 0, 3.6, 0, 15.5, S.brick, .9, S.stone);
}

/* ───────── 東京駅丸の内駅舎 ───────── */
function station(m, small) {
  const E = 17.9, F = 10.1, B = -11;
  // 翼：3階建ての壁、欄干、スレートの屋根、屋根窓
  const wing = (s0, s1, o = {}) => { const f = o.f ?? F; m.wall([s0, f], [s1, f], 0, E, S.station, 1); m.wall([s1, B], [s0, B], 0, E, S.station, .35); m.box(s0, s1, f - .1, f + .55, E - 1.75, E - .95, S.stone, .75); m.face([[s0, f - .35, E - .4], [s1, f - .35, E - .4], [s1, f - 3.2, E + 2.5], [s0, f - 3.2, E + 2.5]], S.slate, .20); m.face([[s0, f - 3.2, E + 2.5], [s1, f - 3.2, E + 2.5], [s1, -.4, E + 4.2], [s0, -.4, E + 4.2]], S.slate, .13); m.face([[s1, B + .3, E - .2], [s0, B + .3, E - .2], [s0, -.4, E + 4.2], [s1, -.4, E + 4.2]], S.slate, .08); const n = Math.max(1, Math.round((s1 - s0) / 11)); for (let i = 0; i < n; i++) dormer(s0 + (s1 - s0) * (i + .5) / n, f - 1.35, E + .35); };
  const dormer = (s, t, y) => { const a = 1.05, h = 1.55, k = .95; m.wall([s - a, t], [s + a, t], y, y + h, S.dormer, .75, { v: y }); const A = m.at([s - a - .15, t + .02]), C = m.at([s + a + .15, t + .02]), N = [-m.u[1], 0, m.u[0]]; m.put([[A[0], y + h, A[1]], [C[0], y + h, C[1]], [(A[0] + C[0]) / 2, y + h + k, (A[1] + C[1]) / 2]], N, [[0, 0], [2, 0], [1, 1]], S.stone, 2, 1, .6); m.wall([s - a, t - 3], [s - a, t], y - .3, y + h, S.slate, .15); m.wall([s + a, t], [s + a, t - 3], y - .3, y + h, S.slate, .15); m.face([[s - a - .15, t + .1, y + h], [s, t + .1, y + h + k], [s, t - 4, y + h + k], [s - a - .15, t - 4, y + h]], S.copper, .22); m.face([[s, t + .1, y + h + k], [s + a + .15, t + .1, y + h], [s + a + .15, t - 4, y + h], [s, t - 4, y + h + k]], S.copper, .22); };
  // 方形屋根の小さな棟
  const pav = (s0, s1, f, e, top) => { m.wall([s0, f], [s1, f], 0, e, S.station, 1.05); m.wall([s0, F - 2], [s0, f], 0, e, S.brick, .7); m.wall([s1, f], [s1, F - 2], 0, e, S.brick, .7); m.box(s0 - .3, s1 + .3, F - 8, f + .4, e - .5, e + .15, S.stone, .75); m.ring([[s0, f], [s1, f], [s1, F - 8], [s0, F - 8]], E, e, S.brick, .5); m.hip(s0 - .2, s1 + .2, F - 8, f + .3, e + .15, top, S.slate, .24, undefined, undefined, (F - 8 + f) / 2); m.tower((s0 + s1) / 2, (F - 8 + f) / 2, [[.32, top - .4, S.copper, .4], [.2, top + 1, S.copper, .4], [.02, top + 2.4, S.copper, .4]], 6); };
  // 小さなドームの付いた角の塔
  const turret = (s, t) => { m.tower(s, t, [[4.1, 0, S.station, 1], [4.1, E - 1, S.stone, .7], [4.5, E - .9, S.stone, .7], [4.5, E - .1, S.stone, .6], [3.6, E, S.drum, .7], [3.6, E + 3, S.stone, .6], [3.95, E + 3.2, S.slate, .3], [3.4, E + 4.6, S.slate, .3], [2, E + 5.7, S.slate, .28], [.5, E + 6.2, S.copper, .4], [.3, E + 7.6, S.copper, .4], [.02, E + 8.8, S.copper, .4]], 8); };
  // ドームの棟
  const dome = g => { const c = g * 98.2, X = (s, t) => [c + s, t], P = [[-23.4, F], [-11.6, 23], [-10, 23.6], [10, 23.6], [11.6, 23], [23.4, F], [14, B], [6.2, -19.3], [-9.6, -19.3], [-18, B]].map(([s, t]) => X(s, t)); const st = [S.station, S.brick, S.gate, S.brick, S.station, S.station, S.station, S.station, S.station, S.station];
    m.ring(P, 0, E, S.station, 1, { st, skip: [5, 9] }); // 正面と斜めの面
    P.forEach((a, i) => { if (i > 4) return; const b = P[i + 1], q = (p, k) => [c + (p[0] - c) * k, (p[1] - 2) * k + 2]; const a2 = q(a, 1.02), b2 = q(b, 1.02); m.wall(a2, b2, E - 1.2, E - .1, S.stone, .75); m.face([[...a, E - .1], [...b, E - .1], [...b2, E - .1], [...a2, E - .1]], S.stone, .5); });
    // 八角の裾屋根
    const rO = [[-21, 9], [-10.6, 21.4], [10.6, 21.4], [21, 9], [19, -9.4], [6.6, -18.6], [-8.6, -18.6], [-19, -9.4]], rI = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = (-67.5 + i * 45) * Math.PI / 180, k = 10.9 / Math.cos(Math.PI / 8); return [Math.sin(a) * k, Math.cos(a) * k - .4]; }); rO.forEach((a, i) => { const b = rO[(i + 1) % 8], d = rI[(i + 1) % 8], e = rI[i]; m.face([[...X(...a), E - .1], [...X(...b), E - .1], [...X(...d), 24.2], [...X(...e), 24.2]], S.slate, .26, i); const x = (a[0] + b[0]) / 2 * .80, z = (a[1] + b[1]) / 2 * .80; if (i % 2 === 0 && i < 4 && !i) 0; });
    // 正面のアーチ形の破風と時計
    { const hw = 4.8, n = small ? 10 : 18, t = 23.7, yb = E - .6, r = 5.0, Y = x => yb + 1.9 + 3.3 * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)), [A, C] = [m.at(X(-hw, t)), m.at(X(hw, t))]; for (let i = 0; i < n; i++) { const x0 = -hw + 2 * hw * i / n, x1 = -hw + 2 * hw * (i + 1) / n, a = m.at(X(x0, t)), b = m.at(X(x1, t)); m.put([[a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], Y(x1), b[1]], [a[0], Y(x0), a[1]]], [-m.u[1], 0, m.u[0]], [[x0 + hw, yb], [x1 + hw, yb], [x1 + hw, Y(x1)], [x0 + hw, Y(x0)]], S.brick, 0, 7, .85); const o0 = [X(x0 * 1.06, t + .5), Y(x0) + .45], o1 = [X(x1 * 1.06, t + .5), Y(x1) + .45], p0 = m.at(o0[0]), p1 = m.at(o1[0]), q0 = m.at(X(x0 * .93, t + .5)), q1 = m.at(X(x1 * .93, t + .5)); m.put([[q0[0], Y(x0) - .35, q0[1]], [q1[0], Y(x1) - .35, q1[1]], [p1[0], o1[1], p1[1]], [p0[0], o0[1], p0[1]]], [-m.u[1], 0, m.u[0]], [[0, 0], [1, 0], [1, 1], [0, 1]], S.stone, 1, 1, .85); m.face([[...X(x0 * 1.06, t + .5), Y(x0) + .45], [...X(x1 * 1.06, t + .5), Y(x1) + .45], [...X(x1, t - 11), Y(x1) + .45], [...X(x0, t - 11), Y(x0) + .45]], S.slate, .22); }
      const a = m.at(X(-1.5, t + .12)), b = m.at(X(1.5, t + .12)), y = E + 1.75; m.put([[a[0], y - 1.5, a[1]], [b[0], y - 1.5, b[1]], [b[0], y + 1.5, b[1]], [a[0], y + 1.5, a[1]]], [-m.u[1], 0, m.u[0]], [[-1, -1], [1, -1], [1, 1], [-1, 1]], S.clock, 1, 1, .8); }
    for (const [s, t] of [[-15.2, 15.2], [15.2, 15.2]]) m.tower(...X(s * .86, t * .86), [[1.5, E - .3, S.dormer, .7], [1.5, E + 2.5, S.stone, .6], [1.8, E + 2.6, S.copper, .35], [1.1, E + 3.7, S.copper, .35], [.02, E + 4.3, S.copper, .35]], 8);
    // 胴とドーム
    m.tower(c, -.4, [[10.9, 23.6, S.stone, .6], [10.9, 24.3, S.drum, .85], [10.9, 28.4, S.stone, .7], [11.6, 28.8, S.stone, .7], [11.6, 29.3, S.slate, .34], [11.05, 30.6, S.slate, .33], [10.0, 32.2, S.slate, .32], [8.4, 33.7, S.slate, .30], [6.3, 34.9, S.slate, .28], [3.8, 35.7, S.copper, .30], [2.6, 35.9, S.stone, .55], [2.6, 36.7, S.copper, .35], [1.2, 37.2, S.copper, .35], [.35, 38, S.copper, .4], [.22, 39.6, S.copper, .4], [.02, 41.2, S.copper, .4]], 8);
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 6.28319, k = 1 / Math.cos(Math.PI / 8), pr = [[11.6, 29.3], [11.05, 30.6], [10, 32.2], [8.4, 33.7], [6.3, 34.9], [3.8, 35.7]]; for (let j = 0; j + 1 < pr.length; j++) { const q = (r, d) => { const e = a + d / r; return [c + Math.sin(e) * r * k, -.4 + Math.cos(e) * r * k]; }; m.face([[...q(pr[j][0], -.22), pr[j][1] + .16], [...q(pr[j][0], .22), pr[j][1] + .16], [...q(pr[j + 1][0], .22), pr[j + 1][1] + .16], [...q(pr[j + 1][0], -.22), pr[j + 1][1] + .16]], S.copper, .42); }
      // 丸窓の屋根窓
      const b = i / 8 * 6.28319, n = [Math.sin(b), Math.cos(b)], h = [n[1], -n[0]], q = (r, w) => [c + n[0] * r + h[0] * w, -.4 + n[1] * r + h[1] * w]; m.wall(q(11.25, 1.15).map((v, z) => v), q(11.25, -1.15), 29.4, 32, S.dormer, .8, { v: 29.4 }); m.wall(q(11.25, -1.15), q(8.6, -1.15), 29.4, 32, S.slate, .2); m.wall(q(8.6, 1.15), q(11.25, 1.15), 29.4, 32, S.slate, .2); m.face([[...q(11.4, -1.3), 32], [...q(11.4, 0), 32.7], [...q(8, 0), 32.7], [...q(8, -1.3), 32]], S.copper, .3); m.face([[...q(11.4, 0), 32.7], [...q(11.4, 1.3), 32], [...q(8, 1.3), 32], [...q(8, 0), 32.7]], S.copper, .3); m.lamp(...q(12.4, 0), 25, [1.1, .82, .52], .4); }
    // 車寄せの庇
    { const f = [[-15, 23.7], [-13, 30], [13, 30], [15, 23.7]].map(([s, t]) => X(s, t)); const y = 5.1; for (let i = 0; i < 3; i++) m.wall(f[i], f[i + 1], y - .45, y, S.stone, .55); m.face(f.map(p => [...p, y]), S.copper, .25); const q = f.map(m.at); m.put(q.map(([x, z]) => [x, y - .45, z]), [0, -1, 0], q, S.under, 0, 1, 1); for (const s of [-12.4, -6.2, 0, 6.2, 12.4]) m.box(...[c + s - .16, c + s + .16], 29.1, 29.4, 0, y - .4, S.iron, .7); for (let i = -2; i <= 2; i++) m.lamp(...X(i * 5.2, 26.6), y - .6, [1.5, 1.2, .82], .5); }
  };
  dome(-1); dome(1); turret(-136.7, 9.9); turret(-136.7, -10.4); turret(133.4, 9.9);
  wing(-133, -121.2); m.wall([-136.7, -7], [-136.7, 6.4], 0, E, S.station, .8);
  wing(-75, -56); wing(-45.3, -20); wing(16, 38.6); wing(49, 75); pav(-56, -45.3, 12.5, 19.6, 25); pav(38.6, 49, 12.5, 19.6, 25); wing(121.2, 130);
  // 中央：皇室用玄関のある棟
  wing(-14, 10, { f: 10.6 }); pav(-20, -14, 13, 20.6, 24.4); pav(10, 16, 13, 20.6, 24.4);
  m.hip(-15, 11, -10.8, 9.6, 19.2, 28.9, S.slate, .26, -6, 2, -.4); m.box(-6.2, 2.2, -.7, -.1, 28.8, 29.5, S.copper, .45); for (const s of [-6, 2]) m.tower(s, -.4, [[.4, 29.4, S.copper, .45], [.25, 31, S.copper, .45], [.02, 32.6, S.copper, .45]], 6);
  { const t = 12, a = -5.6, b = 1.6, c = -2; m.wall([a, t], [b, t], 0, 19, S.gate, 1.1); m.wall([a, 9], [a, t], 0, 19, S.brick, .7); m.wall([b, t], [b, 9], 0, 19, S.brick, .7); const n = 12, hw = 3.6; for (let i = 0; i < n; i++) { const x0 = -hw + 2 * hw * i / n, x1 = -hw + 2 * hw * (i + 1) / n, Y = x => 19 + 2.9 * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2)), A = m.at([c + x0, t]), C = m.at([c + x1, t]); m.put([[A[0], 18.6, A[1]], [C[0], 18.6, C[1]], [C[0], Y(x1), C[1]], [A[0], Y(x0), A[1]]], [-m.u[1], 0, m.u[0]], [[0, 0], [1, 0], [1, 1], [0, 1]], S.stone, 1, 1, .8); m.face([[c + x0, t + .2, Y(x0)], [c + x1, t + .2, Y(x1)], [c + x1, 2, Y(x1)], [c + x0, 2, Y(x0)]], S.slate, .22); }
    m.box(-7.2, 3.2, 12, 18.4, 5, 6.6, S.stone, .8, S.stone, S.under); for (const s of [-6.8, -3.6, -.4, 2.8]) m.box(s - .38, s + .38, 17.4, 18.2, 0, 5, S.stone, .9); for (const s of [-5.2, -2, 1.2]) m.lamp(s, 15.4, 4.7, [1.4, 1.02, .62], .5); }
  // 南へ折れる棟
  { const A = [138, 9.3], d = [.701, -.713], L = 44, n = [d[1], -d[0]], q = (s, t) => [A[0] + d[0] * s + n[0] * t, A[1] + d[1] * s + n[1] * t]; const Wd = 21.4; m.wall(q(0, 0), q(L, 0), 0, E, S.station, 1); m.wall(q(L, 0), q(L, Wd), 0, E, S.station, .8); m.wall(q(L, Wd), q(6.5, Wd), 0, E, S.station, .35); m.wall(q(-.4, -.45), q(L + .3, -.45), E - 1.75, E - .95, S.stone, .75); m.face([[...q(0, .35), E - .4], [...q(L, .35), E - .4], [...q(L - 1, 3.2), E + 2.5], [...q(0, 3.2), E + 2.5]], S.slate, .2); m.face([[...q(0, 3.2), E + 2.5], [...q(L - 1, 3.2), E + 2.5], [...q(L - 8, Wd / 2), E + 4.2], [...q(0, Wd / 2), E + 4.2]], S.slate, .13); m.face([[...q(L, Wd), E - .3], [...q(0, Wd), E - .3], [...q(0, Wd / 2), E + 4.2], [...q(L - 8, Wd / 2), E + 4.2]], S.slate, .08); m.face([[...q(L, .3), E - .4], [...q(L, Wd), E - .4], [...q(L - 8, Wd / 2), E + 4.2]], S.slate, .15); m.face([[...q(-9, 2), E + 1], [...q(1, .4), E - .2], [...q(1, Wd), E - .2], [...q(-14, 12), E + 3]], S.slate, .12);
    const P = [q(L - 9.6, -1.6), q(L + .6, -1.6), q(L + .6, 8), q(L - 9.6, 8)]; m.ring(P, 0, 19.6, S.station, 1.05, { st: [S.station, S.station, S.brick, S.brick] }); const c = q(L - 4.5, 3.2); P.forEach((a, i) => m.face([[...a, 19.6], [...P[(i + 1) % 4], 19.6], [...c, 25]], S.slate, .24)); m.ring(P.map(p => [c[0] + (p[0] - c[0]) * 1.06, c[1] + (p[1] - c[1]) * 1.06]), 19, 19.7, S.stone, .75); m.tower(...c, [[.3, 24.6, S.copper, .4], [.2, 26, S.copper, .4], [.02, 27.2, S.copper, .4]], 6);
    m.tower(168, -32, [[7.1, 0, S.station, .7], [7.1, 10.4, S.stone, .6], [7.5, 10.6, S.stone, .6], [7.5, 11.4, S.slate, .2], [2.4, 13.2, S.copper, .3], [2.4, 14.6, S.slate, .25], [.02, 16, S.slate, .25]], 12); }
  for (const g of [-1, 1]) for (let s = 21; s < 77; s += 3.62) m.lamp(g * s - 2, 12.6, .3, [1.4, 1.0, .60], .32);
}

/* ───────── 描く ───────── */
const LM = 'uniform sampler2D l0,l1;uniform vec4 b0,b1;vec3 lm(vec2 p){vec3 L=textureLod(l0,(p-b0.xy)/b0.z,1.5).rgb;if(b1.w>.5){vec2 v=(p-b1.xy)/b1.z;if(max(abs(v.x-.5),abs(v.y-.5))<.48)L=textureLod(l1,v,2.).rgb;}return L*L*7.;}';
const FS = HASH + SKY + AIRU + ACROSS + LM + `uniform float uStreet,uAmb,uLit;uniform vec4 uCut;varying vec3 vP,vN;varying vec2 vU;flat varying vec4 vS;
  float pl(float x,float a,float b,float w){return clamp((min(x+w*.5,b)-max(x-w*.5,a))/max(w,1e-4),0.,1.);}
  float cv(float d,float w){return clamp(.5-d/max(w,1e-4),0.,1.);}
  float aw(vec2 q,float h,float a,float b,float r){return max(abs(q.x)-h,max(a-q.y,q.y-b+r*q.x*q.x/(h*h)));}
  vec3 bricks(vec2 p,vec2 fw,float sd){vec2 b=vec2(.235,.078),q=p/b;q.x+=.5*mod(floor(q.y),2.);float k=1.-smoothstep(.25,.9,max(fw.x/b.x,fw.y/b.y)),h=h1(floor(q)+sd);vec2 f=abs(fract(q)-.5)*b;float j=(1.-smoothstep(.0,.008+fw.y,.5*b.y-f.y))*(1.-smoothstep(.2,.7,fw.y/b.y));float n=vn(p*.42+sd)*.5+vn(p*1.7+sd*3.)*.3+vn(p*6.)*.2;
    vec3 c=mix(vec3(.272,.122,.080),vec3(.372,.190,.128),n)*mix(1.,.66+.68*h,k);c*=1.-.28*smoothstep(.55,.85,vn(vec2(p.x*1.1+sd,p.y*.09)));return mix(c,vec3(.30,.27,.23),j*.55);}
  const vec3 WH=vec3(.60,.555,.475);
  /* 窓：開口・見込み・枠・ガラス。戻り値は壁の色、em=発光 */
  vec3 win(vec3 wall,vec2 q,vec3 lv,float hw,float a,float b,float r,float dp,vec3 fc,vec2 mu,float on,vec3 lc,float w,vec3 E,float s,inout vec3 em){
    float o=cv(aw(q,hw,a,b,r),w);if(o<=0.)return wall;vec2 g=q+lv.xy/lv.z*dp;float gi=cv(aw(g,hw,a,b,r),w);vec3 rv=wall*.8*(g.y>b-r?1.35:g.y<a?.30:.75);
    vec2 u=vec2((g.x+hw)/(2.*hw),(g.y-a)/(b-a));vec2 z=vec2(2.*hw,b-a)/mu;vec2 e=(.5-abs(fract(u*mu)-.5))*z;float fr=max(1.-smoothstep(.028,.034+w,min(e.x,e.y)),cv(-aw(g,hw-.09,a+.09,b-.09,r),w));fr*=1.-smoothstep(.3,1.2,w/z.x)*.5;
    float cu=step(.45,h1(vec2(s,3.))),x=abs(u.x-.5)*2.;vec3 li=lc*(on*(.42+.58*h1(vec2(s,7.)))*(.62+.55*u.y)*mix(1.,.55+.45*smoothstep(.45,.62,x)*(.8+.2*sin(u.x*70.)),cu)*(.86+.28*vn(g*vec2(5.,2.)+s)));
    vec3 rf=sky(vec3(0.,.12,0.))*.10+vec3(.004);vec3 gc=mix(li+rf,fc*E*.55+li*.25,fr);em+=gc*o*gi;return wall*(1.-o)+rv*o*(1.-gi);}
  void main(){vec3 N=normalize(vN),V=vP-cameraPosition;float d=length(V);vec3 vd=V/d;if(dot(N,vd)>0.)N=-N;if(uCut.z>0.&&vP.y>uCut.w&&distance(vP.xz,uCut.xy)<uCut.z)discard;
    float st=vS.x,W=vS.y,sd=vS.z,fl=vS.w;vec2 p=vU,fw=max(fwidth(p),vec2(1e-3));float w=max(fw.x,fw.y)*1.05,y=p.y;vec3 T=vec3(N.z,0.,-N.x),lv=vec3(dot(vd,T),vd.y,max(.16,-dot(vd,N)));
    float show=uStreet*mix(.42,1.,smoothstep(.30,.8,uLit));vec3 FL=vec3(1.,.735,.455)*show,L=lm(vP.xz+N.xz*4.)*uStreet,sk=domeL(N)*uAmb,al=vec3(.3),em=vec3(0),E=FL*fl;float gl=0.;
    bool wl=st>1.5&&st<7.5;
    if(wl){ // 足もとから照らし上げる光の帯
      float sp=st>5.5?7.7:3.62,x=(fract(p.x/sp)-.5)*sp,k=.75+.26*max(y,0.);float sc=exp(-x*x/(k*k))/(.45+.32*k);sc=mix(sc,1.25/(.45+.32*k)*min(1.,k/sp*1.77),smoothstep(.2,.7,fw.x/sp));E=FL*fl*(st>5.5?1.30*sc*exp(-max(y,0.)*.03)+.24*exp(-max(y,0.)/16.)+.07:.62*sc*exp(-max(y,0.)*.05)+.42*exp(-max(y,0.)/20.)+.16);al=bricks(p,fw,sd);}
    if(st<.5){float r=floor(p.y/.26),x=p.x+.5*.42*mod(r,2.),h=h1(vec2(floor(x/.42),r)+sd),k=1.-smoothstep(.3,1.,w/.26);al=mix(vec3(.105,.112,.124),vec3(.165,.172,.185),mix(.5,h,k))*(1.-.45*k*smoothstep(.72,1.,fract(p.y/.26)))*(.85+.3*vn(p*.6));gl=.18;}
    else if(st<1.5){al=WH*(.86+.26*vn(p*1.3+sd))*(1.-.25*smoothstep(.55,.85,vn(vec2(p.x*2.,p.y*.3))));}
    else if(st<2.5){float b=pl(fract(y/1.02),.0,.17,fw.y/1.02)*step(W,30.);if(W>.5&&W<14.)al=mix(al,WH,b*.9);}
    else if(st<4.5){ // 東京駅：赤レンガに白い石の帯
      bool gt=st>3.5;float n=max(1.,floor(W/(gt&&y<6.4?5.4:3.62)+.5)),bw=W/n,i=floor(p.x/bw),x=(fract(p.x/bw)-.5)*bw,ax=abs(x);float f=y<6.4?0.:y<11.7?1.:2.;vec4 q=f<.5?(gt?vec4(1.7,.05,5.35,1.45):vec4(.78,1.45,5.0,.25)):f<1.5?vec4(.66,7.35,10.35,.02):vec4(.62,12.35,14.95,.5);if(!gt&&W<4.4&&f<.5)q=vec4(.66,1.6,4.6,.3);
      float far=smoothstep(.22,.7,fw.x/bw),wh=pl(fract((y-.35)/1.02),0.,.175,fw.y/1.02);wh*=1.-cv(aw(vec2(x,y),q.x+.17,q.y-.24,q.z+.22,q.w),w);
      wh=max(wh,cv(aw(vec2(x,y),q.x+.17,q.y-.24,q.z+.22,q.w),w));wh=max(wh,pl(y,5.72,6.42,fw.y));wh=max(wh,pl(y,11.22,11.72,fw.y));wh=max(wh,step(16.15,y));if(f>1.5)wh=max(wh,pl(ax,bw*.5-.24,bw*.5+.1,fw.x));if(f<.5)wh=max(wh,pl(ax,0.,.17,fw.x)*pl(y,q.z,q.z+.55,fw.y));
      vec3 wa=mix(al,WH*(.88+.22*vn(p*1.6)),wh);wa=mix(vec3(.27,.255,.235)*(.8+.4*vn(p*2.)),wa,step(gt?.0:1.15,y));
      wa*=1.-.42*(pl(y,5.52,5.72,fw.y)+pl(y,11.02,11.22,fw.y)+pl(y,15.85,16.15,fw.y));if(y>16.15){float t=y-16.15;wa*=mix(1.,.62+.5*step(.5,fract(p.x/.42)),(1.-smoothstep(.2,.7,fw.x/.42))*pl(t,.18,.45,fw.y));if(t>1.05){float ba=mix(pl(fract(p.x/.34),.2,.8,fw.x/.34),.6,smoothstep(.3,1.,fw.x/.34));float rl=pl(t,1.05,1.75,fw.y)*pl(t,1.16,1.56,fw.y);wa=mix(wa,mix(vec3(.05),wa,ba),rl);}}
      float s=h1(vec2(i,f)+sd*3.7),on=step(s,f<.5?.86:.60)*mix(.35,1.,uLit);vec3 lc=f<.5?vec3(1.,.80,.52)*1.05:mix(vec3(1.,.68,.36),vec3(1.,.80,.52),h1(vec2(i,f+9.)+sd))*.80;
      if(y<16.1)wa=win(wa,vec2(x,y),lv,q.x,q.y,q.z,q.w,.32,WH,f<.5?(gt?vec2(4.,3.):vec2(2.,4.)):vec2(2.,3.),on,lc,w,E,s*91.+i,em);al=wa;}
    else if(st<5.5){ // ドームの胴：白い柱と丸い窓
      float n=max(1.,floor(W/2.9+.5)),bw=W/n,i=floor(p.x/bw),x=(fract(p.x/bw)-.5)*bw,ax=abs(x),yy=y-(W<3.5?17.9:24.3),H=W<3.5?3.:4.1;float wh=max(pl(ax,bw*.5-.36,bw*.5+.1,fw.x),cv(aw(vec2(x,yy),.88,.35,H-.35,.8),w));wh=max(wh,step(H-.3,yy));vec3 wa=mix(al,WH,wh);E=FL*fl*(.55+.55*exp(-max(yy,0.)*.45));float s=h1(vec2(i,3.)+sd*3.7);al=win(wa,vec2(x,yy),lv,.68,.5,H-.55,.68,.25,WH,vec2(2.,3.),.75,vec3(1.,.76,.46)*.75,w,E,s*77.,em);}
    else if(st<7.5){ // 倉庫：白い石の帯、鉄の扉、弓形の窓
      float n=max(1.,floor(W/3.85+.5)),bw=W/n,i=floor(p.x/bw),x=(fract(p.x/bw)-.5)*bw,ax=abs(x),f=y<5.15?0.:y<9.85?1.:2.,b=f<.5?0.:f<1.5?5.15:9.85,Y=y-b;bool vr=st>6.5,dr=vr&&(f<.5||mod(i+f,2.)<.5)||!vr&&f<.5&&mod(i,3.)<.5;vec4 q=dr?vec4(1.12,.04,f<.5?3.35:2.95,.42):vec4(.56,f<.5?1.6:1.15,f<.5?3.45:2.95,.2);
      float wh=max(max(pl(y,4.93,5.20,fw.y),pl(y,9.63,9.90,fw.y)),pl(y,14.35,14.62,fw.y));wh=max(wh,pl(Y,q.z-.62,q.z-.46,fw.y)*.85);wh=max(wh,cv(max(ax-q.x-.24,abs(Y-q.y+.13)-.12),w)*(dr?0.:1.));wh=max(wh,cv(max(ax-.16,abs(Y-q.z-.16)-.24),w));wh=max(wh,cv(max(abs(ax-q.x-.1)-.13,abs(Y-q.z+q.w+.08)-.16),w));
      float ar=cv(aw(vec2(x,Y),q.x+.24,q.z-.7,q.z+.26,q.w),w);vec3 wa=al*(1.-.22*ar);wa=mix(wa,WH*(.82+.3*vn(p*2.1)),wh);wa=mix(vec3(.26,.245,.225)*(.75+.45*vn(p*1.7)),wa,smoothstep(.70-fw.y,.70+fw.y,y));if(y>14.62){float t=y-14.62;wa*=mix(1.,.45+.75*step(.5,fract(p.x/.36)),(1.-smoothstep(.2,.7,fw.x/.36))*step(t,.4));}
      float s=h1(vec2(i,f)+sd*3.7+11.);float dz=(1.-pl(y,14.5,30.,fw.y));if(y>14.5){vec2 o=vec2(p.x-W*.5,y-15.6);if(W<24.)wa=win(mix(wa,WH,cv(length(o)-1.05,w)),o,lv,.82,-.82,.82,.82,.3,vec3(.05),vec2(2.,2.),.8,vec3(1.,.72,.4)*.6,w,E,3.,em);al=wa;}
      else{if(!dr&&h1(vec2(i,f+3.)+sd)<.55){float sh=cv(max(abs(ax-q.x-.37)-.29,max(q.y-Y,Y-q.z+.1)),w);wa=mix(wa,vec3(.032,.046,.040)*(1.+.8*step(.9,fract(Y/.55))),sh);} // 開いた鉄の扉
        float on=step(s,f<.5?.88:vr?.72:.46)*mix(.3,1.,uLit);vec3 lc=mix(vec3(1.,.66,.33),vec3(1.,.80,.52),h1(vec2(i,f+5.)+sd))*(f<.5?1.15:.85);bool shut=dr&&f>.5&&s>.72;al=win(wa,vec2(x,Y),lv,q.x,q.y,q.z,q.w,.42,vec3(.035,.045,.04),dr?vec2(4.,3.):vec2(2.,3.),shut?0.:on,lc,w,E,s*83.+i,em);}}
    else if(st<8.5){float k=1.-smoothstep(.25,.9,fw.x/.30),r=fract(p.x/.30);al=vec3(.115,.118,.125)*(.82+.36*vn(p*.8+sd))*mix(1.,.55+.75*smoothstep(0.,.35,r)*smoothstep(1.,.75,r),k)*mix(1.,1.-.35*step(.88,fract(p.y/.3)),k);}
    else if(st<9.5){al=vec3(.060,.072,.068);gl=.25;}
    else if(st<10.5){gl_FragColor=vec4(clamp(air(vec3(1.,.78,.5)*fl*show,vP),0.,12.),1.);return;}
    else if(st<11.5){float r=length(p),a=atan(p.x,p.y);if(r>1.)discard;al=WH;float ti=(1.-smoothstep(.012,.03+w,abs(abs(fract(a/.5236+.5)-.5)*.5236*r)))*step(.72,r)*step(r,.86);float hh=uTime/3600.;vec2 h_=vec2(sin(3.35),cos(3.35)),m_=vec2(sin(5.4),cos(5.4));float ha=(1.-smoothstep(.035,.05+w,abs(p.x*h_.y-p.y*h_.x)))*step(0.,dot(p,h_))*step(dot(p,h_),.5),ma=(1.-smoothstep(.025,.04+w,abs(p.x*m_.y-p.y*m_.x)))*step(0.,dot(p,m_))*step(dot(p,m_),.72);if(r<.9)em=vec3(1.,.93,.76)*.95*show*(1.-max(ti,max(ha,ma))*.93);}
    else if(st<12.5){al=mix(vec3(.13,.20,.175),vec3(.20,.25,.21),vn(p*1.3+sd));gl=.12;}
    else if(st<13.5){float a=mix(pl(fract(p.x/.15),0.,.17,fw.x/.15),.17,smoothstep(.3,1.,fw.x/.15));a=max(a,max(pl(y,1.02,1.12,fw.y),max(pl(y,.08,.14,fw.y),pl(y,.78,.82,fw.y))));a=max(a,pl(fract(p.x/1.92+.02),0.,.035,fw.x/1.92));vec3 c=vec3(.060,.072,.068)*(FL*fl*.8+L*.4+sk+vec3(.03)*uStreet)*1.5;gl_FragColor=vec4(air(c,vP),a);return;}
    else if(st<14.5){float hw=W*.5,x=p.x-hw,s=h1(vec2(sd,floor(vP.x*.3)+floor(vP.z*.3)));al=WH;vec2 o=vec2(x,y-.98);E=FL*fl;al=win(WH*(.9+.2*vn(p*2.)),o,lv,.62,-.62,.62,.62,.2,WH,vec2(2.,2.),.8,vec3(1.,.74,.44)*.62,w,E,s*31.,em);}
    else{al=vec3(.42,.38,.32);E=FL*fl*(.75+.5*vn(vP.xz*.35))*1.1;}
    float yy=max(vP.y-3.,0.),up=max(N.y,0.);vec3 c=al*(E*mix(1.,.75,up)+L*(st>14.5?.15:.30*exp(-yy/7.)+.05+.25*up*exp(-yy/12.))+sk*(.62+.45*N.y+.16*N.x)+vec3(.020,.021,.024)*uStreet)+em;
    if(gl>0.){vec3 r=reflect(vd,N);float F=.04+.96*pow(1.-max(0.,-dot(vd,N)),5.);c+=across(r,N,vP.xz,max(vP.y-3.,0.),40.,vec3(.03,.027,.024)*uStreet,domeL(vec3(-r.x,0.,-r.z))*uAmb,.4*uLit*uStreet)*F*gl*2.;}
    c*=mix(1.,max(1.,uTw.w*.85),farK(distance(vP,cameraPosition)));gl_FragColor=vec4(clamp(air(c,vP),0.,12.),1.);}`;

/* 新宿のコクーンタワー：三つの丸い面を合わせた繭の形。白い斜めの格子が巻きつき、奥に各階の明かりがのぞく */
function cocoon(sky, D) {
  const [cx, cz, y0, H, R] = CO, P = [], U = [], I = [], na = 72, F = [0, .04, .1, .18, .27, .36, .45, .53, .60, .67, .73, .785, .83, .87, .905, .935, .96, .98, .993, 1], K = [[0, .90], [.1, .955], [.25, .99], [.45, 1], [.62, .975], [.75, .91], [.84, .81], [.92, .64], [.97, .43], [1, .12]];
  const prof = f => { let i = 0; while (i < K.length - 2 && f > K[i + 1][0]) i++; const [a, u] = K[i], [b, v] = K[i + 1], t = (f - a) / (b - a); return u + (v - u) * t; };
  for (const f of F) for (let i = 0; i <= na; i++) { const a = i / na * 6.28319, r = R * prof(f) * (1 + .05 * Math.cos(3 * a + .5)); P.push(cx + Math.sin(a) * r, y0 + f * H, cz - Math.cos(a) * r); U.push(i / na, f * H); }
  for (let j = 0; j + 1 < F.length; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + na + 1; I.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.computeBoundingSphere();
  const m = sky.mat({ side: THREE.DoubleSide, uniforms: { ...D.T }, vertexShader: BEND + 'varying vec3 vP,vN;varying vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(bend(position),1.);}', fragmentShader: HASH + SKY + AIRU + ACROSS + `uniform float uStreet,uAmb,uLit;uniform vec4 uCut;varying vec3 vP,vN;varying vec2 vU;
    float ln(float u,float n,float w,float k){float c=${(6.28319 * R).toFixed(2)}/n,f=(.5-abs(fract(u)-.5))*c;w*=mix(.55,1.5,h1(vec2(floor(u+.5),k)));float e=max(fwidth(u)*c,1e-3);return clamp((w-f)/e+.5,0.,1.)*min(1.,2.*w/e);}
    float pulseB(float v,float a,float b,float w){return clamp((v-a)/max(w,.02)+.5,0.,1.)*clamp((b-v)/max(w,.02)+.5,0.,1.);}
    void main(){vec3 N=normalize(vN),V=vP-cameraPosition;float d=length(V);vec3 vd=V/d;if(dot(N,vd)>0.)N=-N;if(uCut.z>0.&&vP.y>uCut.w&&distance(vP.xz,uCut.xy)<uCut.z)discard;
      float x=vU.x,y=vU.y,s=y/${H}.;vec2 fw=vec2(fwidth(x)*150.,fwidth(y));float g=ln(x*13.+y*.030,13.,.42,1.);g=max(g,ln(x*13.-y*.030+.5,13.,.42,2.));g=max(g,ln(x*19.+y*.066,19.,.20,3.)*.9);g=max(g,ln(x*19.-y*.066+.3,19.,.20,4.)*.9);g=max(g,ln(x*7.+sin(y*.021)*.35,7.,.30,5.));
      float fl=y/3.92,iy=floor(fl),fy=fract(fl),nz=floor(8.+h1(vec2(iy,3.))*14.),iz=floor(x*nz),hh=h1(vec2(iz,iy*1.7+9.)),on=step(hh,(.30+.42*h1(vec2(iy,8.)))*mix(.4,1.,uLit))*step(s,.93)*step(5.,y),fa=smoothstep(.35,1.2,fw.y/3.92);
      float w=mix(smoothstep(.10,.20,fy)*(1.-smoothstep(.84,.90,fy))*(.55+.75*smoothstep(.3,.8,fy)),.66,fa)*(.8+.4*vn(vec2(x*420.,iy)));vec3 lc=mix(vec3(1.,.90,.72),vec3(.92,.97,1.),step(.62,h1(vec2(iz,iy+31.))));
      vec3 sk=domeL(N)*uAmb,r=reflect(vd,N);float F=.05+.95*pow(1.-max(0.,-dot(vd,N)),5.);vec3 c=vec3(.012,.016,.024)*uStreet+across(r,N,vP.xz,y,${H}.,vec3(.035,.031,.027)*uStreet,domeL(vec3(-r.x,0.,-r.z))*uAmb,0.)*.8*F*1.2;
      c+=lc*on*w*(.50+.55*hh)*uLit;float nb=mix(on*w,.30,.5);vec3 L=vec3(.78,.79,.80)*(sk*(.85+.3*N.y)+vec3(.050,.050,.054)*uStreet*(1.+.25*N.x)+lc*.085*nb*uLit+vec3(.11,.095,.075)*uStreet*exp(-y/16.));
      c=mix(c,L,g*.96);if(y<9.)c+=vec3(1.,.86,.62)*.35*uStreet*pulseB(y,.6,6.5,fw.y)*(1.-g);c*=mix(1.,max(1.,uTw.x*.7),farK(d));gl_FragColor=vec4(clamp(air(c,vP),0.,12.),1.);}` });
  const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; D.refl.add(o);
}

/* 街 D に、その街の名所を足す */
export function famous(sky, D) {
  const Ms = []; if (D.city === 'yokohama') {
    const a = new Mass(AK.one, AK.u, AK.y), b = new Mass(AK.two, AK.u, AK.y); warehouse(a, 76.9, { south: [[4.1, 59.2], [63.3, 76.9]] }); warehouse(b, 149, { south: [], north: [[14.5, 60], [64, 104], [108, 149]] }, { tower: 15 }); Ms.push(a, b);
  } else { const m = new Mass(ST.o, ST.u, ST.y); station(m, sky.small); Ms.push(m); cocoon(sky, D); }
  const VS = BEND + 'attribute vec4 aS;varying vec3 vP,vN;varying vec2 vU;flat varying vec4 vS;void main(){vP=position;vN=normal;vU=uv;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(bend(position),1.);}', mk = o => sky.mat({ side: THREE.DoubleSide, uniforms: { ...D.T }, vertexShader: VS, fragmentShader: FS, ...o }), m0 = mk({}), m1 = mk({ transparent: true, depthWrite: false }), F = (a, n) => new THREE.Float32BufferAttribute(a, n), pts = [];
  for (const m of Ms) { for (const [X, mt, ro] of [[m.A, m0, 0], [m.R, m1, 1]]) { if (!X[0].length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', F(X[0], 3)); g.setAttribute('normal', F(X[1], 3)); g.setAttribute('uv', F(X[2], 2)); g.setAttribute('aS', F(X[3], 4)); g.computeBoundingSphere(); const o = new THREE.Mesh(g, mt); o.matrixAutoUpdate = false; o.renderOrder = ro; D.refl.add(o); } pts.push(...m.L); }
  if (pts.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', F(pts.flatMap(l => l.slice(0, 3)), 3)); g.setAttribute('aL', F(pts.flatMap(l => l.slice(3)), 4)); const o = new THREE.Points(g, sky.ptMat('put(position,aL.rgb,aL.a*uStreet*1.4,.30,.8);', 'attribute vec4 aL;')); o.frustumCulled = false; o.renderOrder = 5; D.refl.add(o); }
}
