# 0018 · A 64 MB `dist/` budget once the eight siblings are built

**Status:** Proposed · **Date:** 2026-12-29 · Amends [0016](./0016-dist-budget-56mb.md)

> The project author said on 2026-12-27 that the total is arbitrary and may go up as far as the visual quality needs.
> The figure is the agent's proposal and waits for the author, per [`README.md`](./README.md) rule 6.
> `scripts/check-dist.mjs` currently enforces it.

## Context

The total bound on 2026-12-29 at 56.03 MB, when Mama Ipacura and Mama Raua added 2.4 MB. No category is over its cap:
buildings and sites 11.79 of 12.5 MB, vegetation and props 1.07 of 2.5, characters 13.51 of 14.

Rejected: cutting the two heroines' atlas or their triangles to save 0.03 MB, which the next change would spend.

## Decision

- The `dist/` total budget is **64 MB** (`TOTAL_LIMIT`).
- Every other limit is unchanged: the kit, character and per-hero caps, the entry chunk and the file-count guard.

## Consequences

- About 8 MB of room, the same margin 0016 left.
- Players still download one match's assets. The frame time on an integrated GPU stays the binding limit for visuals.

## Revisit

When the total next binds.
