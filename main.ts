'use strict';
// Intentionally plain JavaScript in .ts: Node 22, no build step or dependencies.
const fs = require('node:fs');
const path = require('node:path');
const { decode, encode } = require('./png.js');

function files(root, rel = '') {
  const out = [];
  for (const item of fs.readdirSync(path.join(root, rel), { withFileTypes: true }).sort((a, b) => Buffer.compare(Buffer.from(a.name), Buffer.from(b.name)))) {
    const name = path.join(rel, item.name);
    if (item.isDirectory()) out.push(...files(root, name));
    else if (item.isFile() && /\.png$/i.test(item.name)) out.push(name);
  }
  return out;
}
function run() {
  const source = path.resolve(process.argv[2] || process.env.MAKEFUN_INPUT_DIR || '/input');
  const dest = path.resolve(process.argv[3] || process.env.MAKEFUN_OUTPUT_DIR || '/output');
  if (fs.statSync(source).isFile()) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, encode(decode(fs.readFileSync(source))));
    return;
  }
  const listing = files(source);
  if (!listing.length) throw Error('Input directory contains no PNG files');
  for (const rel of listing) {
    const output = path.join(dest, rel);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, encode(decode(fs.readFileSync(path.join(source, rel)))));
  }
}
if (require.main === module) {
  run();
  if (process.env.PNG_SQUEEZE_REPORT === '1') console.error(JSON.stringify({ max_rss_kib: process.resourceUsage().maxRSS, cpu_user_ms: process.cpuUsage().user / 1000, cpu_system_ms: process.cpuUsage().system / 1000 }));
}
module.exports = { run };
