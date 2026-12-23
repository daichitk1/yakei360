// 描画の土台：時間帯ごとの色、データの読み込み、1コマの流れ
import * as THREE from 'three';
import { Post } from './post.js';

/* 時間帯ごとの空と明かり。0=日没 1=青い時間 2=夜 3=深夜 */
export const TIMES = [
  { top: 0x1d3a5c, mid: 0x6f7f9c, hor: 0xf0a47c, glow: 0xff8a5a, amb: .52, lit: .55, street: .55, star: 0, exp: 1.0, tw: [1.5, .95, 2, 1.25] },
  { top: 0x071a3c, mid: 0x174272, hor: 0x47708f, glow: 0xb8684e, amb: .2, lit: .85, street: .9, star: .25, exp: 1.06, tw: [2.6, .66, 4, 1.9] },
  { top: 0x040a18, mid: 0x0a1729, hor: 0x1c2c40, glow: 0x2c2624, amb: .09, lit: 1, street: 1, star: .6, exp: 1.12, tw: [3.2, .5, 5, 2.2] },
  { top: 0x030712, mid: 0x07111f, hor: 0x15212e, glow: 0x231f1d, amb: .07, lit: .34, street: .8, star: 1, exp: 1.16, tw: [3.2, .5, 5, 2.2] }
];

export async function readBin(url, onProgress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('data ' + r.status);
  const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = [];
  let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onProgress?.(n, total); }
  let buf;
  if (parts[0]?.[0] === 34) { // base64 の JSON
    const t = (await new Blob(parts).text()).slice(1, -1); parts.length = 0;
    if (Uint8Array.fromBase64) buf = Uint8Array.fromBase64(t).buffer; else { const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); buf = u.buffer; }
  } else buf = await new Blob(parts).arrayBuffer();
  const h = new Uint8Array(buf, 0, 2);
  if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const len = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))), base = 4 + len;
  const T = { i2: Int16Array, u1: Uint8Array, u2: Uint16Array, u4: Uint32Array };
  const get = k => { const m = head.m[k]; if (!m) return null; return m.length === 3 ? new T[m[2]](buf, base + m[0], m[1]) : new Uint8Array(buf, base + m[0], m[1]); };
  return { head, get };
}
export const texFrom = async bytes => {
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(bmp); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; t.onUpdate = () => { t.onUpdate = null; setTimeout(() => bmp.close?.(), 0); }; return t; // GPUへ渡したら元の画像は手放す
};

export class Night {
  constructor(canvas, small) {
    this.canvas = canvas; this.small = small;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.autoClear = true; this.exp = 1;
    this.u = {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uAmb: { value: .1 }, uLit: { value: 1 }, uStreet: { value: 1 }, uStar: { value: 0 }, uTime: { value: 0 }, uSunAz: { value: 4.2 }, uPx: { value: 1000 }, uDpr: { value: 1 }, uRef1: { value: 1 }, uTw: { value: new THREE.Vector4(1, 1, 1, 1) }, uHaze: { value: 2.6e-5 }, uAlt0: { value: 0 }, uCut: { value: new THREE.Vector4(0, 0, 0, 0) }, uHQ: { value: small ? 0 : 1 }, tFA: { value: null }, tFB: { value: null }, tFM: { value: null }, tFR: { value: null }, uFz: { value: 0 }, uFn: { value: small ? 128 : 256 }
    };
    this.t = 1; this.refl = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.reflB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.post = new Post(r, small);
    this.setTime(1);
    { const px = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1); px.needsUpdate = true; for (const k of ['tFA', 'tFB', 'tFM', 'tFR']) this.u[k].value = px; }
  }
  async facades(done) { // 壁の部品の画像
    const { get } = await readBin(`data/facade${this.small ? '-s' : ''}.json`), [a, b, m, r] = await Promise.all(['a', 'b', 'm', 'r'].map(k => texFrom(get(k)))); for (const t of [a, b, m, r]) t.anisotropy = this.small ? 4 : 12; this.u.tFA.value = a; this.u.tFB.value = b; this.u.tFM.value = m; this.u.tFR.value = r; this.u.uFz.value = 1; done?.();
  }
  setTime(t) {
    this.t = t; this.hm = this.clock?.[Math.round(t)]; if (this.when) { const i = Math.min(2, Math.floor(t)); this.ms = this.when[i] + (this.when[i + 1] - this.when[i]) * (t - i); } const i = Math.min(2, Math.floor(t)), f = t - i, a = TIMES[i], b = TIMES[i + 1], u = this.u, C = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), f), L = k => a[k] + (b[k] - a[k]) * f;
    u.uTop.value.copy(C(a.top, b.top)); u.uMid.value.copy(C(a.mid, b.mid)); u.uHor.value.copy(C(a.hor, b.hor)); u.uGlow.value.copy(C(a.glow, b.glow));
    u.uAmb.value = L('amb'); u.uLit.value = L('lit'); u.uStreet.value = L('street'); u.uStar.value = L('star'); u.uTw.value.set(...a.tw.map((v, k) => v + (b.tw[k] - v) * f)); this.exp = L('exp');
  }
  mat(o) { const m = new THREE.ShaderMaterial(o); Object.assign(m.uniforms, this.u); return m; }
  size(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.post.size(Math.round(w * dpr), Math.round(h * dpr));
    const k = this.small ? .5 : .6; this.refl.setSize(Math.round(w * dpr * k), Math.round(h * dpr * k)); this.reflB.setSize(Math.round(w * dpr * k * .5), Math.round(h * dpr * k * .5));
  }
  render(time, map) { this.u.uTime.value = time; this.u.uDpr.value = this.dpr; map.frame(this); this.post.render(map.scene, map.cam, { exp: this.exp, auto: map.spot || map.fly ? 1 : .3, time }); }
}
