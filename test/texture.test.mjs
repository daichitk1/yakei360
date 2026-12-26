import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { decodeTextures, texFrom } from '../app/scene.js';

test('画像は転送完了、転送前の中止、一部のデコード失敗で各1度閉じる', async t => {
  const previous = globalThis.createImageBitmap;
  t.after(() => {
    if (previous) globalThis.createImageBitmap = previous;
    else delete globalThis.createImageBitmap;
  });
  const closes = [];
  globalThis.createImageBitmap = async blob => {
    if (!blob.size) throw new Error('invalid image');
    const index = closes.push(0) - 1;
    return { close() { closes[index]++; } };
  };

  const bytes = new Uint8Array([1]);
  const uploaded = await texFrom(bytes);
  uploaded.onUpdate();
  uploaded.dispose();
  const cancelled = await texFrom(bytes);
  cancelled.dispose();
  cancelled.dispose();
  await assert.rejects(decodeTextures([bytes, null, new Uint8Array()]), /invalid image/);
  await delay(0);
  assert.deepEqual(closes, [1, 1, 1]);
});
