'use strict';
const assert = require('node:assert/strict');
const { deflateSync } = require('node:zlib');
const { decode, encode, representations, filter, assemble, channels } = require('../png.js');
const { checkPng } = require('./independent.js');
const cases = [];
let seed = 123456789;
function random() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; }
function make(name, w, h, pixel) {
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set(pixel(i), i * 4);
  cases.push({ name, w, h, rgba });
}
make('one-transparent-pixel-hidden-RGB', 1, 1, () => [17, 24, 31, 0]);
make('one-gray-pixel', 1, 1, () => [9, 9, 9, 255]);
make('one-row', 257, 1, i => [i & 255, (i >>> 8) & 255, i & 255, 255]);
make('one-column', 1, 59, i => [i, i + 2, i + 7, i % 2 ? 255 : 0]);
make('exactly-256-colors', 64, 32, i => [i & 255, (i * 3) & 255, (i * 7) & 255, i & 255]);
make('exactly-257-colors', 257, 3, i => [i % 257 & 255, i % 257 >>> 8, 8, 255]);
make('binary-alpha-single-key', 43, 17, i => i % 3 ? [i & 255, i * 3 & 255, i * 7 & 255, 255] : [16, 33, 70, 0]);
make('binary-alpha-key-collision', 43, 17, i => [16, 33, 70, i % 2 ? 0 : 255]);
make('multiple-transparent-RGB', 43, 17, i => [i & 255, i * 3 & 255, 11, i % 2 ? 0 : 255]);
make('grayscale-alpha', 43, 17, i => [i & 255, i & 255, i & 255, i * 7 & 255]);
make('gray-single-transparent-key', 43, 17, i => { const v = i & 255; return [v, v, v, v === 17 ? 0 : 255]; });
make('gray-key-collision', 43, 17, i => [17, 17, 17, i % 2 ? 0 : 255]);
for (let k = 0; k < 24; k++) {
  make(`seeded-random-${k}`, 1 + random() % 41, 1 + random() % 37, () => {
    const v = random();
    return k % 3 === 0 ? [v & 255, v & 255, v & 255, k % 2 ? 255 : v >>> 24] : [v & 255, v >>> 8 & 255, v >>> 16 & 255, k % 2 ? 255 : v >>> 24];
  });
}
let formats = 0, transformations = 0;
const types = new Set(), filters = new Set();
for (const image of cases) {
  const encoded = encode(image);
  assert.deepEqual(checkPng(encoded).rgba, image.rgba, image.name);
  assert.deepEqual(decode(encoded).rgba, image.rgba, image.name);
  assert.ok(encoded.equals(encode(image)), `${image.name}: different bytes`);
  for (const rep of representations(image.rgba)) {
    formats++; types.add(rep.type);
    for (let f = 0; f < 5; f++) {
      const bytes = assemble(image.w, image.h, rep, deflateSync(filter(rep.raw, image.w, image.h, channels(rep.type), f), { level: 1 }));
      assert.deepEqual(checkPng(bytes).rgba, image.rgba, `${image.name} ${rep.label} filter-${f}`);
      assert.deepEqual(decode(bytes).rgba, image.rgba);
      filters.add(f); transformations++;
    }
  }
  const broken = Buffer.from(encoded); broken[29] ^= 1;
  assert.throws(() => decode(broken), /CRC/);
  assert.throws(() => checkPng(broken), /CRC/);
  assert.throws(() => decode(encoded.subarray(0, encoded.length - 1)), /Truncated|Incomplete/);
}
console.log(JSON.stringify({ cases: cases.length, representations: formats, filter_roundtrips: transformations, color_types: [...types].sort(), filters: [...filters].sort(), deterministic: true, malformed_crc_and_truncation: 'rejected' }));
