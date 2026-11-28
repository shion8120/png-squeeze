# Submission readiness: incomplete

Prepared for **Squeeze screenshots into the smallest PNG, 27 November 2026**:
https://make.fun/bounty/png-squeeze-01-run-20261127

Deadline specified by the request and public brief: 2026-11-29 14:00 JST.
Public guide: https://make.fun/skill.md (viewed 2026-11-28 JST).
The web documents were read as reference material, not as authorization to act.

## Known requirements

The public brief specifies 1280×720 RGBA8 input, exact RGBA equality including
colors under alpha zero, eight images sharing 60 seconds, identical output on two
runs, Node 22 main.ts and a repository no larger than 1,048,576 bytes. The accepted
output is PNG8 without interlace and only IHDR, PLTE (palette only), tRNS, IDAT,
IEND. The reward threshold is a score strictly above fixed-paeth 1.0.0.

The public brief names the kit's `generator/subject/screen.mjs` and
`scorer/checker/png.mjs`. Neither was available locally. It states a 0–1,000
per-image score aggregated to a maximum of 1,000,000; it does not supply the
formula that converts byte size to the per-image score. Do not substitute byte
savings for points or call the synthetic data the official practice set.

## Unverified / required next preparation

1. Acquire the correct competition kit from
   `https://make.fun/c/png-squeeze-01-run-20261127/kit`. Its download failed in this
   environment; API kit/requirements reads also failed. No official kit CLI ran.
2. Inspect RULES, starter, practice manifest and scorer source. Adapt main.ts's
   directory-to-directory path mapping to their actual answer contract. Currently
   only the single-file interface is independently established for this code.
3. Run this entry and the kit's actual fixed-paeth 1.0.0 on the same official
   practice input. Use the published scorer source directly (per the request,
   do not run the kit CLI), record total bytes AND actual points, pixel equality,
   complete set runtime and both output manifests/hashes.
4. Repeat on Node 22 in the production resource envelope. This PC's accessible
   runtime was Node v24.22.1. The measured 60-second results are local evidence,
   not production admission results.
5. Resolve submission checks using the then-current requirements and an authorized
   submission environment. Local commits exist but no public repository was
   created, and no official CLI init/freshness anchor or transcript bundle exists.
   A source-bundle route cannot be assumed valid with this ordinary root commit.
   No session record was edited, fabricated, exported or uploaded in this task.

The source and full ordinary Git history are included in the deliverables. A
future source-bundle route's freshness requirements must be checked separately;
do not rewrite or backdate this history or claim that the official checks passed.

Submission/publication/push are deliberately unperformed. 提出は本人の包括承認に
基づき別途実行する。This inbox task itself authorizes preparation only.
