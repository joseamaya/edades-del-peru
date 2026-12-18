# 0014 · Vegetation and prop kits get their own `dist/` cap

**Status:** Proposed · **Date:** 2026-12-18 · Amends [0013](./0013-dist-budget-characters.md)

> Proposed on the project author's instruction (2026-12-18: draft a revision of 0013 that gives vegetation its
> own cap); the figures are the agent's proposal and wait for the author, per [`README.md`](./README.md) rule 6.
> 0013 is itself still Proposed: the author can accept both records together, or accept 0013 and reject this one.

## Context

[0013](./0013-dist-budget-characters.md) caps the **architecture kits** at **12.5 MB**: the 12.10 MB that
[0009](./0009-dist-budget-40mb.md) earmarked for site kits, measured on 2026-12-17, plus rounding. The cap is a
snapshot of that day, not a technical limit; like the total, it guards the size of the CI artifact and the itch.io
package, not what a player downloads (kits load per match).

`check-dist` tells a kit from a character by file name: any `*_lod0/1` GLB counts as a kit. That puts every
instanced kit in the architecture cap, also those 0009 and 0013 never sized:

| `dist/` kit GLBs on 2026-12-18 | MB    | Files |
| ------------------------------ | ----- | ----- |
| `architecture/`                | 6.74  | 273   |
| `sites/`                       | 2.29  | 21    |
| `cities/`                      | 1.29  | 2     |
| `scenery/`                     | 1.07  | 16    |
| **Buildings and sites**        | 11.38 | 312   |
| `vegetation/` (Caral, Andes)   | 0.71  | 24    |
| `props/` (Caral)               | 0.20  | 21    |
| **Total under the 0013 cap**   | 12.29 | 357   |

The Caral tree pass (PR #856: three huarango forms and two willows with bark and leaf textures) pushed the total
from 12.10 to 12.29 MB, inside the 0.5 MB of the cap that 0013 names as its revisit point. The next site kit
would fail CI even though no building grew. The two kinds of kit also grow differently:

- **Buildings** grow per converted site (~0.5–1.2 MB each, 0009). The question 0009 and 0013 left open (LOD
  streaming or a third LOD before more sites) is about them.
- **Vegetation and props** grow per **region**, not per site: one pack serves every mission on the coast or in the
  highlands. Caral's pack is 0.50 MB, the highland pack 0.21 MB, Caral's props 0.20 MB. A pack is a few hundred KB
  and a handful of regions remain (north and south coast, the highland cities, the selva), so they need a small,
  separate allowance, not the buildings' room.

Rejected options:

- **Keep one kit cap and raise it.** It hides the vegetation in the buildings' number, and it is the silent raise
  that 0009 and 0013 rule out.
- **Keep one cap and keep trimming the trees.** The WebP pass already saved 0.53 MB with no visible loss; the next
  cut would take the forms or the bark, which are the point of the pass.
- **Classify by a name prefix.** Vegetation, props and buildings share site prefixes (`caral_huarango_lod0`,
  `caral_barrel_lod0`, `caral_pyramid_mayor_lod0`), so a prefix cannot tell them apart.

## Decision

- The 0013 **kit** cap becomes two caps:
  - **Buildings and sites** (GLBs from `src/assets/architecture`, `sites`, `cities`, `scenery`): **≤ 12.5 MB**, the
    0013 figure, which now holds only what it was sized for (11.38 MB today). The next site kit that does not fit
    still needs the LOD-streaming or third-LOD record that 0009 and 0013 ask for.
  - **Vegetation and props** (GLBs from `src/assets/vegetation` and `props`): **≤ 2.5 MB**, today's 0.91 MB plus
    room for three or four regional packs.
- `check-dist` assigns each kit GLB in `dist/` to the `src/assets/` folder its file name comes from. A kit GLB with
  no source, or whose name exists in folders of both caps, fails the check.
- A vegetation or prop pack ships its textures compressed (WebP; the far LOD at half resolution) and records its
  bytes in its export manifest, as the Caral trees do (`scripts/blender/build_caral_vegetation_kit.py`).
- The total (**44 MB**), the character cap, the hero cap and the file-count guard of 0013 are unchanged.

## Consequences

- The Caral trees no longer count against the room for buildings: the buildings cap has 1.12 MB left, the
  vegetation and props cap 1.59 MB.
- A new regional vegetation pack (coast, highland cities, selva) can ship without an offset in the building kits,
  and a new site kit is judged on its own size.
- The total binds as before: 41.83 MB of 44 MB today.
- 0009's open question stays open, now for the buildings alone and without noise from other kits.

## Revisit

Revisit when either cap is within 0.5 MB of its limit, or when a kit category appears that fits neither (fauna
kits with LODs, decor). Raising a cap needs a new record that states what the new room is for.

## References

- [`0009`](./0009-dist-budget-40mb.md), [`0013`](./0013-dist-budget-characters.md)
- `scripts/check-dist.mjs`
- `src/rendering/vegetationKit.ts`, `scripts/blender/build_caral_vegetation_kit.py`
- PR #856 (the Caral tree forms)
