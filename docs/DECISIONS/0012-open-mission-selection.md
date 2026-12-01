# 0012 — Every released mission opens from the campaign menu

- **Status:** Provisional
- **Date:** 2026-12-01
- **Context:** `isMissionUnlocked` gated each mission on the previous one being completed, chapter by chapter.
  That gate was a pacing choice, not a technical dependency: every mission defines its own `start` (base, era,
  resources), its objectives, triggers and tutorial, and the only cross-mission state is `peru-campaign`
  (which missions are completed). A fresh profile already opened the first mission of all five chapters, and
  the tutorials teach each control the first time it is needed (`src/campaign/defs/tutorials.ts`), so a player
  who started at any chapter could finish it.

## Decision

`campaignIsReleased` (`src/campaign/defs/campaigns.ts`) is the single release predicate: the build ships at
least one of the campaign's missions and the campaign is not `coming-soon`. It decides which chapters open and
which missions `seriesMissions()` lists; the campaign menu renders each of those released missions with a play
button. `peru-campaign` keeps recording completions for the menu tick and for the recommended next mission
(`nextSeriesMission`); it no longer gates anything. Planned and expansion entries stay unplayable.

The opening is **temporary**: `OPEN_ALL_MISSIONS` in `src/core/release.ts` is the switch. With it off,
`missionGate` restores the per-chapter gate (a chapter opens on its first mission and each later one
after the previous is completed) without a save migration.

## Implementation

- `src/campaign/defs/campaigns.ts` (`campaignIsReleased`, `RELEASED_MISSIONS`) and
  `src/campaign/progress.ts` (`seriesMissions`, `missionGate(progress, missionId, openAll)`,
  `nextSeriesMission`). `src/core/release.ts` holds the `OPEN_ALL_MISSIONS` switch.
- `src/ui/SeriesMenu.ts` renders each released row and keeps the locked row (`🔒`, «Completa X») for the
  switch-off mode; `tests/campaigns.test.ts` pins the twenty released ids, excludes the expansion entries and
  covers both modes; `tests/e2e/campaign.spec.ts` launches m2 and m9 from a fresh profile.
- The `?menu=1&unlock=all` parameter and `CampaignPathActions.unlockAll` are removed: the behaviour is now the
  default, and no other URL parameter or DOM id changed.

## Alternatives rejected

- **Keep the per-chapter gate as the default.** It blocks content the missions do not require, and the menu
  becomes the only thing between a player and a mission; the gate stays available behind `OPEN_ALL_MISSIONS`.
- **A settings toggle for the gate.** It would add a schema bump, UI and tests for a preference no mission
  needs, and the switch already covers the temporary window.

## Consequences

- The campaign path is chronological guidance: the order and the recommended mission stay, but a player can
  start any released mission and can spoil a chapter's ending.
- No save, replay or simulation change: `SAVE_VERSION` and `REPLAY_VERSION` are untouched.
- Dated release snapshots (for example `docs/release/0.2.0-readiness-audit.md`) still describe the old
  per-chapter gate; they are archived and are not edited.

## Revisit

When the playtest window closes, set `OPEN_ALL_MISSIONS = false` and decide whether the per-chapter gate
returns as the product rule; this record only becomes `Accepted` if opening every mission becomes permanent.
If the campaign gains a real narrative gate (a character or state that must carry into the next mission),
record it as mission state, not as a menu gate, and revise this decision.
