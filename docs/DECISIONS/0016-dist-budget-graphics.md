# 0016 · A 56 MB `dist/` budget for the graphics stages

**Status:** Proposed · **Date:** 2026-12-28 · Amends [0015](./0015-dist-budget-48mb.md)

> Proposed on the project author's instruction (December 2026: the 48 MB limit is arbitrary and may go up as far
> as the improvement needs); the figure is the agent's proposal and waits for the author, per
> [`README.md`](./README.md) rule 6.

## Context

The graphics work goes campaign by campaign, pre-Inca missions first (light and roofs, ground, walls, then people).
The walls of Caral, Chavín, Moche and Wari add five small procedural sets and take the total to **48.20 MB**. The
next stages will need more textures.

## Decision

- The `dist/` total budget is **56 MB** (`scripts/check-dist.mjs`, `TOTAL_LIMIT`).
- The entry chunk, the kit caps, the character cap, the per-hero cap and the file-count guard are unchanged.

## Consequences

- About 7.8 MB are left for the remaining stages. Frame time stays the binding limit for visual work.
- The itch package stays far below its own limit, and a player still downloads one match's assets.

## Revisit

When the 56 MB total binds.
