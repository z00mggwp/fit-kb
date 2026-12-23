import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cropTo, fitInside, fitToLimit, parseLimit, parseMinimum, photoPresets, presetPixels } from '../site/fit.js';

test('printed dimensions round to pixels at 300 per inch', () => {
  assert.deepEqual(photoPresets.map((preset) => [preset.id, presetPixels(preset)]), [
    ['uk-passport', { width: 413, height: 531 }],
    ['us-passport', { width: 600, height: 600 }],
    ['ca-passport', { width: 591, height: 827 }],
  ]);
  assert.ok(photoPresets.every(({ source }) => new URL(source).protocol === 'https:'));
});

test('reads limits the way people write them', () => {
  assert.equal(parseLimit('200'), 200000);
  assert.equal(parseLimit('200 KB'), 200000);
  assert.equal(parseLimit('1,5mb'), 1500000);
  assert.equal(parseLimit('5000 b'), 5000);
  assert.throws(() => parseLimit('small'), /Write a size/);
  assert.throws(() => parseLimit('0'), /at least 1 KB/);
});

test('reads an optional minimum without imposing the maximum field floor', () => {
  assert.equal(parseMinimum(' '), 0);
  assert.equal(parseMinimum('20 KB'), 20000);
  assert.equal(parseMinimum('500 b'), 500);
  assert.throws(() => parseMinimum('0 b'), /at least 1 byte/);
});

test('fits and crops without distortion', () => {
  assert.deepEqual(fitInside(4000, 3000, 800), { width: 800, height: 600 });
  assert.deepEqual(fitInside(100, 100, 800, 800), { width: 100, height: 100 });
  assert.deepEqual(fitInside(300, 200, 0, 0), { width: 300, height: 200 });
  assert.deepEqual(cropTo(400, 200, 100, 100), { x: 100, y: 0, width: 200, height: 200 });
  assert.deepEqual(cropTo(200, 400, 100, 100), { x: 0, y: 100, width: 200, height: 200 });
});

// A stand-in encoder whose size grows with area and quality.
const fake = async (w, h, q) => ({ size: Math.round(w * h * (0.05 + q * q * 0.6)) });

test('always lands under the limit and uses most of it', async () => {
  for (const limit of [20000, 100000, 200000, 1000000]) {
    const r = await fitToLimit(fake, { width: 4000, height: 3000, limit });
    assert.ok(r.blob.size <= limit);
    assert.ok(r.blob.size > limit * 0.6, `${r.blob.size} wastes ${limit}`);
    assert.ok(Math.abs(r.width / r.height - 4 / 3) < 0.02);
  }
});

test('keeps full size and top quality when it already fits', async () => {
  const r = await fitToLimit(fake, { width: 300, height: 200, limit: 200000 });
  assert.deepEqual([r.width, r.height, r.quality], [300, 200, 0.95]);
});

test('exact pixel sizes are never changed', async () => {
  const r = await fitToLimit(fake, { width: 413, height: 531, limit: 30000, fixedSize: true });
  assert.deepEqual([r.width, r.height], [413, 531]);
  await assert.rejects(() => fitToLimit(fake, { width: 4000, height: 4000, limit: 5000, fixedSize: true }), /cannot fit/);
});

test('finds a size between the limits even above the usual quality ceiling', async () => {
  const r = await fitToLimit(fake, { width: 300, height: 200, limit: 38000, minBytes: 37000, fixedSize: true });
  assert.ok(r.blob.size >= 37000 && r.blob.size <= 38000);
  assert.deepEqual([r.width, r.height], [300, 200]);
});

test('a range includes both boundaries', async () => {
  const { size } = await fake(300, 200, 0.95);
  const r = await fitToLimit(fake, { width: 300, height: 200, limit: size, minBytes: size });
  assert.equal(r.blob.size, size);
  assert.equal(r.quality, 0.95);
});

test('rejects a reversed range or a photo too small even at top quality', async () => {
  await assert.rejects(() => fitToLimit(fake, { width: 100, height: 100, limit: 20000, minBytes: 25000 }), /minimum.*maximum/i);
  await assert.rejects(() => fitToLimit(fake, { width: 100, height: 100, limit: 50000, minBytes: 20000 }), /minimum/i);
});
