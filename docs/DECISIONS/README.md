# Decision record

One decision per file: `NNNN-short-title.md`. Each record states the context, the decision, its
consequences and when to revisit it.

A decision is **not edited** after it is accepted. If it changes, write a new record that cites the old one
and mark the old one `Superseded by NNNN`. Statuses: `Proposed` (waiting for the author), `Accepted`
(immutable), `Provisional` (temporary, with the revert switch named in `Revisit`) and `Superseded by NNNN`.

## Index

| #    | Decision                                                                                                  | Status      |
| ---- | --------------------------------------------------------------------------------------------------------- | ----------- |
| 0001 | [Three.js, Vite and TypeScript](./0001-three-js-vite-typescript.md)                                       | Accepted    |
| 0002 | [Period-locked matches; `Era` is not `HistoricalPeriod`](./0002-period-locked-matches.md)                 | Accepted    |
| 0003 | [Historical certainty and sources](./0003-historical-certainty.md)                                        | Accepted    |
| 0004 | [Procedural-first models with presentation-only rigs](./0004-procedural-first-models.md)                  | Accepted    |
| 0005 | [Blender render provenance gate](./0005-blender-provenance-gate.md)                                       | Accepted    |
| 0006 | [The model-mission standard](./0006-model-mission-standard.md)                                            | Accepted    |
| 0007 | [Local authoring tools, not CI dependencies](./0007-local-authoring-tools.md)                             | Accepted    |
| 0008 | [A 28 MB `dist/` budget for the cinema intros](./0008-dist-budget-28mb.md)                                | Accepted    |
| 0009 | [A 40 MB `dist/` budget for the site kits](./0009-dist-budget-40mb.md)                                    | Accepted    |
| 0010 | [Layer-31 merge sources stay in the shadow-coverage count](./0010-shadow-coverage-sources.md)             | Proposed    |
| 0011 | [Mission fires derive from objective state](./0011-mission-fires.md)                                      | Proposed    |
| 0012 | [Every released mission opens from the campaign menu](./0012-open-mission-selection.md)                   | Provisional |
| 0013 | [A 44 MB `dist/` budget with per-category caps for kits and characters](./0013-dist-budget-characters.md) | Proposed    |
| 0014 | [Vegetation and prop kits get their own `dist/` cap](./0014-dist-budget-vegetation.md)                    | Proposed    |
| 0015 | [A 48 MB `dist/` budget for the sheet heroes of Tambotoco](./0015-dist-budget-48mb.md)                    | Proposed    |
| 0016 | [A 56 MB `dist/` budget for the campaign scenes](./0016-dist-budget-56mb.md)                              | Proposed    |
| 0017 | [A 14 MB character cap for the heroes built for close-ups](./0017-dist-budget-close-up-heroes.md)         | Proposed    |
| 0018 | [A 64 MB `dist/` budget once the eight siblings are built](./0018-dist-budget-64mb.md)                    | Proposed    |
| 0019 | [A 20 MB character cap for the captains of the Inca missions](./0019-dist-budget-inca-captains.md)        | Accepted    |
| 0020 | [A 68 MB `dist/` budget and a 23 MB character cap](./0020-dist-budget-68mb.md)                            | Accepted    |
| 0021 | [A 72 MB `dist/` budget and a 16 MB building-kit cap](./0021-dist-budget-republic-towns.md)               | Proposed    |
| 0022 | [A 76 MB `dist/` budget and a 30 MB character cap](./0022-dist-budget-republic-heroes.md)                 | Accepted    |

## Writing a new record

1. Take the next number; never reuse one.
2. Copy the structure: title, status, date, context, decision, consequences, revisit.
3. State the options that were rejected and why, when that is not obvious.
4. Link the code, tests or documents that implement the decision.
5. Add the row to the index above.
6. Open a PR. The project author accepts or rejects the decision; an agent can propose but not decide.
