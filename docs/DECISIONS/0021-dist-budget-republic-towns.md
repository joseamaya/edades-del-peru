# 0021 · A 72 MB `dist/` budget and a 16 MB building-kit cap

**Status:** Proposed · **Date:** 2026-12-31 · Amends [0020](./0020-dist-budget-68mb.md) and
[0014](./0014-landscape-kit-budget.md)

> The project author has said that the package size is not a limit when it buys visual quality, and accepted the republic
> towns knowing the cap would rise. The agent chose the figures. `scripts/check-dist.mjs` enforces them.

## Context

The streets, San Marcos, the customs house, the works of sacks and the valley houses of the Mantaro take the building and
site kits to 13.70 of 13.5 MB and the whole `dist/` to 68.55 of 68 MB.

## Decision

- Whole `dist/`: **72 MB** (`TOTAL_LIMIT`).
- Building and site kits: **16 MB** (`KIT_LIMIT`).
- Every other limit is unchanged.

## Consequences

- A match still loads only its own kits.
- Frame time is what binds: the battles of Arica and Breña cost about 1.5–5 ms more per frame at high quality on an Intel
  integrated GPU (p50 20–21 ms against 18–19, and 25–28 ms against 23–24).

## Revisit

When either cap next binds.
