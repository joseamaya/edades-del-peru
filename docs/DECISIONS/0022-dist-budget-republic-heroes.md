# 0022 · A 76 MB `dist/` budget and a 30 MB character cap

**Status:** Accepted · **Date:** 2026-12-31 · Amends [0020](./0020-dist-budget-68mb.md) and
[0021](./0021-dist-budget-republic-towns.md)

> The project author asked for the models of Cáceres, Bolognesi, San Martín and Melgar knowing that the character cap had to
> rise, and has said that the package size is not a limit when it buys visual quality. The agent proposed both figures
> and the author accepted them the same day. `scripts/check-dist.mjs` enforces them.

## Context

The four officers on foot weigh about 4 MB together. They take the rigged characters from 22.39 to 26.42 of 23 MB and the
whole `dist/` to 72.67 of 72 MB.

Rejected: a 1024 px atlas for them (the faces, the embroidery and the buttons are what the close shots show).

## Decision

- Whole `dist/`: **76 MB** (`TOTAL_LIMIT`).
- Rigged characters: **30 MB** (`CHARACTER_LIMIT`).
- Every other limit is unchanged: the kit caps, the 1.5 MB per hero, the entry chunk and the file-count guard.

## Consequences

- Room for about three more heroes of this kind under the character cap: the mounted commanders are the ones left.
- A match still loads only its own mission's heroes.

## Revisit

When either cap next binds.
