# Screenshot PNG squeeze

Offline, dependency-free lossless PNG encoder for Node 22.

```
node main.ts input.png output.png
node main.ts input-directory output-directory
```

With no arguments, reads `MAKEFUN_INPUT_DIR` (default `/input`) and writes
`MAKEFUN_OUTPUT_DIR` (default `/output`). Directory mode preserves relative PNG
paths. This path mapping is provisional until checked against the competition kit.

The decoder preserves all RGBA channels, including RGB under fully transparent
pixels. Output is non-interlaced, depth 8, with checksummed PNG chunks.

Preparation only: no entry, upload, publication or push has been performed.
The official kit and practice images have not yet been obtained. In particular,
official protocol conformance and a score above fixed-paeth 1.0.0 are unverified.

License: MIT, Copyright (c) 2026 rapid-harbor-82-9149.
