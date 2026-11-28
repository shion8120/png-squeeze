'use strict';
// Synthetic fixtures, NOT make.fun's official generator or practice set.
function screenshot(k) {
  const w = 1280, h = 720, rgba = Buffer.alloc(w * h * 4), theme = k % 4;
  let seed = 0x6d2b79f5 ^ (k * 65537);
  function rand() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4;
    const v = theme === 0 ? 40 : (x + y * 2 + k * 9) & 255;
    rgba[p] = v; rgba[p + 1] = theme === 3 ? v : (v + 12) & 255; rgba[p + 2] = theme === 3 ? v : (v + 28) & 255;
    rgba[p + 3] = theme === 2 ? 0 : 255;
  }
  function rect(x0, y0, width, height, color) {
    for (let y = Math.max(0, y0); y < Math.min(h, y0 + height); y++) for (let x = Math.max(0, x0); x < Math.min(w, x0 + width); x++) {
      const i = (y * w + x) * 4;
      rgba[i] = color[0]; rgba[i + 1] = color[1]; rgba[i + 2] = color[2]; rgba[i + 3] = color[3] ?? 255;
    }
  }
  for (let z = 0; z < 3; z++) {
    const x = 35 + z * 290 + k * 3, y = 38 + z * 67;
    const base = theme === 3 ? [220, 220, 220] : [217, 228, 240];
    rect(x + 8, y + 8, 560, 420, [16, 16, 16, theme === 2 ? 90 : 255]);
    rect(x, y, 560, 420, base);
    rect(x, y, 560, 28, theme === 3 ? [60, 60, 60] : [40, 62, 100]);
    rect(x, y + 29, 560, 20, theme === 3 ? [180, 180, 180] : [175, 190, 210]);
    for (let row = 0; row < 21; row++) {
      if (row % 3 === 0) rect(x + 10, y + 58 + row * 15, 540, 14, theme === 3 ? [205, 205, 205] : [200, 211, 227]);
      for (let column = 0; column < 60; column++) {
        const glyph = (column * 13 + row * 31 + k * 7) % 91;
        for (let gy = 0; gy < 7; gy++) for (let gx = 0; gx < 5; gx++) {
          if (((glyph * (gy + 3) * 17) >>> gx) & 1) rect(x + 13 + column * 8 + gx, y + 60 + row * 15 + gy, 1, 1, [30, 30, 30]);
        }
      }
    }
  }
  if (theme === 1 || theme === 3) {
    for (let y = 490; y < 680; y++) for (let x = 700; x < 1220; x++) {
      const p = (y * w + x) * 4, noise = rand() % 9;
      const r = ((x - 700) * 0.3 + y * 0.2 + noise) & 255;
      rgba[p] = r; rgba[p + 1] = theme === 3 ? r : ((x * 0.1 + y * 0.3 + noise) & 255);
      rgba[p + 2] = theme === 3 ? r : ((x * 0.2 + y * 0.1 + noise) & 255); rgba[p + 3] = 255;
    }
  }
  return { w, h, rgba };
}
function stressImage(k) {
  const w = 1280, h = 720, rgba = Buffer.alloc(w * h * 4), theme = k % 4;
  let seed = 0x9e3779b9 ^ (k * 101);
  function random() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; }
  const palette = Array.from({ length: 256 }, () => { const c = random(); return [c & 255, c >>> 8 & 255, c >>> 16 & 255, 255]; });
  for (let p = 0; p < rgba.length; p += 4) {
    const v = random();
    if (theme === 0) rgba.set(palette[v & 255], p);
    else if (theme === 3) rgba.set([v & 255, v & 255, v & 255, 255], p);
    else rgba.set([v & 255, v >>> 8 & 255, v >>> 16 & 255, theme === 2 ? v >>> 24 : 255], p);
  }
  return { w, h, rgba };
}
module.exports = { screenshot, stressImage };
