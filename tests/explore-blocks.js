'use strict';
// Optional offline experiment. Never used by main.ts.
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { deflateSync } = require('node:zlib');
const { decode, representations, filterCandidates, assemble, channels, blockFilters } = require('../png.js');
if (require.main === module) {
  const image = decode(fs.readFileSync(path.resolve(process.argv[2])));
  for (const rep of representations(image.rgba)) {
    const bank = filterCandidates(rep.raw, image.w, image.h, channels(rep.type));
    for (const rows of [4, 8, 16, 32]) {
      const start = performance.now();
      const data = blockFilters(bank, image.w * channels(rep.type) + 1, image.h, rows);
      const bytes = assemble(image.w, image.h, rep, deflateSync(data, { level: 9, memLevel: 9 }));
      console.log(JSON.stringify({ rep: rep.label, rows, bytes: bytes.length, ms: Math.round(performance.now() - start) }));
    }
  }
}
