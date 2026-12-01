# 0012 — Every released mission opens from the campaign menu

- **Status:** Proposed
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

## Implementation

- `src/campaign/defs/campaigns.ts` (`campaignIsReleased`, `RELEASED_MISSIONS`) and
  `src/campaign/progress.ts` (`seriesMissions`, `isCampaignUnlocked`, `nextSeriesMission`).
- `src/ui/SeriesMenu.ts` renders every released row; `tests/campaigns.test.ts` pins the twenty released ids and
  excludes the expansion entries; `tests/e2e/campaign.spec.ts` launches m2 and m9 from a fresh profile.
- The `?menu=1&unlock=all` parameter and `CampaignPathActions.unlockAll` are removed: the behaviour is now the
  default, and no other URL parameter or DOM id changed.

## Alternatives rejected

- **Keep the per-chapter gate.** It blocks content the missions do not require, and the menu becomes the only
  thing between a player and a mission.
- **A settings toggle for the gate.** It would add a schema bump, UI and tests for a preference no mission
  needs; the recommendation and the chronological list already provide the guided order.

## Consequences

- The campaign path is chronological guidance: the order and the recommended mission stay, but a player can
  start any released mission and can spoil a chapter's ending.
- No save, replay or simulation change: `SAVE_VERSION` and `REPLAY_VERSION` are untouched.
- Dated release snapshots (for example `docs/release/0.2.0-readiness-audit.md`) still describe the old
  per-chapter gate; they are archived and are not edited.

## Revisit

If the campaign gains a real narrative gate (a character or state that must carry into the next mission),
record it as mission state, not as a menu gate, and revise this decision.
