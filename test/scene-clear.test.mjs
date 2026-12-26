import test from 'node:test';
import assert from 'node:assert/strict';
import { Night, THREE } from '../app/scene.js';

function spot() {
  const n = Object.create(Night.prototype);
  n.scene = new THREE.Scene();
  n.group = new THREE.Group();
  n.scene.add(n.group);
  n.ground = new THREE.Group();
  n.reflG = new THREE.Group();
  n.lm = { group: new THREE.Group() };
  n.reflG.add(n.lm.group);
  n.fore = new THREE.Group();
  n.group.add(n.ground, n.reflG, n.fore);
  n.refl = new THREE.WebGLRenderTarget(4, 4);
  n.treeTex = new THREE.Texture();
  n.u = { tFA: { value: new THREE.Texture() } };
  n.gm = n.mat({ uniforms: {
    t0: { value: new THREE.Texture() }, t1: { value: new THREE.Texture() },
    uRef: { value: n.refl.texture },
  } });
  // load() の地面は内外で同じマテリアルを使う
  n.ground.add(new THREE.Mesh(new THREE.BufferGeometry(), n.gm),
    new THREE.Mesh(new THREE.BufferGeometry(), n.gm));
  n.group.add(new THREE.Mesh(new THREE.BufferGeometry(),
    n.mat({ uniforms: { tree: { value: n.treeTex } } })));
  return n;
}

test('clear drops spot references when returning to the map', () => {
  const n = spot();
  n.clear();
  assert.equal(n.scene.children.length, 0);
  for (const key of ['group', 'fore', 'ground', 'gm', 'reflG', 'lm']) {
    assert.equal(n[key] === null, true, key);
  }
});

test('clear disposes spot resources once and preserves shared resources', () => {
  const n = spot();
  const shared = [n.treeTex, n.u.tFA.value, n.refl, n.refl.texture];
  const owned = [n.gm, n.gm.uniforms.t0.value, n.gm.uniforms.t1.value,
    ...n.ground.children.map(o => o.geometry)];
  const counts = [...shared, ...owned].map(resource => {
    let calls = 0;
    resource.addEventListener('dispose', () => calls++);
    return () => calls;
  });
  n.clear();
  n.clear();
  assert.deepEqual(counts.map(count => count()), [0, 0, 0, 0, 1, 1, 1, 1, 1]);
});
