'use strict';
// Test-only decoder, written separately from the production decoder. Checks the
// competition's public PNG envelope, reconstructs pixels and verifies all CRCs.
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
function checkPng(png) {
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  let p = 8, header, pal, alpha, end = false, seenData = false;
  const data = [], names = [];
  while (p < png.length) {
    assert.ok(p + 12 <= png.length);
    const size = png.readUInt32BE(p), name = png.toString('ascii', p + 4, p + 8);
    assert.ok(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND'].includes(name), `Forbidden chunk ${name}`);
    const finish = p + size + 12;
    assert.ok(finish <= png.length);
    let crc = -1;
    for (let i = p + 4; i < finish - 4; i++) {
      crc ^= png[i];
      for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
    assert.equal((~crc) >>> 0, png.readUInt32BE(finish - 4), 'CRC mismatch');
    const body = png.subarray(p + 8, finish - 4);
    if (name === 'IHDR') {
      assert.equal(p, 8); assert.equal(size, 13); header = body;
      assert.equal(body[8], 8); assert.deepEqual([...body.subarray(10)], [0, 0, 0]);
    }
    if (name === 'PLTE') { assert.ok(!seenData && !pal); assert.equal(size % 3, 0); pal = body; }
    if (name === 'tRNS') { assert.ok(!seenData && !alpha); alpha = body; }
    if (name === 'IDAT') { seenData = true; data.push(body); }
    if (name === 'IEND') { assert.equal(size, 0); assert.equal(finish, png.length); end = true; }
    names.push(name); p = finish;
  }
  assert.ok(end && seenData && header);
  const w = header.readUInt32BE(0), h = header.readUInt32BE(4), type = header[9];
  const n = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 })[type];
  assert.ok(n);
  assert.ok(type === 3 ? pal && pal.length <= 768 : !pal);
  if (alpha) {
    assert.ok(type === 0 || type === 2 || type === 3);
    assert.ok(type === 3 ? alpha.length <= pal.length / 3 : alpha.length === (type === 0 ? 2 : 6));
  }
  const stride = w * n, inflated = zlib.inflateSync(Buffer.concat(data));
  assert.equal(inflated.length, (stride + 1) * h);
  let previous = Buffer.alloc(stride), result = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const line = Buffer.from(inflated.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    const f = inflated[y * (stride + 1)];
    assert.ok(f <= 4);
    for (let j = 0; j < stride; j++) {
      const left = j < n ? 0 : line[j - n], above = previous[j], diagonal = j < n ? 0 : previous[j - n];
      let prediction = 0;
      if (f === 1) prediction = left;
      if (f === 2) prediction = above;
      if (f === 3) prediction = Math.floor((left + above) / 2);
      if (f === 4) {
        const distances = [Math.abs(above - diagonal), Math.abs(left - diagonal), Math.abs(left + above - 2 * diagonal)];
        prediction = [left, above, diagonal][distances.indexOf(Math.min(...distances))];
      }
      line[j] = (line[j] + prediction) % 256;
    }
    for (let x = 0; x < w; x++) {
      const q = x * n, o = (y * w + x) * 4;
      let r, g, b, a = 255;
      switch (type) {
        case 6: [r, g, b, a] = line.subarray(q, q + 4); break;
        case 4: r = g = b = line[q]; a = line[q + 1]; break;
        case 3: {
          const index = line[q]; assert.ok(index < pal.length / 3);
          [r, g, b] = pal.subarray(index * 3, index * 3 + 3);
          a = alpha && index < alpha.length ? alpha[index] : 255; break;
        }
        case 2: [r, g, b] = line.subarray(q, q + 3);
          if (alpha && [r, g, b].every((v, i) => v === alpha.readUInt16BE(i * 2))) a = 0;
          break;
        case 0: r = g = b = line[q]; if (alpha && r === alpha.readUInt16BE(0)) a = 0;
      }
      result[o] = r; result[o + 1] = g; result[o + 2] = b; result[o + 3] = a;
    }
    previous = line;
  }
  return { w, h, rgba: result, type, names };
}
module.exports = { checkPng };
