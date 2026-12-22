// 夜の3D地図：建物は箱、道路と水面は地面の画像
import * as THREE from 'three';
import { readBin, texFrom, HASH } from './scene.js';
import { landmarks } from './landmarks.js';
export class CityMap {
  constructor(N) { this.N = N; this.cam = new THREE.PerspectiveCamera(34, 1, 50, 90000); this.data = {}; this.tx = 0; this.tz = 0; this.dist = 6000; this.tilt = .86; }
  async open(city, onP) {
    if (!this.data[city]) {
      const b = await readBin(`data/map-${city}.json`, onP), { head, get } = b, S = new THREE.Scene(), N = this.N, [x0, z0, sz] = head.box;
      const t = await texFrom(get('t'));
      const g = new THREE.PlaneGeometry(sz * 3, sz * 3); g.rotateX(-Math.PI / 2); g.translate(x0 + sz / 2, 0, z0 + sz / 2);
      const gm = N.mat({ uniforms: { t0: { value: t }, b0: { value: new THREE.Vector3(x0, z0, sz) } }, vertexShader: `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
        fragmentShader: HASH + `uniform sampler2D t0;uniform vec3 b0;uniform float uTime;varying vec3 vW;void main(){vec2 u=(vW.xz-b0.xy)/b0.z;vec3 g=texture2D(t0,u).rgb;vec2 q=abs(u-.5);float ed=1.-smoothstep(.40,.497,max(q.x,q.y));
          float W=smoothstep(.35,.6,g.g);vec3 land=vec3(.007,.022,.027)+vec3(.018,.04,.042)*g.b;land+=vec3(1.,.52,.2)*pow(g.r,1.7)*.17+vec3(1.,.66,.36)*smoothstep(.7,1.,g.r)*.10;
          vec3 w=vec3(.002,.022,.036)+vec3(.0,.014,.02)*(vn(vW.xz*.004+uTime*.05)+.6*vn(vW.xz*.013-uTime*.04));vec3 c=mix(land,w,W);gl_FragColor=vec4(mix(vec3(.007,.026,.032),c,ed),1.);}` });
      const m = new THREE.Mesh(g, gm); m.frustumCulled = false; S.add(m);
      const p = get('p'), d = get('d'), u = get('u'), n = u.length, bx = new THREE.InstancedBufferGeometry(), src = new THREE.BoxGeometry(1, 1, 1); src.translate(0, .5, 0); bx.index = src.index; bx.attributes.position = src.attributes.position; bx.attributes.normal = src.attributes.normal;
      bx.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 2)); bx.setAttribute('iD', new THREE.InstancedBufferAttribute(d, 4)); bx.setAttribute('iU', new THREE.InstancedBufferAttribute(u, 1)); bx.instanceCount = n;
      const bm = N.mat({ uniforms: { uQ: { value: head.q } }, vertexShader: HASH + `attribute vec2 iP;attribute vec4 iD;attribute float iU;uniform float uQ;varying vec3 vL,vN;varying float vH,vS,vU2;void main(){float a=(iD.w-128.)/127.*3.14159,c=cos(a),s=sin(a);float H=iD.z*1.4;vec3 l=position*vec3(iD.x,H,iD.y);vL=l;vH=H;vN=normal;vS=h1(iP*.37);vU2=iU;vec3 w=vec3(l.x*c-l.z*s,l.y,l.x*s+l.z*c)+vec3(iP.x*uQ,0.,iP.y*uQ);vN=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
        fragmentShader: HASH + `varying vec3 vL,vN;varying float vH,vS,vU2;void main(){float t=clamp(vL.y/max(vH,1.),0.,1.),tall=smoothstep(30.,170.,vH);vec3 c;if(vN.y>.5)c=mix(vec3(.016,.046,.052),vec3(.05,.115,.13),tall);else{vec3 b=mix(vec3(.009,.027,.031),vec3(.016,.048,.056),t)*(1.+.35*vN.x+.15*vN.z);
          vec2 p=vec2(vN.x*vN.x>.25?vL.z:vL.x,vL.y),g=p/vec2(9.,8.);if(abs(vN.x)>abs(vN.z))g.x=vL.z/9.;vec2 fw=fwidth(g);float on=step(.60,h1(floor(g)+vS*50.));vec2 f=abs(fract(g)-.5);float e=on*(1.-smoothstep(.3,.36,f.x))*(1.-smoothstep(.22,.28,f.y));e=mix(e,.13,smoothstep(.4,1.1,max(fw.x,fw.y)));vec3 k=mix(vec3(1.,.66,.36),vec3(.8,.93,1.),step(.55,vS)*step(1.5,vU2));c=b+k*e*(.55+.75*tall)+vec3(1.,.6,.3)*exp(-vL.y/9.)*.10;}
          if(!(c.r+c.g+c.b<30.))c=vec3(0.);gl_FragColor=vec4(clamp(c,0.,4.),1.);}` });
      const bo = new THREE.Mesh(bx, bm); bo.frustumCulled = false; S.add(bo);
      const lm = landmarks(N, city, [0, 0, 0], true); S.add(lm.group); S.background = new THREE.Color(0x01070a); this.data[city] = { S, lm, view: head.view };
    }
    this.city = city; const D = this.data[city]; this.scene = D.S; return D;
  }
  home(w, h, pad) { // 全スポットが入る位置
    const P = this.pts; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of P) { a = Math.min(a, p.x); b = Math.max(b, p.x); c = Math.min(c, p.z); d = Math.max(d, p.z); }
    this.tx = (a + b) / 2; this.tz = (c + d) / 2; const f = this.cam.fov * Math.PI / 360, iw = w - pad.l - pad.r, ih = h - pad.t - pad.b, k = 2 * Math.tan(f) / h; this.dist = Math.max((b - a) / (iw * k), (d - c) * Math.cos(this.tilt) / (ih * k)) * 1.18 + 300; this.pad = pad; this.max = this.dist * 1.7; this.min = 420;
  }
  place(w, h) {
    const c = this.cam, o = this.pad || { l: 0, r: 0, t: 0, b: 0 }; this.w = w; this.h = h; c.aspect = w / h; c.near = this.dist * .05; c.far = this.dist * 14; c.setViewOffset(w, h, (o.r - o.l) / 2, (o.b - o.t) / 2, w, h);
    c.position.set(this.tx, Math.cos(this.tilt) * this.dist, this.tz + Math.sin(this.tilt) * this.dist); c.lookAt(this.tx, 0, this.tz); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  frame(N) { const u = N.u; this.place(N.w, N.h); u.uPx.value = N.h * N.dpr / (2 * Math.tan(this.cam.fov * Math.PI / 360)); this._fog = u.uFogD.value; u.uFogD.value = 1e6; this.data[this.city].lm.update(u.uTime.value); }
  screen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return [(v.x * .5 + .5) * this.w, (-v.y * .5 + .5) * this.h, v.z]; }
  ground(sx, sy) { const v = new THREE.Vector3(sx / this.w * 2 - 1, -sy / this.h * 2 + 1, .5).unproject(this.cam), o = this.cam.position, d = v.sub(o); const t = -o.y / d.y; return t > 0 ? [o.x + d.x * t, o.z + d.z * t] : null; }
  zoomAt(k, sx, sy) { const a = this.ground(sx, sy); this.dist = Math.min(this.max, Math.max(this.min, this.dist * k)); this.place(this.w, this.h); const b = this.ground(sx, sy); if (a && b) { this.tx += a[0] - b[0]; this.tz += a[1] - b[1]; } this.clamp(); }
  drag(x0, y0, x1, y1) { const a = this.ground(x0, y0), b = this.ground(x1, y1); if (a && b) { this.tx += a[0] - b[0]; this.tz += a[1] - b[1]; } this.clamp(); }
  clamp() { const v = this.data[this.city].view; this.tx = Math.min(v[1], Math.max(v[0], this.tx)); this.tz = Math.min(v[3], Math.max(v[2], this.tz)); }
}
