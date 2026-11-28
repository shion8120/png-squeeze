'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { deflateSync } = require('node:zlib');
const { filter, assemble } = require('../png.js');
const { checkPng } = require('./independent.js');
const root = path.resolve(process.argv[2] || path.join(__dirname, '../../../work/io'));
const main = path.join(__dirname, '../main.ts');
const source = path.join(root, 'input'), output = path.join(root, 'output');
const rgba = Buffer.from(Array.from({ length: 5 * 3 }, (_, i) => [i, i, i, i === 7 ? 0 : 255]).flat());
const input = assemble(5, 3, { type: 6 }, deflateSync(filter(rgba, 5, 3, 4, 0), { level: 0 }));
for (const name of ['a/image.png', 'b/nested/image.png']) {
  const p = path.join(source, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, input);
}
fs.writeFileSync(path.join(source, 'manifest.json'), '{"ignored_by_local_mapping":true}\n');
const run = (args, env = {}) => spawnSync(process.execPath, [main, ...args], { env: { ...process.env, PNG_SQUEEZE_REPORT: '0', ...env }, timeout: 10000, encoding: 'utf8', windowsHide: true });
const directory = run([], { MAKEFUN_INPUT_DIR: source, MAKEFUN_OUTPUT_DIR: output });
assert.equal(directory.status, 0, directory.stderr); assert.equal(directory.stdout, '');
let expected;
for (const name of ['a/image.png', 'b/nested/image.png']) {
  const bytes = fs.readFileSync(path.join(output, name));
  assert.deepEqual(checkPng(bytes).rgba, rgba); expected = bytes;
  assert.ok(fs.readFileSync(path.join(source, name)).equals(input), 'Input changed');
}
assert.ok(!fs.existsSync(path.join(output, 'manifest.json')));
const single = path.join(root, 'single.png');
assert.equal(run([path.join(source, 'a/image.png'), single]).status, 0);
assert.ok(fs.readFileSync(single).equals(expected));
const empty = path.join(root, 'empty'); fs.mkdirSync(empty, { recursive: true });
assert.notEqual(run([empty, path.join(root, 'unused')]).status, 0);
console.log(JSON.stringify({ environment_entrypoint: 'pass', relative_nested_paths: 'pass', single_file_entrypoint: 'pass', input_unchanged: 'pass', non_png_not_copied: 'pass', empty_input_rejected: 'pass' }));
