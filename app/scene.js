// 夜景の3D：PLATEAUの建物＋自作のランドマーク＋水面の映り込み
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { landmarks } from './landmarks.js';
import { foreground } from './foreground.js';
import { HASH, SKY, AIRU, FACADE } from './air.js';

/* 時間帯ごとの空と明かり。0=日没 1=青い時間 2=夜 3=深夜 */
export const TIMES = [
  { top: 0x1d3a5c, mid: 0x6f7f9c, hor: 0xf0a47c, glow: 0xff8a5a, amb: .52, lit: .55, street: .55, star: 0, exp: 1.0 },
  { top: 0x071a3c, mid: 0x174272, hor: 0x47708f, glow: 0xb8684e, amb: .2, lit: .85, street: .9, star: .25, exp: 1.06 },
  { top: 0x040a18, mid: 0x0a1729, hor: 0x1c2c40, glow: 0x2c2624, amb: .09, lit: 1, street: 1, star: .6, exp: 1.12 },
  { top: 0x030712, mid: 0x07111f, hor: 0x15212e, glow: 0x231f1d, amb: .07, lit: .34, street: .8, star: 1, exp: 1.16 }
];

export async function readBin(url, onProgress, signal) {
  const r = await fetch(url, { signal });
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
  return { head, get, bytes: buf.byteLength };
}
export const texFrom = async bytes => {
  const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const texture = new THREE.Texture(bmp);
  texture.flipY = false;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  // 初めて GPU に渡す前に都市を切り替えた場合も閉じる。
  function release() {
    texture.onUpdate = null;
    texture.removeEventListener('dispose', release);
    setTimeout(() => bmp.close(), 0);
  }
  texture.onUpdate = release;
  texture.addEventListener('dispose', release);
  return texture;
};

// 一部の画像でデコードに失敗した場合も、成功した分を残さない。
export async function decodeTextures(images) {
  const results = await Promise.allSettled(images.map(bytes => bytes && texFrom(bytes)));
  const failure = results.find(result => result.status === 'rejected');
  if (failure) {
    for (const { value } of results) value?.dispose();
    throw failure.reason;
  }
  return results.map(result => result.value);
}

const FOG = AIRU + `vec3 fogc(vec3 d){return airC(d);}`;

/**
 * 地点または都市内ではメッシュ間で材質・画像を共有する。
 * 壁・木・反射などを含む全 uniform をたどらず、専用の画像だけ受け取る。
 * @param {THREE.Object3D} root
 * @param {THREE.Texture[]} textures
 */
export function disposeSceneResources(root, textures) {
  /** @type {Set<THREE.Texture | THREE.BufferGeometry | THREE.Material>} */
  const owned = new Set(textures);
  root.traverse(({ geometry, material }) => {
    if (geometry) owned.add(geometry);
    if (material) owned.add(material);
  });
  for (const resource of owned) resource.dispose();
}

export class Night {
  constructor(canvas, small) {
    this.canvas = canvas; this.small = small;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.autoClear = true;
    this.cam = new THREE.PerspectiveCamera(60, 1, .5, 40000); this.cam.rotation.order = 'YXZ';
    this.mir = new THREE.PerspectiveCamera(60, 1, .5, 40000); this.mir.matrixAutoUpdate = false;
    this.scene = new THREE.Scene();
    this.u = {
      uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uAmb: { value: .1 }, uLit: { value: 1 }, uStreet: { value: 1 }, uStar: { value: 0 }, uTime: { value: 0 }, uSunAz: { value: 4.2 }, uFogD: { value: 9000 }, uPx: { value: 1000 }, uDpr: { value: 1 }, uRef1: { value: 1 }, uHaze: { value: 2.6e-5 }, uAlt0: { value: 0 }, uHQ: { value: small ? 0 : 1 }, tFA: { value: null }, tFB: { value: null }, tFM: { value: null }, tFR: { value: null }, uFz: { value: 0 }, uFn: { value: small ? 128 : 256 }
    };
    this.t = 1; this.yaw = 0; this.pitch = 0; this.fov = 60;
    this.refl = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 }));
    this.composer.addPass(this.pass = new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .7, .78); this.composer.addPass(this.bloom); const out = new OutputPass(), fs = out.material.fragmentShader, end = fs.lastIndexOf('}'); this.composer.addPass(out);
    // 仕上げ：周辺をわずかに落とし、暗い空の縞を細かな粒で消す
    out.material.fragmentShader = fs.slice(0, end) + 'vec2 vq=vUv-.5;gl_FragColor.rgb*=1.-.30*dot(vq,vq)*1.2;float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)+fract(sin(dot(gl_FragCoord.xy,vec2(39.346,11.135)))*24634.6345)-1.;float gl=dot(gl_FragColor.rgb,vec3(.33));gl_FragColor.rgb+=gr*(.0035+.020*sqrt(gl)*(1.-gl));}';
    this.setTime(1); this.addSky();
    { const px = new THREE.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1); px.needsUpdate = true; for (const k of ['tFA', 'tFB', 'tFM', 'tFR']) this.u[k].value = px; }
  }
  async facades(done) { // 壁の部品の画像
    const { get } = await readBin(`data/facade${this.small ? '-s' : ''}.json`), [a, b, m, r] = await decodeTextures(['a', 'b', 'm', 'r'].map(get)); for (const t of [a, b, m, r]) t.anisotropy = this.small ? 4 : 12; this.u.tFA.value = a; this.u.tFB.value = b; this.u.tFM.value = m; this.u.tFR.value = r; this.u.uFz.value = 1; done?.();
  }
  setTime(t) {
    this.t = t; const i = Math.min(2, Math.floor(t)), f = t - i, a = TIMES[i], b = TIMES[i + 1], u = this.u, C = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), f), L = k => a[k] + (b[k] - a[k]) * f;
    u.uTop.value.copy(C(a.top, b.top)); u.uMid.value.copy(C(a.mid, b.mid)); u.uHor.value.copy(C(a.hor, b.hor)); u.uGlow.value.copy(C(a.glow, b.glow));
    u.uAmb.value = L('amb'); u.uLit.value = L('lit'); u.uStreet.value = L('street'); u.uStar.value = L('star'); this.r.toneMappingExposure = L('exp');
  }
  mat(o) { const m = new THREE.ShaderMaterial(o); Object.assign(m.uniforms, this.u); return m; }
  addSky() {
    const m = this.mat({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: {},
      vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader: HASH + SKY + `varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=sky(d);
        if(d.y>.02&&uStar>.01){vec2 g=vec2(atan(d.x,d.z)*95.,asin(d.y)*95.);vec2 i=floor(g),f=fract(g)-.5;float h=h1(i);vec2 o=vec2(h1(i+7.),h1(i+13.))*.7-.35;float s=smoothstep(.09,.0,length((f-o)*vec2(cos(asin(d.y)),1.)))*step(.93,h);c+=vec3(.8,.9,1.)*s*uStar*(.35+.65*h1(i+3.))*smoothstep(.02,.35,d.y)*(.75+.25*sin(uTime*2.+h*90.));}
        gl_FragColor=vec4(c,1.);}`
    });
    const s = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; this.scene.add(s); this.sky = s;
  }
  bldMat() {
    return this.mat({
      side: THREE.DoubleSide, uniforms: { uQ: { value: 1 }, uTk: { value: this.city === 'tokyo' ? 1 : 0 } },
      vertexShader: `attribute vec4 aP;attribute vec4 aA;uniform float uQ;varying vec3 vW;varying float vB;flat varying vec3 vA;
        void main(){vW=aP.xyz*uQ;vB=aP.w*uQ;vA=aA.xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader: HASH + SKY + FOG + FACADE + `
        uniform float uAmb,uTk;varying vec3 vW;varying float vB;flat varying vec3 vA;
        // 窓：近くは1つずつ、遠くはかたまりの明るさへなめらかに移す
        float gGl;
        vec4 win(vec2 p,vec2 cell,vec2 frac_,float seed,float prob,float clump){
          vec2 g=p/cell,i=floor(g),f=fract(g);vec2 fw=max(fwidth(g),1e-4);
          float r=h1(i+seed*17.3),k=h1(floor(i/vec2(5.,1.))+seed*31.7),on=step(1.-prob,mix(r,k,clump));
          vec2 a=(1.-frac_)*.5;vec2 e=smoothstep(a-fw*.6,a+fw*.6,f)*(1.-smoothstep(1.-a-fw*.6,1.-a+fw*.6,f));
          float br=.4+.95*h1(i+seed*5.1+3.);float mf=max(fw.x,fw.y),nr=1.-smoothstep(.025,.085,mf);
          float hs=h1(i+seed*2.3+11.);vec2 q=(f-a)/max(frac_,.01);float cu=mix(1.,.42,step(.45,hs)*(hs<.72?smoothstep(.52,.48,q.x):smoothstep(.48,.52,q.x)));cu*=mix(1.,.62,step(.86,hs)*step(.35,q.y));
          br*=mix(1.,cu*(.72+.5*q.y)*(1.-.85*(1.-smoothstep(.012,.03,abs(q.x-.5)))*step(.5,frac_.x*cell.x/1.6)),nr);float sharp=on*e.x*e.y*br;gGl=e.x*e.y*(1.-on)*(1.-smoothstep(.3,.9,max(fw.x,fw.y)));
          // 斜めの壁：横は平均、階の線は残す
          float row=(.45+1.1*vn(vec2(g.x*.11,i.y*1.7)+seed))*prob*frac_.x*.62;float mid_=row*e.y;
          float flat_=prob*frac_.x*frac_.y*.62*(.55+.9*vn(g*vec2(.13,.17)+seed*3.));
          float sx=smoothstep(.4,1.,fw.x),sy=smoothstep(.45,1.1,fw.y);
          // 遠くの壁：画素より少し大きいますに分け、光る点を散らす（平均の明るさは保つ）
          vec2 lv=exp2(max(ceil(log2(fw*1.7)),vec2(0.)));vec2 gi=floor(g/lv);float sp=h1(gi*1.37+seed*7.7);float tw=smoothstep(.80,.97,sp);
          float gl=flat_*(.42+5.4*tw*tw);
          return vec4(mix(mix(sharp,mid_,sx),gl,max(sy,sx*sy)),r,h1(i+seed+91.),k);}
        void main(){
          float d=length(vW);vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,vW)>0.)N=-N;
          float seed=vA.x/255.*61.+1.,st=vA.y,H=max(vA.z*2.,3.),v=vW.y-vB;float s0=h1(vec2(seed,4.)),s1=h1(vec2(seed,9.));
          vec3 skyA=mix(uHor,uMid,.6);vec3 alb=mix(vec3(.34,.35,.38),vec3(.5,.46,.42),s0);vec3 c=alb*skyA*uAmb*(.55+.45*N.y+.25*dot(N,normalize(vec3(sin(uSunAz),.3,-cos(uSunAz)))));
          float rf=smoothstep(.45,.75,N.y);
          if(rf<.99){
            vec3 T=normalize(vec3(N.z,0.,-N.x)+1e-5);vec2 p=vec2(dot(vW,T)+4000.,v+.25);vec3 warm=vec3(1.,.66,.34),mid=vec3(1.,.85,.62),cool=vec3(.80,.93,1.);vec3 e=vec3(0);
            float late=1.-smoothstep(.36,.9,uLit);
            float ty=st<.5?(H>16.||s1>.55?0.:3.):st<1.5?1.:st<2.5?2.:st<3.5?(s0>.5?5.:6.):-1.;vec2 pw=max(fwidth(p),vec2(1e-3));
            if(ty>=0.){float g2;float bu=st<.5?.55:.25;e=facade(p,0.,H,ty,seed,bu,pw,vec3(dot(vW,T)/d,vW.y/d,max(.02,-dot(vW,N)/d)),ty>1.5&&ty<2.5?step(0.,N.z+.35*N.x):1.,g2);gGl=g2;}
            else if(st<5.5&&uTk>.5){float g=exp(-v/16.);float bf=fract(v/2.2),bw=fwidth(v/2.2);float band=(smoothstep(.62-bw,.62+bw,bf)-smoothstep(.86-bw,.86+bw,bf))*(1.-smoothstep(.4,1.,bw));vec3 br=mix(vec3(.62,.15,.06),vec3(.92,.66,.44),band*.8+.04);e=br*(g*.62+.10);vec4 w=win(p,vec2(3.1,5.2),vec2(.30,.52),seed,.72,.0);e=mix(e,vec3(1.,.78,.46)*1.15,clamp(w.x*1.1,0.,1.));float sl=smoothstep(17.5,18.5,v);e=mix(e,(vec3(.012,.013,.016)+vec3(.20,.12,.06)*exp(-max(v-18.,0.)/4.5))+vec3(1.,.8,.5)*step(.86,h1(floor(p/vec2(5.2,6.))+seed))*step(abs(fract(p.x/5.2)-.5),.14)*step(abs(fract(p.y/6.)-.5),.2),sl);}
            else if(st<5.5){float g=exp(-v/ (H*.75));float col=.75+.25*cos(p.x*1.05);vec3 br=vec3(1.,.42,.17);e=br*(g*.62+.1)*col;vec4 w=win(p,vec2(3.2,4.6),vec2(.34,.5),seed,.85,.0);e=mix(e,vec3(1.,.8,.48)*1.25,clamp(w.x*1.1,0.,1.));}
            else if(st<6.5){float g=exp(-v/(H*.7));e=vec3(1.,.83,.6)*(g*.55+.09)*(.8+.2*cos(p.x*1.4));vec4 w=win(p,vec2(3.2,4.),vec2(.42,.5),seed,.4*uLit,.3);e+=mid*w.x*.9;}
            else if(st<7.5){float g=exp(-v/(H*.7));e=vec3(1.,.5,.3)*(g*.6+.08);vec4 w=win(p,vec2(3.4,4.4),vec2(.36,.5),seed,.5,.0);e+=warm*w.x*.8;}
            else{vec4 w=win(p,vec2(3.2,4.),vec2(.7,.42),seed,.42*uLit,.55);e=mid*w.x*1.3;float tp=smoothstep(110.,235.,v);e+=vec3(.45,.62,1.)*tp*.34*(.7+.3*cos(p.x*.8));}
            if(ty>=0.)c=mix(c,c/alb*gAl(alb)*1.2+gAl(alb)*vec3(.030,.028,.027)*uStreet,gK);
            c=mix(c,skyA*uAmb*(.55+.5*h1(floor(p/3.1)+seed)),gGl*.8);c*=1.-.22*gGl;
            // 足もとの店明かりと街灯の照り返し
            float shop=(st<.5||st>3.5)?.8:.4;float low=exp(-max(v,0.)/6.5);float fd=1.-.6*smoothstep(500.,3500.,d);e+=vec3(1.,.70,.42)*low*uStreet*.17*fd*shop*(.35+1.1*vn(vec2(p.x*.22,seed)));e+=vec3(1.,.76,.54)*exp(-max(v,0.)/24.)*.028*uStreet*fd;
            c+=e*(1.-rf);
          }
          if(rf>.01){float n=vn(vW.xz*.35+seed);c+=vec3(1.,.8,.6)*.018*uStreet*n*rf;}
          gl_FragColor=vec4(clamp(air(c,vW),0.,8.),1.);}`
    });
  }
  groundMat(a, b, m0, m1) {
    return this.mat({
      uniforms: { t0: { value: a }, t1: { value: b }, b0: { value: new THREE.Vector3(...m0) }, b1: { value: new THREE.Vector3(...m1) }, uRef: { value: this.refl.texture }, uTM: { value: this.tm = new THREE.Matrix4() }, uEyeY: { value: 2 }, uHasW: { value: 1 }, uLp: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, 1e6)) } },
      vertexShader: `uniform mat4 uTM;varying vec3 vW;varying vec4 vR;void main(){vW=position;vR=uTM*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: HASH + SKY + FOG + `uniform sampler2D t0,t1,uRef;uniform vec3 b0,b1;uniform float uAmb,uStreet,uLit,uEyeY,uHasW;uniform vec3 uLp[10];varying vec3 vW;varying vec4 vR;
        void main(){float d=length(vW);vec2 u0=(vW.xz-b0.xy)/b0.z,u1=(vW.xz-b1.xy)/b1.z;vec2 q=abs(u0-.5);float in0=1.-smoothstep(.45,.495,max(q.x,q.y));
          vec3 g1=texture2D(t1,u1).rgb,g=mix(g1,texture2D(t0,u0).rgb,in0);float W=smoothstep(.42,.6,g.g);
          float R=smoothstep(.2,.75,g.r);vec3 skyA=mix(uHor,uMid,.6);
          vec3 land=vec3(.2,.22,.21)*skyA*uAmb;float n=vn(vW.xz*.05)*.6+vn(vW.xz*.4)*.4;
          land+=vec3(1.,.72,.44)*g.b*.075*uStreet*(.45+n);                               // 街の照り返し
          vec3 rc=mix(vec3(1.,.66,.36),vec3(.95,.9,.82),vn(vW.xz*.004+3.));float big=smoothstep(.55,.95,g1.r);land+=rc*R*uStreet*(.030+.045*n+.05*smoothstep(.55,.9,vn(vW.xz*.045+9.)))*(1.+smoothstep(400.,3500.,d)*(2.6+4.*big));
          land+=vec3(1.,.8,.55)*.02*uStreet*n;
          if(d<140.){float lp=0.;for(int i=0;i<10;i++){vec3 q=vW-uLp[i];lp+=1./(1.+dot(q,q)*.055);}vec2 tl=abs(fract(vW.xz/vec2(1.2,.6)+.5*vec2(mod(floor(vW.z/.6),2.),0.))-.5);vec2 tw=fwidth(vW.xz/vec2(1.2,.6));float gr=1.-.35*max(smoothstep(.5-.02-tw.x*1.2,.5,tl.x),smoothstep(.5-.03-tw.y*1.2,.5,tl.y))*(1.-smoothstep(.25,.8,max(tw.x,tw.y)));
            float k=1.-smoothstep(90.,140.,d);land=mix(land,(vec3(.34,.33,.32)*(.75+.35*vn(vW.xz*1.7)))*gr*(skyA*uAmb*1.1+vec3(1.,.74,.45)*(lp*.42*uStreet+.018)),k);}
          vec3 c=land;
          if(W>.01){float t=uTime;vec2 p=vW.xz;float dn=clamp(1.-d/2600.,0.,1.);
            vec2 w=vec2(vn(p*.11+vec2(t*.22,-t*.16)),vn(p*.13+vec2(-t*.18,t*.2)+40.))-.5;w+=(vec2(vn(p*.5+vec2(t*.6,t*.3)),vn(p*.55-vec2(t*.4,-t*.5)+9.))-.5)*.65*dn;
            vec3 vd=normalize(vW);float gz=clamp(-vd.y,0.,1.);vec2 uv=vR.xy/vR.w;vec2 off=w*vec2(.010,.055)*(1.-.55*smoothstep(0.,2500.,d));
            vec3 rf=vec3(0);float sm=.018+.03*(1.-smoothstep(200.,3000.,d));for(int i=0;i<7;i++){float k=(float(i)-3.)/3.;rf+=texture2D(uRef,clamp(uv+off+vec2(w.y*.006*k,k*sm),.002,.998)).rgb*(1.-.22*abs(k));}rf/=6.1;
            float fr=.09+.91*pow(1.-gz,4.);vec3 deep=skyA*uAmb*.22+vec3(.0,.004,.006);vec3 wc=mix(deep,rf*vec3(.86,.96,1.),clamp(fr,.0,.9));wc+=rf*.02;c=mix(land,mix(deep,wc,uHasW),W);}
          gl_FragColor=vec4(clamp(air(c,vW),0.,8.),1.);}`
    });
  }
  ptMat(red) {
    return this.mat({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } },
      vertexShader: HASH + `attribute vec3 aP;attribute vec2 aL;uniform float uTime,uPx,uDpr,uStreet,uRef1;varying vec3 vC;varying float vG;
        void main(){vec3 p=aP*.4;float d=length(p),h=h1(aP.xz*.37+.5),h2=h1(aP.zx*.71+2.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        ${red ? `float bl=.28+.72*smoothstep(.0,.55,sin(uTime*4.2+h*1.4)+.25);vC=vec3(1.,.11,.06)*bl*1.25*uRef1;float s=uPx*2.6/d;gl_PointSize=clamp(s,2.3*uDpr,9.*uDpr);vC*=mix(1.,.55,smoothstep(1500.,9000.,d));vG=1.;`
        : `float b=aL.x/60.,big=step(70.,aL.y);vec3 c=mix(vec3(1.,.62,.3),vec3(1.,.93,.82),step(.42,h));c=mix(c,vec3(.82,.93,1.),step(.86,h));float s=uPx*mix(1.5,2.3,big)*sqrt(b)/d;float mn=1.5*uDpr;vC=c*uStreet*mix(.8,1.25,big)*(.55+.7*h2)*min(1.,pow(s/mn,1.1)+.22);vC*=.92+.08*sin(uTime*(1.+h*3.)+h2*30.);gl_PointSize=clamp(s,mn,20.*uDpr);vG=smoothstep(5.,14.,gl_PointSize/uDpr);`}}`,
      fragmentShader: `varying vec3 vC;varying float vG;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;float a=exp(-r*r*mix(3.2,7.,vG))+.0;gl_FragColor=vec4(vC*a,1.);}`
    });
  }
  carMat() {
    return this.mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLift: { value: this.eye[1] > 80 ? 16 : 1.5 } },
      vertexShader: HASH + `attribute vec3 aP;attribute vec4 aC;uniform float uLift,uTime,uPx,uDpr,uStreet;varying vec3 vC;varying float vG;
        void main(){float a=aC.x/255.*6.2831853,ph=fract(uTime/6.+aC.z/255.);vec2 h=vec2(cos(a),sin(a));vec3 p=aP*.4;p.xz+=h*(ph-.5)*54.;float d=length(p);gl_Position=projectionMatrix*viewMatrix*vec4(p*(1.-min(.25,uLift/d)),1.);
          float f=dot(h,-normalize(p.xz)),red=step(f,0.);vec3 c=mix(vec3(1.,.93,.80),vec3(1.,.10,.05),red);float s=uPx*mix(1.15,.95,red)*(aC.y/60.*.5+.5)/d,mn=1.35*uDpr;float env=smoothstep(0.,.12,ph)*(1.-smoothstep(.88,1.,ph));
          vC=c*env*mix(1.35,.95,red)*(.45+.55*abs(f))*min(1.,pow(s/mn,.8)+.18)*(.5+.5*uStreet);gl_PointSize=clamp(s,mn,16.*uDpr);vG=smoothstep(4.,12.,gl_PointSize/uDpr);}`,
      fragmentShader: `varying vec3 vC;varying float vG;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(vC*exp(-r*r*mix(3.,7.,vG)),1.);}` });
  }
  // 木：視点は動かないので、こちらを向いた板で足りる
  trees(t) {
    const n = t.length / 4, g = new THREE.InstancedBufferGeometry(), S = 512; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iT', new THREE.InstancedBufferAttribute(Float32Array.from(t, v => v * .02), 4)); g.instanceCount = n;
    if (!this.treeTex) {
      const c = document.createElement('canvas'); c.width = S * 3; c.height = S; const x = c.getContext('2d'); let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
      for (let k = 0; k < 3; k++) {
        x.save(); x.translate(S * (k + .5), S); const tips = []; const br = (px, py, a, l, w, dp) => { const ex = px + Math.sin(a) * l, ey = py - Math.cos(a) * l; x.strokeStyle = '#ff0000'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, py); x.lineTo(ex, ey); x.stroke(); if (dp < 1 || l < 14) { tips.push([ex, ey]); return; } const m = dp > 4 ? 3 : 2 + (R() < .4 ? 1 : 0); for (let i = 0; i < m; i++) br(ex, ey, a + (i - (m - 1) / 2) * (.62 + .25 * R()) + (R() - .5) * .3, l * (.68 + .16 * R()), w * .64, dp - 1); if (dp < 4) tips.push([ex, ey]); };
        br(0, 0, (R() - .5) * .1, S * (.185 + .02 * k), 15, 5);
        for (const [a, b] of tips) for (let i = 0; i < 26; i++) { const r = 34 * Math.sqrt(R()), th = R() * 6.283, X = a + Math.cos(th) * r, Y = b + Math.sin(th) * r * .8; if (Math.abs(X) > S * .47 || Y < -S + 8 || Y > -S * .3) continue; const l = Math.max(0, Math.min(1, .5 + .4 * Math.sin(th) + (R() - .5) * .5)); x.fillStyle = `rgb(0,${Math.round(60 + 195 * l)},0)`; x.beginPath(); x.ellipse(X, Y, 4.6, 2.6, R() * 3.14, 0, 6.3); x.fill(); }
        x.restore();
      }
      this.treeTex = new THREE.CanvasTexture(c); this.treeTex.colorSpace = THREE.NoColorSpace; this.treeTex.anisotropy = 4; this.treeTex.userData.keep = true;
    }
    const m = this.mat({ side: THREE.DoubleSide, uniforms: { t0: { value: this.treeTex } },
      vertexShader: HASH + `attribute vec4 iT;varying vec2 vU;varying float vK,vD;varying vec3 vW;uniform float uTime;void main(){vec2 r=normalize(vec2(-iT.z,iT.x));float k=h1(iT.xz);vK=k;float w=iT.w*(.9+.2*k);vec3 p=iT.xyz+vec3(r.x,0.,r.y)*position.x*w*(k>.5?1.:-1.)+vec3(0.,position.y*iT.w,0.);p.xz+=r*sin(uTime*.8+k*20.)*.03*position.y*position.y;vU=vec2((position.x+.5+floor(k*2.999))/3.,position.y);vW=p;vD=length(p);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: SKY + `uniform sampler2D t0;uniform float uAmb,uStreet;varying vec2 vU;varying float vK,vD;varying vec3 vW;void main(){vec4 t=texture2D(t0,vU);if(t.a<.42)discard;float lf=step(t.r,.3),l=t.g;vec3 al=mix(vec3(.13,.10,.08),mix(vec3(.05,.085,.055),vec3(.09,.115,.06),vK)*(.35+1.1*l),lf);vec3 sk=mix(uHor,uMid,.5)*uAmb*1.5;float lo=exp(-vU.y*2.2);vec3 c=al*(sk*(.6+.8*l)+vec3(1.,.70,.40)*uStreet*(.95*lo*(.4+.6*l)+.06));gl_FragColor=vec4(c,1.);}` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
  }
  async load(bin, city, eye, signal) {
    const { head, get } = bin;
    const [a, b] = await decodeTextures([get('g0t'), get('g1t')]);
    if (signal?.aborted) { a.dispose(); b.dispose(); return; }
    this.clear(); const G = this.group = new THREE.Group(), q = head.q; this.eye = head.eye; this.city = city;
    const reflG = this.reflG = new THREE.Group(); G.add(reflG);
    for (const k of ['n', 'f']) {
      const p = get(k + 'p'); if (!p) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(p, 4)); g.setAttribute('aA', new THREE.BufferAttribute(get(k + 'a'), 4)); g.setIndex(new THREE.BufferAttribute(get(k + 'i'), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      const m = this.bldMat(); m.uniforms.uQ.value = q[k]; const o = new THREE.Mesh(g, m); o.frustumCulled = false; reflG.add(o);
    }
    for (const [k, red] of [['lp', 0], ['rp', 1]]) {
      const p = get(k); if (!p) continue; const g = new THREE.BufferGeometry(); g.setAttribute('aP', new THREE.BufferAttribute(p, 3)); if (!red) g.setAttribute('aL', new THREE.BufferAttribute(get('la'), 2)); g.setDrawRange(0, p.length / 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      const o = new THREE.Points(g, this.ptMat(red)); o.frustumCulled = false; o.renderOrder = 5; reflG.add(o);
    }
    if (get('cp')) { const g = new THREE.BufferGeometry(), p = get('cp'); g.setAttribute('aP', new THREE.BufferAttribute(p, 3)); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.BufferAttribute(get('ca'), 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); const o = new THREE.Points(g, this.carMat()); o.frustumCulled = false; o.renderOrder = 5; G.add(o); }
    if (get('tr')) G.add(this.trees(get('tr')));
    const box = k => [q[k][0], q[k][1], q[k][2] * q[k][3]], gm = this.groundMat(a, b, box('g0'), box('g1')); gm.uniforms.uEyeY.value = this.eye[1]; this.gm = gm;
    const mk = (k, hole) => {
      const [x0, z0, n, d] = q[k], h = get(k + 'h'), N = n + 1, P = new Float32Array(N * N * 3), I = []; const hx = q.g0[0] + 14, hz = q.g0[1] + 14, hs = q.g0[2] * q.g0[3] - 28;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i; P[o * 3] = x0 + i * d; P[o * 3 + 1] = h[o] / 20 - this.eye[1]; P[o * 3 + 2] = z0 + j * d; }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = x0 + i * d, z = z0 + j * d; if (hole && x > hx && x + d < hx + hs && z > hz && z + d < hz + hs) continue;
        const o = j * N + i; I.push(o, o + N, o + 1, o + 1, o + N, o + N + 1);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, gm); m.frustumCulled = false; if (hole) m.position.y = 0; return m;
    };
    this.ground = new THREE.Group(); this.ground.add(mk('g1', true), mk('g0', false)); G.add(this.ground);
    this.lm = landmarks(this, city, this.eye); reflG.add(this.lm.group); this.scene.add(G);
    this.fore = foreground(this, head.fg, get('rl')); if (this.fore) G.add(this.fore);
    this.u.uFogD.value = 20000;
  }
  clear() {
    if (!this.group) return;
    this.scene.remove(this.group);
    const textures = [...(this.lm?.textures || [])];
    if (this.gm) {
      const { t0, t1 } = this.gm.uniforms;
      textures.push(t0.value, t1.value);
    }
    disposeSceneResources(this.group, textures);
    // 地図は別の Scene を使う。前の地点の描画リストは次の地点まで更新されない。
    this.r?.renderLists.dispose();
    this.group = this.fore = this.ground = this.gm = this.reflG = this.lm = null;
  }
  size(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    const k = this.small ? .5 : .6; this.refl.setSize(Math.round(w * dpr * k), Math.round(h * dpr * k)); this.bloom.resolution.set(w * dpr / 2, h * dpr / 2);
  }
  render(time, map) {
    if (map) { this.u.uTime.value = time; this.u.uDpr.value = this.dpr; map.frame(this); this.bloom.strength = .36; this.bloom.threshold = .72; this.pass.scene = map.scene; this.pass.camera = map.cam; this.composer.render(); return; }
    this.pass.scene = this.scene; this.pass.camera = this.cam; this.u.uAlt0.value = this.eye?.[1] || 0; this.bloom.strength = .38; this.bloom.threshold = .82;
    const c = this.cam; c.aspect = this.w / this.h; const f = this.fov * Math.PI / 180;
    // 画角は横基準。縦長の画面でも広がりを保つ
    c.fov = c.aspect >= 1 ? 2 * Math.atan(Math.tan(f / 2) / c.aspect) * 180 / Math.PI : 2 * Math.atan(Math.tan(f / 2) / Math.max(c.aspect, .62)) * 180 / Math.PI;
    c.rotation.set(this.pitch, -this.yaw, 0); c.position.set(0, 0, 0); if (this.shift) c.setViewOffset(this.w, this.h, this.shift, 0, this.w, this.h); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    this.u.uTime.value = time; this.u.uPx.value = this.h * this.dpr / (2 * Math.tan(c.fov * Math.PI / 360)); this.u.uDpr.value = this.dpr; this.lm?.update(time, this);
    if (this.group) {
      // 水面(y=-eye)で折り返したカメラで映り込みを描く
      const y = -this.eye[1], M = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1), m = this.mir;
      m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse);
      m.matrixWorldInverse.multiplyMatrices(c.matrixWorldInverse, M); m.matrixWorld.copy(m.matrixWorldInverse).invert(); m.matrixWorldAutoUpdate = false;
      this.ground.visible = false; if (this.fore) this.fore.visible = false; this.u.uRef1.value = .3; const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.r.setRenderTarget(this.refl); this.r.clear(); this.r.render(this.scene, m); this.r.setRenderTarget(null); this.r.toneMapping = tm; this.ground.visible = true; if (this.fore) this.fore.visible = true; this.u.uRef1.value = 1;
      this.tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    }
    this.composer.render();
  }
  project(az, el) { const v = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(1000).project(this.cam); return v.z < 1 ? [(v.x * .5 + .5) * this.w, (-v.y * .5 + .5) * this.h] : null; }
}
export { HASH, SKY, FOG, THREE };
