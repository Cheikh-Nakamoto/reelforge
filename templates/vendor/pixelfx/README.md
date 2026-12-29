# PixelFX (extract)

Procedural pixel art effects, read by `src/steps/pixel.ts` in Node only: they are drawn into PNG sheets, no code of
theirs reaches the composition.

- Source: https://github.com/patch-gg/pixelfx, commit `5294518ce7c72e48b6100a744596e0acf57f2826`.
- Licence: MIT, see `LICENSE` (Patch; `glint()` in `fx/transitions/_lib.js` is adapted from Hugo Duprez's work, MIT).
- Kept: what `crit-hit`, `confetti`, `diamond-wipe` and `pixel-dissolve` need. Effect files are untouched.
- Changed: `core/index.js` and `core/fx.js` no longer reference the character modules (actor, scene, rig, poses…), which
  are not copied.
- To update: copy the same files from the new commit, redo that cut, change `PIXELFX_COMMIT` in `src/steps/pixel.ts`, run
  `test/pixel.test.ts` and look at the sheets.
