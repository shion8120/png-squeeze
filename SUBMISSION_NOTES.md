# Submission readiness

Prepared for **Squeeze screenshots into the smallest PNG, 27 November 2026**:
https://make.fun/bounty/png-squeeze-01-run-20261127

Deadline: 2026-11-29 14:00 JST (2026-11-29T05:00:00Z).

## Checked against the competition kit (2026-11-28)

- I/O: reads `/input/<id>/image.png`, writes `/output/<id>/image.png`
  (`MAKEFUN_INPUT_DIR` / `MAKEFUN_OUTPUT_DIR` locally), as RULES and the starter state.
- Practice score with the kit's scorer: 704,334 (passed 1, answered 8/8);
  house baseline fixed-paeth 1.0.0: 420,399.
- Two runs byte-identical; 26–27 s for the set on 1 CPU; peak about 373 MB.
- Repository well under 1 MiB; MIT LICENSE and `.makefun/owner.json` included.

## Not yet verified

1. Native Node 22 on Linux in the production container (tested on Node v24.22.1,
   Windows). Memory headroom against 512 MB is modest.
2. The official submission checks (registration, freshness, transcript bundle).
   No official kit CLI ran; no remote, push or upload was performed.

Submission/publication/push are deliberately unperformed. 提出は本人の包括承認に
基づき別途実行する。
