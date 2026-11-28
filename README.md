# Screenshot PNG squeeze — local preparation

Offline, dependency-free lossless PNG encoder, targeting Node 22. This is a
prepared local repository, not a submitted entry. **The task's finish condition
has NOT been met:** the official kit/practice set and house score were unavailable.

```
node main.ts input.png output.png
node main.ts input-directory output-directory
```

With no arguments, reads `MAKEFUN_INPUT_DIR` (default `/input`) and writes
`MAKEFUN_OUTPUT_DIR` (default `/output`). Directory mode preserves relative PNG
paths. This path mapping is **provisional** until checked against this competition's
kit. These environment variables are present in the generic program/v1 harness
from a different local make.fun kit, not proof of this competition's file names.

## Compression

Only Node standard-library code runs; nothing is downloaded or installed.

- Exact RGBA analysis selects RGBA, RGB, grayscale, grayscale+alpha, or palette.
  A transparency key is allowed only when every transparent pixel has that exact
  RGB, alpha is binary, and no opaque pixel has the key's RGB.
- Palettes preserve distinct RGBA values, including invisible RGB. Five stable
  orders are tried: first appearance, frequency, RGB, luminance, nearest color.
- All five PNG filters, three row selectors, and 4/16-row blocks with an estimate
  based on the preceding 32 KiB are compared. That estimate's dictionary never
  enters the output: the complete chosen scanline stream is compressed afresh.
- A bounded, deterministic search tries compression levels 7–9, memory levels
  8/9, and default/filtered strategies. Candidates are ranked by actual DEFLATE
  sizes. There is no random choice, clock-dependent cutoff, or embedded image.
- Output contains IHDR, optional PLTE/tRNS, one IDAT and IEND. All PNGs have depth
  8, no interlace, and correct CRCs. No metadata or ancillary chunks are emitted.

The original RGBA fixed-Paeth level-9 candidate is always retained, so this code
cannot produce a larger PNG than the explicitly defined **local proxy** below.
This statement does not establish anything about the official house program.

## Local verification

Run from the repository root (the output directory must be outside this repo):

```
node tests/edge-cases.js
node tests/io.js ../../work/recheck-io
node tests/check.js ../../work/recheck
node tests/check.js ../../work/recheck-stress --stress
node tests/bench.js ../../work/recheck/input ../../work/bench.json
```

`check.js` synthesizes eight 1280×720 RGBA8 stored PNGs, invokes the actual main.ts
process twice with a 60-second timeout per set, independently decodes every output,
compares every byte of RGBA (alpha-zero RGB included), and compares output SHA-256.
It writes per-image sizes/hashes and wall time/CPU/peak RSS to `results.json`.
Fixture creation, proxy encoding and independent verification are outside the
timed child; timed execution includes input/output and all decoding/optimization.

The local proxy is RGBA8 + fixed Paeth + `deflateSync({level:9})` (memory 8,
default strategy), with the same minimal chunks. It is **not** the official
fixed-paeth 1.0.0 source and supplies no official score.

On Windows x64, Node v24.22.1 / zlib 1.3.2.1-motley-285e94b:

| Synthetic screenshots, 8 images | Bytes |
| --- | ---: |
| Input | 29,501,944 |
| Local fixed-Paeth proxy | 622,626 |
| Color-representation search only | 516,692 |
| Added filter/DEFLATE search | 481,673 |
| Added block/history search | 464,054 |

Final savings against the proxy: 158,572 bytes (25.47%). Two complete runs took
19.514 and 19.035 seconds; pixels and SHA-256 matched in all 8 cases. Peak RSS
was 345,812 KiB (337.71 MiB). Native Node 22 / production Linux performance and
its output hashes remain unverified. See the accompanying verification memo and
JSON evidence for the separate stress run.

On eight additional seeded incompressible images of the same dimensions, output
was 16,600,289 bytes against 22,743,950 bytes for the local proxy. Two runs took
40.545 and 39.176 seconds; pixels and bytes matched in all 8 cases. These are also
synthetic data. The local measurements do not guarantee the production time limit.

`edge-cases.js` checks 36 fixtures / 167 representations / 835 filter round trips,
all five legal color types and filters, exact 256/257-color boundaries, single
rows/columns, alpha-zero colors, transparency-key collisions, partial alpha,
deterministic output, and rejection of bad CRCs/truncated input.

## Before any future submission

Read [SUBMISSION_NOTES.md](SUBMISSION_NOTES.md). Obtain the official kit, inspect
the exact input/output mapping and scorer, then measure the official practice set
and fixed-paeth 1.0.0. The public scale is not enough to derive the per-image score.
No official CLI, session bundling, login, registration, upload, public repository,
GitHub operation or push was performed. This repo has no remote or freshness anchor.

License: MIT, Copyright (c) 2026 rapid-harbor-82-9149.
