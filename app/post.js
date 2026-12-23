// 仕上げ：レンズのにじみ、目の慣れ（自動露出）、フィルムのような階調
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}';
const raw = (fragmentShader, uniforms, o) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });

/* 縮める：13点で均す。最初の段だけ、小さな強い光がちらつかないよう重みを落とす */
const DOWN = `varying vec2 vU;uniform sampler2D tS;uniform vec2 uP;uniform float uK;
  vec3 s(vec2 o){return min(max(texture2D(tS,vU+o*uP).rgb,0.),vec3(48.));}float w(vec3 c){return mix(1.,1./(1.+max(c.r,max(c.g,c.b))),uK);}
  void main(){vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2)),j=s(vec2(-1,1)),k=s(vec2(1,1)),l=s(vec2(-1,-1)),m=s(vec2(1,-1));
    vec3 A=(j+k+l+m)*.25,B=(a+b+d+e)*.25,C=(b+c+e+f)*.25,D=(d+e+g+h)*.25,E=(e+f+h+i)*.25;vec4 q=vec4(w(B),w(C),w(D),w(E))*.125;float p=w(A)*.5;
    gl_FragColor=vec4((A*p+B*q.x+C*q.y+D*q.z+E*q.w)/(p+q.x+q.y+q.z+q.w),1.);}`;
/* 広げる：ひとつ上の段へ足し込む */
const UP = `varying vec2 vU;uniform sampler2D tS;uniform vec2 uP;uniform float uW;vec3 s(vec2 o){return texture2D(tS,vU+o*uP).rgb;}
  void main(){vec3 c=s(vec2(0))*4.+(s(vec2(1,0))+s(vec2(-1,0))+s(vec2(0,1))+s(vec2(0,-1)))*2.+s(vec2(1,1))+s(vec2(-1,1))+s(vec2(1,-1))+s(vec2(-1,-1));gl_FragColor=vec4(c/16.*uW,1.);}`;
/* 水面の光の柱：縦にだけ長くぼかす。強い光ほど遠くまでのびる */
const STREAK = `varying vec2 vU;uniform sampler2D tS;uniform vec2 uP;void main(){vec3 s=vec3(0);float w=0.;for(int i=-9;i<=9;i++){float k=float(i)/9.,a=exp(-k*k*3.);s+=min(texture2D(tS,clamp(vU+uP*k,.002,.998)).rgb,vec3(24.))*a;w+=a;}gl_FragColor=vec4(s/w,1.);}`;
/* 明るさを測る：画面の中ほどを重く見て、前のコマとなじませる */
const METER = `varying vec2 vU;uniform sampler2D tS,tO;uniform float uK,uKey,uLo,uHi;
  void main(){float s=0.,w=0.;for(int y=0;y<8;y++)for(int x=0;x<12;x++){vec2 u=(vec2(x,y)+.5)/vec2(12.,8.);vec2 q=u-vec2(.5,.46);float k=exp(-dot(q,q)*3.2);float l=dot(texture2D(tS,u).rgb,vec3(.2126,.7152,.0722));s+=k*log2(clamp(l,.0015,3.));w+=k;}
    float a=exp2(s/w),e=clamp(pow(uKey/a,.62),uLo,uHi),o=texture2D(tO,vec2(.5)).r;gl_FragColor=vec4(mix(o,e,uK),a,0.,1.);}`;
/* 現像：AgXの階調に、夜景向けの締まりと色の濃さを足す */
const FINAL = `varying vec2 vU;uniform sampler2D tS,tB,tE;uniform vec2 uR;uniform float uExp,uBl,uW,uT,uAuto;
  vec3 agx(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);
    vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;
    c=max(c,0.);float l=dot(c,vec3(.2126,.7152,.0722));c=pow(c,vec3(1.11));l=pow(l,1.11);c=max(l+(c-l)*1.3,0.);c.g*=1.-.075*clamp((c.r-c.b)/max(c.r,1e-3),0.,1.); /* 明るい橙が黄緑へ転ぶのを戻す */
    return mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;}
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){vec3 c=texture2D(tS,vU).rgb;c=(c.r>=0.&&c.r<1e4)?min(max(c,0.),64.):vec3(0.);c=mix(c,texture2D(tB,vU).rgb*uW,uBl);c*=uExp*mix(1.,texture2D(tE,vec2(.5)).r,uAuto);
    vec2 q=(vU-.5)*vec2(uR.x/uR.y,1.)/max(1.,uR.x/uR.y*.75);c/=pow(1.+dot(q,q)*.24,2.);
    c=.1*pow(c*10.,vec3(1.14));c=agx(c); /* 暗部を締め、灯りを伸ばす */ float g=dot(c,vec3(.3,.6,.1));vec2 p=floor(gl_FragCoord.xy);float n=h(p+fract(uT*.37)*619.)+h(p+71.3+fract(uT*.61)*811.)-1.;c+=n*(.0042+.018*sqrt(max(g,0.))*(1.-g));gl_FragColor=vec4(c,1.);}`;

export class Post {
  constructor(r, small) {
    this.r = r; this.small = small; const L = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }, rt = o => new THREE.WebGLRenderTarget(4, 4, { ...L, depthBuffer: false, ...o });
    this.main = rt({ depthBuffer: true, samples: small ? 2 : 4 }); this.mip = Array.from({ length: small ? 6 : 7 }, () => rt()); this.ev = [rt(), rt()]; for (const e of this.ev) { e.setSize(1, 1); e.texture.minFilter = e.texture.magFilter = THREE.NearestFilter; }
    this.down = raw(DOWN, { tS: { value: null }, uP: { value: new THREE.Vector2() }, uK: { value: 0 } });
    this.upm = raw(UP, { tS: { value: null }, uP: { value: new THREE.Vector2() }, uW: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.stm = raw(STREAK, { tS: { value: null }, uP: { value: new THREE.Vector2() } }); this.sb = rt();
    this.meter = raw(METER, { tS: { value: null }, tO: { value: null }, uK: { value: 1 }, uKey: { value: .060 }, uLo: { value: .75 }, uHi: { value: 3.0 } });
    this.fin = raw(FINAL, { tS: { value: this.main.texture }, tB: { value: this.mip[0].texture }, tE: { value: null }, uR: { value: new THREE.Vector2(1, 1) }, uExp: { value: 1 }, uBl: { value: .15 }, uW: { value: 1 }, uT: { value: 0 }, uAuto: { value: 1 } });
    this.q = new FullScreenQuad(); this.cut = true; this.t = 0;
  }
  size(w, h) { this.main.setSize(w, h); this.mip.forEach((m, i) => m.setSize(Math.max(2, Math.round(w / 2 ** (i + 1))), Math.max(2, Math.round(h / 2 ** (i + 1))))); this.fin.uniforms.uR.value.set(w, h); this.cut = true; }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.q.render(this.r); }
  streak(a, b) { const u = this.stm.uniforms, r = this.r, ac = r.autoClear; if (this.sb.width !== b.width || this.sb.height !== b.height) this.sb.setSize(b.width, b.height); r.autoClear = false; u.tS.value = a.texture; u.uP.value.set(.0025, .035); this.pass(this.stm, this.sb); u.tS.value = this.sb.texture; u.uP.value.set(0, .13); this.pass(this.stm, b); r.setRenderTarget(null); r.autoClear = ac; }
  // cut を立てると、明るさの慣れを待たずに合わせる
  render(scene, cam, { exp = 1, auto = 1, time = 0 }) {
    const r = this.r, M = this.mip, n = M.length, d = this.down.uniforms, u = this.upm.uniforms, S = .82; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam); const ac = r.autoClear; r.autoClear = false;
    for (let i = 0; i < n; i++) { const s = i ? M[i - 1] : this.main; d.tS.value = s.texture; d.uP.value.set(1 / s.width, 1 / s.height); d.uK.value = i ? 0 : 1; this.pass(this.down, M[i]); }
    { const e = this.meter.uniforms, now = performance.now(); e.tS.value = M[Math.min(n - 1, 4)].texture; e.tO.value = this.ev[1].texture; e.uK.value = this.cut ? 1 : 1 - Math.exp(-Math.min(1, (now - this.t) / 1000) * 2.4); this.t = now; this.cut = false; this.pass(this.meter, this.ev[0]); this.ev.reverse(); }
    let w = 0; for (let i = 0; i < n; i++) w += S ** i; for (let i = n - 2; i >= 0; i--) { u.tS.value = M[i + 1].texture; u.uP.value.set(1 / M[i + 1].width, 1 / M[i + 1].height); u.uW.value = S; this.pass(this.upm, M[i]); }
    const f = this.fin.uniforms; f.tE.value = this.ev[1].texture; f.uExp.value = exp; f.uAuto.value = auto; f.uT.value = time % 60; f.uW.value = 1 / w; this.pass(this.fin, null); r.autoClear = ac;
  }
}
