'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { deflateSync } = require('node:zlib');
const { decode, encode, filter, assemble } = require('../png.js');
const { checkPng } = require('./independent.js');
const { screenshot, stressImage } = require('./fixtures.js');
const sha = b => createHash('sha256').update(b).digest('hex');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../../work/synthetic'));
fs.mkdirSync(path.join(root, 'input'), { recursive: true });
const samples = [], rows = [];
for (let k = 0; k < 8; k++) {
  const image = process.argv.includes('--stress') ? stressImage(k) : screenshot(k), filename = `sample-${k}.png`;
  const input = assemble(image.w, image.h, { type: 6 }, deflateSync(filter(image.rgba, image.w, image.h, 4, 0), { level: 0 }));
  fs.writeFileSync(path.join(root, 'input', filename), input);
  assert.deepEqual(decode(input).rgba, image.rgba);
  // A transparent, explicitly defined local proxy; not fixed-paeth 1.0.0.
  const proxy = assemble(image.w, image.h, { type: 6 }, deflateSync(filter(image.rgba, image.w, image.h, 4, 4), { level: 9 }));
  samples.push({ image, filename, input, proxy });
}
const runs = [];
for (let run = 1; run <= 2; run++) {
  const outDir = path.join(root, `run-${run}`), started = performance.now();
  const proc = spawnSync(process.execPath, [path.join(__dirname, '../main.ts'), path.join(root, 'input'), outDir], { timeout: 60000, encoding: 'utf8', windowsHide: true, env: { ...process.env, PNG_SQUEEZE_REPORT: '1' } });
  const ms = performance.now() - started;
  assert.equal(proc.error, undefined, proc.error?.message); assert.equal(proc.status, 0, proc.stderr);
  runs.push({ run, wall_ms: Math.round(ms), resource_usage: JSON.parse(proc.stderr.trim()), stdout: proc.stdout.trim() });
  for (const s of samples) {
    const png = fs.readFileSync(path.join(outDir, s.filename));
    const checked = checkPng(png);
    assert.equal(checked.w, s.image.w); assert.equal(checked.h, s.image.h);
    assert.deepEqual(checked.rgba, s.image.rgba, `${s.filename}: pixels differ, including hidden RGB`);
    if (run === 1) rows.push({ file: s.filename, input_bytes: s.input.length, local_proxy_bytes: s.proxy.length, output_bytes: png.length, saved_vs_proxy: s.proxy.length - png.length, color_type: checked.type, sha256: sha(png), input_sha256: sha(s.input), pixel_sha256: sha(s.image.rgba) });
    else assert.equal(sha(png), rows.find(row => row.file === s.filename).sha256, 'Output is nondeterministic');
  }
}
const result = {
  fixture_source: process.argv.includes('--stress') ? 'Self-generated incompressible stress data, NOT official practice set' : 'Self-generated synthetic data, NOT official practice set',
  local_proxy: 'RGBA8, fixed Paeth filter, Node zlib deflateSync level=9 defaults; NOT house fixed-paeth 1.0.0',
  runtime: process.version, zlib: process.versions.zlib, platform: process.platform, arch: process.arch,
  runs, rows,
  totals: Object.fromEntries(['input_bytes', 'local_proxy_bytes', 'output_bytes', 'saved_vs_proxy'].map(key => [key, rows.reduce((sum, row) => sum + row[key], 0)])),
  pixel_exact: true, byte_identical: true, official_practice: 'unverified', house_score: 'unverified',
};
fs.writeFileSync(path.join(root, 'results.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ runtime: result.runtime, runs, totals: result.totals, pixel_exact: true, byte_identical: true }));
