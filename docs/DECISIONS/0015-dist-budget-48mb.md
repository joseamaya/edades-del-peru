# 0015 · A 48 MB `dist/` budget for the sheet heroes of Tambotoco

**Status:** Proposed · **Date:** 2026-12-21 · Amends [0013](./0013-dist-budget-characters.md)

> Proposed on the project author's instruction (2026-12-21: raise the limit rather than halve the heroes'
> textures); the figure is the agent's proposal and waits for the author, per [`README.md`](./README.md) rule 6.
> 0013 and [0014](./0014-dist-budget-vegetation.md) are themselves still Proposed.
>
> `scripts/check-dist.mjs` currently enforces this proposed total. That implementation state is not formal
> acceptance.

## Context

[0013](./0013-dist-budget-characters.md) set the total at **44 MB** with about 4.9 MB of headroom and a
**10 MB** cap for rigged characters, sized for three or four heroes. Since then the terrain and site work of
the campaigns took most of the total's headroom, and the heroes built from reference sheets
(`docs/art/heroes-from-sheet.md`) reached five:

| `dist/` on 2026-12-21, with Mama Huaco and Mama Ocllo | MB    | Limit |
| ----------------------------------------------------- | ----- | ----- |
| Total                                                 | 43.84 | 44    |
| Rigged characters (17 files, five sheet heroes)       | 6.40  | 10    |
| Building and site kits                                | 11.38 | 12.5  |
| Vegetation and prop kits                              | 1.07  | 2.5   |

The other five Ayar of `m_tambotoco` (Mama Ipacura, Mama Raua, Ayar Cachi, Ayar Uchu, Ayar Auca) are next. A
sheet hero is about 0.62 MB (one 1024 px JPEG atlas, 8–10k triangles), so they need about 3.1 MB: they fit the
character cap (9.5 of 10 MB) but not the total, which has 0.16 MB left.

Options considered:

- **Halve the sheet heroes' atlases (512 px).** Frees about half of each hero and reads the same at the
  strategic zoom, but the close-ups of the briefing and the videos lose the face and the weave. The author chose
  not to.
- **Raise the total only as far as the five heroes need (47 MB).** The next asset of any kind fails CI again.
- **Raise the character cap too.** Not needed: the five fit under 10 MB, and the cap should keep binding so a
  sixth batch of heroes is a decision, not a drift.

## Decision

- The `dist/` total budget is **48 MB** (`scripts/check-dist.mjs`, `TOTAL_LIMIT`).
- Everything else in 0013 and 0014 is unchanged: the entry chunk (**< 600 KB gzip**), the kit caps (12.5 MB and
  2.5 MB), the character cap (**10 MB**), the per-hero cap (1.5 MB, ≤ 15k triangles, one ≤ 1024 px atlas) and
  the file-count guard.

## Consequences

- The five remaining Ayar can ship at the quality of Ayar Manco, with about 1 MB of the total left after them.
- The character cap becomes the binding limit for heroes: after the Ayar it has about 0.5 MB, so the next hero
  batch (the candidates in section 7 of the guide) needs either smaller heroes or a record that revisits the cap.
- The itch package grows to at most 48 MB, under 10 % of its limit. Players still download one match's assets:
  a mission's heroes load only in that mission (`MISSION_HERO_RIGS`).

## Revisit

When the character cap or the 48 MB total next binds. A third raise of the total for characters should come with
a size reduction for sheet heroes (a shared atlas resolution policy), not only a larger number.
