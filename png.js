'use strict';
const { inflateSync, deflateSync } = require('node:zlib');

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(data) {
  let c = 0xffffffff;
  for (const x of data) c = crcTable[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data = Buffer.alloc(0)) {
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
  return out;
}
function paeth(a, b, c) {
  const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c);
  return da <= db && da <= dc ? a : db <= dc ? b : c;
}
function channels(type) { return ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 })[type]; }

// No premultiplication: even the RGB of alpha-zero pixels is preserved.
function decode(bytes) {
  if (!bytes.subarray(0, 8).equals(signature)) throw Error('Not a PNG');
  let w, h, type, bpp, palette, transparency, ended = false;
  const idat = [];
  for (let p = 8; p < bytes.length;) {
    if (p + 12 > bytes.length) throw Error('Truncated PNG chunk');
    const len = bytes.readUInt32BE(p), end = p + 12 + len;
    if (end > bytes.length) throw Error('Truncated PNG data');
    const name = bytes.toString('ascii', p + 4, p + 8), data = bytes.subarray(p + 8, end - 4);
    if (crc32(bytes.subarray(p + 4, end - 4)) !== bytes.readUInt32BE(end - 4)) throw Error('Bad CRC');
    if (name === 'IHDR') {
      if (w !== undefined || p !== 8 || len !== 13) throw Error('Invalid IHDR');
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); type = data[9]; bpp = channels(type);
      if (!w || !h || w * h > 16777216 || data[8] !== 8 || !bpp || data[10] || data[11] || data[12]) throw Error('Unsupported PNG format');
    } else if (name === 'PLTE') palette = Buffer.from(data);
    else if (name === 'tRNS') transparency = Buffer.from(data);
    else if (name === 'IDAT') idat.push(data);
    else if (name === 'IEND') { if (len) throw Error('Invalid IEND'); ended = true; break; }
    p = end;
  }
  if (!ended || !w || !idat.length) throw Error('Incomplete PNG');
  const stride = w * bpp, size = h * (stride + 1);
  const packed = inflateSync(Buffer.concat(idat), { maxOutputLength: size });
  if (packed.length !== size) throw Error('Wrong scanline length');
  const raw = Buffer.alloc(w * h * bpp);
  for (let y = 0; y < h; y++) {
    const start = y * stride, source = y * (stride + 1), f = packed[source];
    if (f > 4) throw Error('Unknown filter');
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? raw[start + x - bpp] : 0, b = y ? raw[start + x - stride] : 0;
      const c = y && x >= bpp ? raw[start + x - stride - bpp] : 0;
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >>> 1 : paeth(a, b, c);
      raw[start + x] = packed[source + 1 + x] + pred;
    }
  }
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p += bpp) {
    let r, g, b, a = 255;
    if (type === 6) { r = raw[p]; g = raw[p + 1]; b = raw[p + 2]; a = raw[p + 3]; }
    else if (type === 2) {
      r = raw[p]; g = raw[p + 1]; b = raw[p + 2];
      if (transparency && transparency.length === 6 && r === transparency.readUInt16BE(0) && g === transparency.readUInt16BE(2) && b === transparency.readUInt16BE(4)) a = 0;
    } else if (type === 0 || type === 4) {
      r = g = b = raw[p];
      if (type === 4) a = raw[p + 1];
      else if (transparency && transparency.length === 2 && r === transparency.readUInt16BE(0)) a = 0;
    } else {
      const n = raw[p];
      if (!palette || n * 3 + 2 >= palette.length) throw Error('Invalid palette index');
      r = palette[n * 3]; g = palette[n * 3 + 1]; b = palette[n * 3 + 2];
      if (transparency && n < transparency.length) a = transparency[n];
    }
    rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = a;
  }
  return { w, h, rgba };
}
function filter(raw, w, h, bpp, method) {
  const stride = w * bpp, out = Buffer.alloc(h * (stride + 1));
  for (let y = 0; y < h; y++) {
    const s = y * stride, d = y * (stride + 1);
    out[d] = method;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? raw[s + x - bpp] : 0, b = y ? raw[s + x - stride] : 0;
      const c = y && x >= bpp ? raw[s + x - stride - bpp] : 0;
      const pred = method === 0 ? 0 : method === 1 ? a : method === 2 ? b : method === 3 ? (a + b) >>> 1 : paeth(a, b, c);
      out[d + 1 + x] = raw[s + x] - pred;
    }
  }
  return out;
}
function assemble(w, h, rep, compressed) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = rep.type;
  const pieces = [signature, chunk('IHDR', ihdr)];
  if (rep.palette) pieces.push(chunk('PLTE', rep.palette));
  if (rep.trns) pieces.push(chunk('tRNS', rep.trns));
  pieces.push(chunk('IDAT', compressed), chunk('IEND'));
  return Buffer.concat(pieces);
}
function encode(image, diagnostics) {
  const { w, h, rgba } = image;
  let best = null, bestInfo;
  const shortlist = [];
  const banks = new Map();
  const keep = (rep, packed, method, options) => {
    const compressed = deflateSync(packed, options);
    const bytes = assemble(w, h, rep, compressed);
    if (best === null || bytes.length < best.length) {
      best = bytes;
      bestInfo = { representation: rep.label, filter: method, ...options, bytes: bytes.length };
    }
  };
  for (const rep of representations(rgba)) {
    const bank = filterCandidates(rep.raw, w, h, channels(rep.type));
    banks.set(rep, bank);
    // Keep the original fixed-Paeth level-9 result as a guaranteed local ceiling.
    keep(rep, bank[4].data, bank[4].name, { level: 9, memLevel: 8, strategy: 0 });
    const overhead = 57 + (rep.palette ? rep.palette.length + 12 : 0) + (rep.trns ? rep.trns.length + 12 : 0);
    for (const candidate of bank) {
      const trial = deflateSync(candidate.data, { level: 3, memLevel: 8 });
      shortlist.push({ rep, candidate, estimate: trial.length + overhead });
    }
  }
  // Fixed work, never a wall-clock cutoff: load cannot alter the selected bytes.
  shortlist.sort((a, b) => a.estimate - b.estimate);
  for (const { rep, candidate } of shortlist.slice(0, 4)) {
    for (const options of [
      { level: 9, memLevel: 8, strategy: 0 },
      { level: 9, memLevel: 9, strategy: 0 },
      { level: 9, memLevel: 9, strategy: 1 },
    ]) keep(rep, candidate.data, candidate.name, options);
  }
  // Compression level is a search parameter, not a monotone quality knob.
  for (const { rep, candidate } of shortlist.slice(0, 4)) {
    for (const level of [7, 8]) keep(rep, candidate.data, candidate.name, { level, memLevel: 9, strategy: 0 });
  }
  const selectedReps = [...new Set(shortlist.map(item => item.rep))].slice(0, 2);
  for (const rep of selectedReps) {
    for (const rows of [4, 16]) {
      const data = blockFilters(banks.get(rep), w * channels(rep.type) + 1, h, rows);
      for (const strategy of [0, 1]) keep(rep, data, `blocks-${rows}`, { level: 9, memLevel: 9, strategy });
    }
  }
  if (diagnostics) Object.assign(diagnostics, bestInfo);
  return best;
}

function blockFilters(bank, lineSize, h, rows) {
  const out = Buffer.alloc(lineSize * h);
  for (let row = 0; row < h; row += rows) {
    const start = row * lineSize, end = Math.min(h, row + rows) * lineSize;
    // Dictionary is used ONLY for the local estimate. The final PNG's single
    // zlib stream never requests a dictionary, and is compressed from scratch.
    const dictionary = start ? out.subarray(Math.max(0, start - 32768), start) : undefined;
    let best, bestSize = Infinity;
    for (const candidate of bank) {
      const piece = candidate.data.subarray(start, end);
      const size = deflateSync(piece, { level: 3, dictionary }).length;
      if (size < bestSize) { bestSize = size; best = piece; }
    }
    best.copy(out, start);
  }
  return out;
}

function filterCandidates(raw, w, h, bpp) {
  const stride = w * bpp, lineSize = stride + 1;
  const fixed = [0, 1, 2, 3, 4].map(f => ({ name: `fixed-${f}`, data: filter(raw, w, h, bpp, f) }));
  const kinds = ['sum', 'entropy', 'zeros'];
  const selected = kinds.map(name => ({ name, data: Buffer.alloc(lineSize * h), previous: 0 }));
  const nlog = new Float64Array(stride + 1);
  for (let i = 1; i <= stride; i++) nlog[i] = i * Math.log2(i);
  const hist = new Uint32Array(256);
  for (let y = 0; y < h; y++) {
    const scores = [];
    for (let f = 0; f < 5; f++) {
      hist.fill(0);
      let sum = 0;
      const data = fixed[f].data, begin = y * lineSize + 1;
      for (let i = begin; i < begin + stride; i++) { const v = data[i]; sum += Math.min(v, 256 - v); hist[v]++; }
      let entropy = nlog[stride];
      for (let i = 0; i < 256; i++) entropy -= nlog[hist[i]];
      scores.push([sum, entropy, stride - hist[0]]);
    }
    for (let mode = 0; mode < selected.length; mode++) {
      const target = selected[mode];
      let winner = target.previous, cost = scores[winner][mode];
      for (let f = 0; f < 5; f++) {
        // Tiny tie bias discourages gratuitous filter changes on identical rows.
        const trial = scores[f][mode] + (f === target.previous ? 0 : mode === 1 ? 8 : 1);
        if (trial < cost) { cost = trial; winner = f; }
      }
      fixed[winner].data.copy(target.data, y * lineSize, y * lineSize, (y + 1) * lineSize);
      target.previous = winner;
    }
  }
  return [...fixed, ...selected.map(({ name, data }) => ({ name, data }))];
}

function representations(rgba) {
  let opaque = true, gray = true, binary = true, key = -1;
  let palette = new Map();
  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i], g = rgba[i + 1], b = rgba[i + 2], a = rgba[i + 3];
    if (r !== g || g !== b) gray = false;
    if (a !== 255) opaque = false;
    if (a !== 255 && a !== 0) binary = false;
    if (a === 0) {
      const rgb = (r << 16) | (g << 8) | b;
      if (key === -1) key = rgb;
      else if (key !== rgb) binary = false;
    }
    if (palette !== null) {
      const color = rgba.readUInt32BE(i);
      palette.set(color, (palette.get(color) || 0) + 1);
      if (palette.size > 256) palette = null;
    }
  }
  if (binary && !opaque) {
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] === 255 && ((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]) === key) { binary = false; break; }
    }
  }
  const reps = [{ type: 6, raw: rgba, label: 'rgba' }];
  const n = rgba.length / 4;
  function compact(type, label, trns) {
    const bpp = channels(type), raw = Buffer.alloc(n * bpp);
    for (let p = 0, i = 0; p < raw.length; i += 4) {
      raw[p++] = rgba[i];
      if (type === 2) { raw[p++] = rgba[i + 1]; raw[p++] = rgba[i + 2]; }
      if (type === 4) raw[p++] = rgba[i + 3];
    }
    reps.push({ type, raw, trns, label });
  }
  if (opaque || binary) {
    let trns;
    if (!opaque) {
      trns = Buffer.alloc(6);
      trns.writeUInt16BE(key >>> 16, 0); trns.writeUInt16BE((key >>> 8) & 255, 2); trns.writeUInt16BE(key & 255, 4);
    }
    compact(2, trns ? 'rgb-key' : 'rgb', trns);
  }
  if (gray) {
    if (opaque || binary) {
      let trns;
      if (!opaque) { trns = Buffer.alloc(2); trns.writeUInt16BE(key & 255); }
      compact(0, trns ? 'gray-key' : 'gray', trns);
    }
    if (!opaque) compact(4, 'gray-alpha');
  }
  if (palette !== null) {
    const colors = [...palette.keys()];
    // Stable orders only. RGBA keys keep distinct colors under alpha zero.
    const orders = [
      ['first', colors],
      ['frequency', colors.slice().sort((a, b) => palette.get(b) - palette.get(a) || a - b)],
      ['rgb', colors.slice().sort((a, b) => a - b)],
      ['luma', colors.slice().sort((a, b) => luminance(a) - luminance(b) || a - b)],
      ['near', nearestOrder(colors, palette)],
    ];
    for (const [label, order] of orders) {
      const lookup = new Map(order.map((c, i) => [c, i]));
      const raw = Buffer.alloc(n), plte = Buffer.alloc(order.length * 3), alpha = Buffer.alloc(order.length, 255);
      let lastAlpha = -1;
      for (let j = 0; j < order.length; j++) {
        const c = order[j];
        plte[j * 3] = c >>> 24; plte[j * 3 + 1] = (c >>> 16) & 255; plte[j * 3 + 2] = (c >>> 8) & 255;
        alpha[j] = c & 255;
        if (alpha[j] !== 255) lastAlpha = j;
      }
      for (let i = 0; i < n; i++) raw[i] = lookup.get(rgba.readUInt32BE(i * 4));
      reps.push({ type: 3, raw, palette: plte, trns: lastAlpha < 0 ? undefined : alpha.subarray(0, lastAlpha + 1), label: `palette-${label}` });
    }
  }
  return reps;
}

function luminance(c) { return (c >>> 24) * 299 + ((c >>> 16) & 255) * 587 + ((c >>> 8) & 255) * 114; }
function nearestOrder(colors, frequency) {
  const pool = colors.slice().sort((a, b) => frequency.get(b) - frequency.get(a) || a - b);
  const order = [pool.shift()];
  while (pool.length) {
    const previous = order[order.length - 1];
    let best = 0, cost = Infinity;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      const distance = Math.abs((c >>> 24) - (previous >>> 24)) + Math.abs(((c >>> 16) & 255) - ((previous >>> 16) & 255)) + Math.abs(((c >>> 8) & 255) - ((previous >>> 8) & 255)) + Math.abs((c & 255) - (previous & 255));
      if (distance < cost) { cost = distance; best = i; }
    }
    order.push(pool.splice(best, 1)[0]);
  }
  return order;
}
module.exports = { decode, encode, filter, assemble, chunk, crc32, channels, paeth, representations, filterCandidates, blockFilters };
