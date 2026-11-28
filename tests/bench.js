'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { decode, encode } = require('../png.js');
const root = path.resolve(process.argv[2]);
const rows = [];
for (const name of fs.readdirSync(root).filter(name => /\.png$/i.test(name)).sort()) {
  const image = decode(fs.readFileSync(path.join(root, name))), info = {}, start = performance.now();
  const output = encode(image, info);
  const row = { file: name, bytes: output.length, encode_ms: Math.round(performance.now() - start), ...info };
  rows.push(row); console.log(JSON.stringify(row));
}
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(rows, null, 2) + '\n');
