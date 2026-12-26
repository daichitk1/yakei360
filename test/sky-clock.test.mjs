import test from 'node:test';
import assert from 'node:assert/strict';
import { Night, THREE } from '../app/scene.js';
import { Sky } from '../app/sky.js';
import { landmarks } from '../app/landmarks.js';

test('dropping Yokohama releases both clock faces and their single texture once', t => {
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ fillRect() {}, fillText() {} }) }),
  };
  t.after(() => { delete globalThis.document; });
  const n = Object.create(Night.prototype);
  const facade = new THREE.Texture();
  n.u = { tFA: { value: facade } };
  const sky = new Sky(n, true);
  const lm = landmarks(n, 'yokohama', [0, 0, 0], true);
  const S = new THREE.Scene();
  S.add(lm.group);
  const T = { l0: {}, l1: {}, m0: {}, m1: {}, tP: { value: sky.grey() } };
  sky.data.yokohama = { S, lm, T, tiles: [] };

  const faces = lm.group.children.map(o => o.material).filter(m => m.map?.isCanvasTexture);
  assert.equal(faces.length, 2);
  assert.equal(faces[0].map, faces[1].map);
  const calls = [faces[0].map, ...faces, facade, sky.grey()].map(resource => {
    let count = 0;
    resource.addEventListener('dispose', () => count++);
    return () => count;
  });
  sky.drop('yokohama');
  sky.drop('yokohama');
  assert.deepEqual(calls.map(read => read()), [1, 1, 1, 0, 0]);
});
