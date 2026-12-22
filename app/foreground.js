// 手前の景色：柵、街灯、大さん橋のウッドデッキ
import * as THREE from 'three';
export function foreground(N, fg, rl) {
  if (!fg?.k || !rl) return null;
  const G = new THREE.Group(), P = [], C = [], lamps = [];
  const quad = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) { P.push(...v); C.push(...k); } };
  const bar = (a, b, w, h, k) => { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, p = (v, s, y) => [v[0] + nx * s, v[1] + y, v[2] + nz * s], kt = k.map(v => v * 2.1); quad(p(a, -1, h), p(b, -1, h), p(b, 1, h), p(a, 1, h), kt); quad(p(a, -1, 0), p(b, -1, 0), p(b, -1, h), p(a, -1, h), k); quad(p(a, 1, 0), p(b, 1, 0), p(b, 1, h), p(a, 1, h), k); };
  const post = (x, y, z, w, h, k) => { const c = [[-w, -w], [w, -w], [w, w], [-w, w]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; quad([x + a[0], y, z + a[1]], [x + b[0], y, z + b[1]], [x + b[0], y + h, z + b[1]], [x + a[0], y + h, z + a[1]], k); } };
  let o = 0; const K = [.045, .05, .055];
  for (const n of fg.n) {
    const L = []; for (let i = 0; i < n; i++, o++) L.push([rl[o * 3] * .01, Math.min(rl[o * 3 + 1] * .01, -1.6), rl[o * 3 + 2] * .01]); // 手すりが目の高さに来ないように
    for (let i = 0; i + 1 < n; i++) {
      const a = L[i], b = L[i + 1], up = (v, y) => [v[0], v[1] + y, v[2]]; bar(up(a, 1.04), up(b, 1.04), .09, .05, K); for (const y of [.2, .48, .76]) bar(up(a, y), up(b, y), .025, .025, K); post(a[0], a[1] - .1, a[2], .035, 1.15, K);
      const d = Math.hypot(a[0], a[2]); if (i % 9 === 4 && d > 13 && lamps.length < 10) { const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1; let nx = -dz / l, nz = dx / l; if (nx * a[0] + nz * a[2] > 0) { nx = -nx; nz = -nz; } const x = a[0] + nx * 2.2, z = a[2] + nz * 2.2; post(x, a[1], z, .06, 4.1, K); lamps.push([x, a[1] + 4.2, z]); }
    }
  }
  if (fg.k === 'deck' || fg.k === 'line') { // 橋や屋上の床
    const a = fg.az * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a), w = fg.w, ln = fg.k === 'deck' ? 95 : 62, y = -1.7, p = (s, t) => [dx * s - dz * t, y, dz * s + dx * t], g = new THREE.BufferGeometry(), q = [p(-ln, -w), p(ln, -w), p(ln, w), p(-ln, w)];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([-ln, -w, ln, -w, ln, w, -ln, -w, ln, w, -ln, w], 2));
    const m = N.mat({ side: THREE.DoubleSide, uniforms: { uWood: { value: fg.k === 'deck' ? 1 : .55 }, uLp: { value: null } }, vertexShader: `varying vec2 vU;varying vec3 vW;void main(){vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 vU;varying vec3 vW;uniform vec3 uHor,uMid;uniform float uAmb,uStreet,uWood;uniform vec3 uLp[10];float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
        void main(){vec2 q=vec2(vU.y/.16,vU.x/2.4);float r=floor(q.x);q.y+=h1(vec2(r,3.));vec2 f=fract(q),w=fwidth(q);float gap=1.-.6*(1.-smoothstep(.0,.06+w.x,min(f.x,1.-f.x)))*(1.-smoothstep(.3,.9,w.x));float t=mix(.8,1.2,mix(h1(vec2(r,floor(q.y))),.5,smoothstep(.4,1.2,w.x)));
        vec3 a=mix(vec3(.3,.3,.31),vec3(.42,.29,.18),uWood)*t*gap;float l=0.;for(int i=0;i<10;i++){vec3 v=vW-uLp[i];l+=1./(1.+dot(v,v)*.06);}
        gl_FragColor=vec4(a*(mix(uHor,uMid,.5)*uAmb*1.2+vec3(1.,.72,.42)*(l*.5*uStreet+.028)),1.);}` });
    m.uniforms.uLp.value = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(...(lamps[i] || [0, 0, 1e6]))); const f = new THREE.Mesh(g, m); f.frustumCulled = false; G.add(f);
  }
  lamps.forEach((l, i) => N.gm.uniforms.uLp.value[i].set(...l));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const e = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); e.frustumCulled = false; G.add(e);
  if (lamps.length) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3)); const p = new THREE.Points(b, N.mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {}, vertexShader: `uniform float uPx,uDpr,uStreet;varying float vB;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(uPx*.95/max(.5,-v.z),4.*uDpr,64.*uDpr);vB=uStreet;}`, fragmentShader: `varying float vB;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(vec3(1.,.8,.52)*(exp(-r*r*22.)*2.4+exp(-r*r*4.)*.2)*vB,1.);}` })); p.frustumCulled = false; p.renderOrder = 8; G.add(p); }
  return G;
}
