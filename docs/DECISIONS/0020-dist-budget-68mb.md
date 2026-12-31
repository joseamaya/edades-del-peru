# 0020 · A 68 MB `dist/` budget and a 23 MB character cap

**Status:** Accepted · **Date:** 2026-12-30 · Amends [0018](./0018-dist-budget-64mb.md) and
[0019](./0019-dist-budget-inca-captains.md)

> The project author asked on 2026-12-30 for the models of Túpac Amaru I and Chalcuchímac. The agent proposed both
> figures and the author accepted them the same day. `scripts/check-dist.mjs` enforces them.

## Context

With Micaela Bastidas and Curi Paucar in, the rigged characters stand at 18.98 of 20 MB and the whole `dist/` at 62.59 of
64 MB. The two new heroes add about 2.3 MB and pass the character cap and the total.

Rejected: a 1024 px atlas for them (the face, the fringe of the crown and the tocapus are what the close shots show).

## Decision

- Whole `dist/`: **68 MB** (`TOTAL_LIMIT`).
- Rigged characters: **23 MB** (`CHARACTER_LIMIT`).
- Every other limit is unchanged: the kit caps, the 1.5 MB per hero, the entry chunk and the file-count guard.

## Consequences

- Room for about one more hero of this kind under the character cap.
- A match still loads only its own mission's heroes.

## Revisit

When the character cap or the total next binds.
