# 0013 · A 44 MB `dist/` budget with per-category caps for kits and characters

**Status:** Proposed · **Date:** 2026-12-17 · Amends [0009](./0009-dist-budget-40mb.md)

> Proposed on the project author's instruction (2026-12-17: draft an ADR that gives heroes and characters
> their own budget); the figures are the agent's proposal and wait for the author, per
> [`README.md`](./README.md) rule 6.
>
> `scripts/check-dist.mjs` currently enforces these proposed limits. That implementation state is not formal
> acceptance; the status remains Proposed until the project author decides.

## Context

[0009](./0009-dist-budget-40mb.md) raised the `dist/` total to 40 MB and earmarked the 12 added MB for Blender
architecture kits. Other new art "still needs its own ledger with offsets". Two things have happened since:

- **The kits used their allotment.** On 2026-12-17 the kit GLBs (`*_lod0/1`) in `dist/` add up to **12.10 MB**
  across 350 files, which is the revisit point 0009 named ("when the converted sites approach 40 MB … the option
  is LOD streaming or a third LOD, not another silent raise").
- **Characters grew with no category of their own.** Rigged character GLBs now take **4.47 MB** (13 files):
  `human_base` 2.44, `manco_capac_hero` 1.07, mounts/siege/vehicle rigs 0.68 and fauna 0.29. None of them has a
  byte ledger, so nothing told the next hero how much room was left.

`dist/` is now **39.06 MB**, 0.94 MB under the limit. A per-mission hero at the quality of `manco_capac_hero`
(~1–1.5 MB with a normal map) no longer fits: the first one fails every CI job that builds the site, and the
only way through would be to strip its relief and triangles until it does.

The limit still guards nothing a player feels. Models and kits load per match (`modelAssetIdsForMatch`,
`ArchitectureCity`). The first-play payload is 2.19 MB gzip, held by its own 600 KB loader limit (3 KB today).
The external limits are those of the hosts. itch.io's HTML5 uploads allow
[500 MB extracted and 1,000 files](https://itch.io/docs/creators/html5). GitHub Pages is not close to binding.
`dist/` uses 8 % of itch's size limit but **670 of its 1,000 files**, so the file count is the nearer external
wall, and nothing checks it today.

Rejected options:

- **Keep 40 MB and keep trimming.** Every hero would pay in visible detail (relief, silhouette) for a limit with
  no player-facing meaning, and the trims are one-off. The 0.94 MB left does not fit a single hero at full quality.
- **Raise the total only (for example to 44 MB) with no categories.** The kits or the characters could eat the
  new room, and the 0009 revisit for kits would be skipped silently, which 0009 rules out.
- **Exempt lazy assets from the budget.** It reads cleanly, but the CI artifact and the itch package would then
  have no bound until the 500 MB / 1,000-file wall.

## Decision

- The `dist/` total budget is **44 MB** (`scripts/check-dist.mjs`, `TOTAL_LIMIT`). The entry chunk budget is
  unchanged (**< 600 KB gzip**); the first-play payload stays informational.
- `check-dist` also enforces two **category caps**, so neither can take the other's room:
  - **Architecture kits** (`*_lod0-*.glb`, `*_lod1-*.glb`): **≤ 12.5 MB**, today's 12.10 MB plus rounding. The next
    kit that does not fit needs the LOD-streaming or third-LOD ADR that 0009 asked for, not a larger cap.
  - **Rigged characters** (every other `*.glb` in `dist/`: humanoid rigs, heroes, mounts, fauna): **≤ 10 MB**,
    today's 4.47 MB plus room for three or four heroes.
- One **hero GLB** is at most **1.5 MB**, ≤ 15k triangles and one ≤ 1024 px colour atlas plus an optional
  ≤ 1024 px normal map.
- Every character GLB gets a byte ledger in `PROVENANCE.md`: bytes, triangles, textures and clips, its source
  (author, tool and licence, so the right to ship it is on record) and the script that builds it.
- `check-dist` warns when `dist/` passes **900 files**, 90 % of itch.io's 1,000-file limit. It fails at
  **950 files**, so the package can still be uploaded.

## Consequences

- New mission heroes can ship with a normal map and their full silhouette, without offsets elsewhere.
- About 4.9 MB of total headroom: up to 5.5 MB in the character cap and 0.4 MB in the kit cap (the total, not the
  caps, binds first). Other new art (cinema stills, textures, audio) keeps 0008's rule: its own ledger with
  offsets.
- The itch package grows to at most 44 MB, still under 10 % of its limit. Players still download one match's
  assets, not the catalogue.
- The kit conversions that remain (0009 listed seventeen procedural sites) are blocked until the LOD-streaming /
  third-LOD decision is written. That makes the open question from 0009 explicit instead of leaving it to the
  next failing CI run.
- `check-dist` classifies GLBs by name: a kit piece is `*_lod0/1`, any other GLB is a character. A future GLB
  category (props, decor) needs its own pattern and cap in a new record.

## Revisit

Revisit when either category cap is within 0.5 MB of its limit, when `dist/` passes 900 files, or if itch.io or
GitHub Pages change their limits. Raising a cap needs a new record that states what the new room is for.

## References

- [`0008`](./0008-dist-budget-28mb.md), [`0009`](./0009-dist-budget-40mb.md)
- `scripts/check-dist.mjs`
- `src/model/defs/modelAssets.ts` (`modelAssetIdsForMatch`: per-match model loading)
- `PROVENANCE.md` (character ledgers)
- [itch.io: Uploading HTML5 games](https://itch.io/docs/creators/html5)
