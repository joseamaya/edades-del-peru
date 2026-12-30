# 0019 · A 20 MB character cap for the captains of the Inca missions

**Status:** Proposed · **Date:** 2026-12-30 · Amends [0017](./0017-dist-budget-close-up-heroes.md)

> The project author asked on 2026-12-30 for the models of Cusi Yupanqui, Túpac Yupanqui and Quizquiz, and had said on
> 2026-12-27 that the size limits may go up as far as the visual quality needs. The figure is the agent's proposal and
> waits for the author, per [`README.md`](./README.md) rule 6. `scripts/check-dist.mjs` currently enforces it.

## Context

The character cap of 0017 was drawn for the eight Ayar siblings and had about 0.5 MB left. The protagonists of
`m5_yahuar_pampa`, `m6_chimu_inca` and `m6b_guerra_civil` were still the shared warrior in a noble's dress. Built for
close-ups like the siblings, they add 3.3 MB and take the rigged characters to 16.85 MB.

Rejected: a 1024 px atlas for them (the face, the llautu's cord and the tocapus are what the close shots show).

## Decision

- Rigged characters: **20 MB** (`CHARACTER_LIMIT`).
- Every other limit is unchanged: the 64 MB total, the kit caps, the 1.5 MB per hero, the entry chunk and the
  file-count guard.

## Consequences

- Room for about two more heroes of this kind; the total then has 4.6 MB left.
- Each captain loads only in his own mission, one figure at a time.

## Revisit

When the character cap or the total next binds.
