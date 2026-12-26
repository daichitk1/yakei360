import test from 'node:test';
import assert from 'node:assert/strict';
import { qualityFor, nextQuality } from '../app/quality.mjs';

function frames(state, interval, count) {
  for (let i = 0; i < count; i++) state = nextQuality(state, interval);
  return state;
}

test('自動は13回で低下し、241回ごとに段階回復して地図の詳細も戻る', () => {
  const start = Object.freeze(qualityFor(0, 1, true));
  const slow = frames(start, 40, 13);
  assert.equal(slow.dpr, .8);
  assert.equal(slow.map, .5456);
  const fast = frames(slow, 16, 241);
  assert.ok(fast.dpr > slow.dpr && fast.dpr < 1);
  const restored = frames(fast, 16, 241);
  assert.equal(restored.dpr, 1);
  assert.equal(restored.map, .62);
});

test('端末別上限と軽量起動を守り、最低画質からも復帰する', () => {
  for (const [touch, lite, max, map] of [[true, false, 1.6, .62], [false, false, 1.75, 1], [false, true, 1, 1]]) {
    const low = frames(qualityFor(0, 3, touch, lite), 35, 200);
    assert.equal(low.dpr, .7);
    assert.ok(low.map >= .45);
    const high = frames(low, 16, 2000);
    assert.equal(high.dpr, max);
    assert.equal(high.map, map);
  }
});

test('最高と軽いは自動調整の対象外', () => {
  for (const [mode, dpr, map, hq] of [[1, 2, 1.35, 1], [2, .8, .5, 0]]) {
    const fixed = qualityFor(mode, 3, true, true);
    assert.deepEqual([fixed.dpr, fixed.map, fixed.hq], [dpr, map, hq]);
    assert.equal(frames(frames(fixed, 36, 200), 16, 500), fixed);
  }
});

test('中断後は古い負荷と待ち時間を次の操作に含めない', () => {
  const state = frames(qualityFor(0, 1, true), 35, 12);
  assert.equal(nextQuality(nextQuality(state, null), 36).dpr, 1);
  assert.equal(nextQuality(state, 400).dpr, 1);
});

test('2回の負荷変動後も地図係数が下がったままにならない', () => {
  let state = qualityFor(0, 2, true);
  for (const [ms, count] of [[40, 14], [16, 500], [40, 14], [16, 800]]) {
    state = frames(state, ms, count);
  }
  assert.deepEqual([state.dpr, state.map], [1.6, .62]);
});
