# 0016 · A 56 MB `dist/` budget for the campaign scenes

**Status:** Proposed · **Date:** 2026-12-28 · Amends [0015](./0015-dist-budget-48mb.md)

> The project author said on 2026-12-27 that the 48 MB total is arbitrary and may go up as far as the visual quality
> needs. The figure is the agent's proposal and waits for the author, per [`README.md`](./README.md) rule 6.
> `scripts/check-dist.mjs` currently enforces it.

## Context

The total bound again on 2026-12-28 at 48.09 MB, with the larger captures of El último bastión in five acts. No category
is near its cap: buildings and sites 11.18 of 12.5 MB, vegetation and props 1.07 of 2.5, characters 8.12 of 10.

## Decision

- The `dist/` total budget is **56 MB** (`TOTAL_LIMIT`).
- Every other limit is unchanged: the kit, character and per-hero caps, the entry chunk and the file-count guard.

## Consequences

- About 8 MB of room for the scenes, ground textures and captures of the remaining campaigns.
- Players still download one match's assets. The frame time on an integrated GPU stays the binding limit for visuals.

## Revisit

When the total next binds.
