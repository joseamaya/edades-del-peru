# 0017 · A 14 MB character cap for the heroes built for close-ups

**Status:** Proposed · **Date:** 2026-12-29 · Amends [0013](./0013-dist-budget-characters.md) and
[0015](./0015-dist-budget-48mb.md)

> The project author asked on 2026-12-29 for the Ayar siblings to hold up in close shots and had said on 2026-12-27
> that the size limits may go up as far as the visual quality needs. The figure is the agent's proposal and waits for
> the author, per [`README.md`](./README.md) rule 6. `scripts/check-dist.mjs` currently enforces it.

## Context

Filmed from two metres, the sheet heroes of `m_tambotoco` showed torn seams, a blurred face and a painted tunic. Ayar
Cachi was rebuilt first, then Ayar Manco, Ayar Uchu, Ayar Auca, Mama Ocllo and Mama Huaco
(`docs/art/heroes-from-sheet.md`, section 8). Each went from about 0.6 to 1.0–1.2 MB, which takes the rigged
characters over the **10 MB** cap that 0015 kept on purpose, so that more heroes would be a decision.

Rejected: a 1024 px atlas for these heroes (the face and the weave are what the close shots show), and fewer heroes at
this quality (the six stand side by side in the mission).

## Decision

- Rigged characters: **14 MB** (`CHARACTER_LIMIT`).
- A hero built for close-ups may have up to **40k triangles** and one **2048 px** atlas. The others keep 0013's 15k
  and 1024 px. The per-hero cap of 1.5 MB stays for all.
- The opening of `m_tambotoco` may draw **620k triangles** instead of 500k (`scripts/bench_scene.mjs`): it measures
  584,835 with the eight siblings and the rebuilt hill, with no slower a frame on the integrated GPU.
- Every other limit is unchanged.

## Consequences

- Mama Ipacura and Mama Raua complete the eight siblings within the cap. About 0.4 MB is left: the next close-up hero
  needs a new decision.
- These heroes load only in their own mission (Ayar Manco in every Killke match), one of each at a time.

## Revisit

When the character cap next binds, or if a mission puts many such heroes on screen at once.
