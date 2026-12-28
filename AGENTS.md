# AGENTS.md

"Edades del Perú" — an Age of Empires II-style RTS through Peru's history (Caral to the present), built with
Three.js + Vite + TypeScript. Player-facing docs are in [`README.md`](./README.md); contribution workflow in
[`CONTRIBUTING.md`](./CONTRIBUTING.md); deep subsystem notes and code traps in
[`docs/development.md`](./docs/development.md).

Design intent lives in [`docs/GDD.md`](./docs/GDD.md); closed technical decisions are recorded in
[`docs/DECISIONS/`](./docs/DECISIONS/README.md); the full documentation map is
[`docs/README.md`](./docs/README.md). Read the map before adding or moving a document, and update the living
document in the same PR as the behaviour it describes.

## Commands

Package manager **Yarn 1** (`yarn.lock` exists — never create a `package-lock.json`). Node >= 20.19 (CI uses 22).

- `yarn dev` — Vite at http://localhost:5173
- `yarn build` — `tsc --noEmit && vite build && node scripts/check-dist.mjs` (dist + size budget)
- `yarn typecheck` / `yarn lint` — `tsc --noEmit` / ESLint (also `yarn format` / `yarn format:check` for Prettier)
- `yarn test` — Vitest. Single file: `yarn test tests/rng.test.ts`; by name: `yarn test -t "…"`
- `yarn verify:fast` — quick gate (`typecheck + lint + format:check + test + build`, ~10 s)
- `yarn test:e2e` — full Playwright suite; `yarn test:e2e:smoke` — `@smoke` subset for PRs
  (CI shards it 2×); `yarn test:e2e:fast` — quick project, run in six shards on `main` (excludes the heavy
  AI/campaign-completable/campaign-playtest/Caral scenario-visual/settlement/save specs);
  `yarn test:e2e:slow` — those heavy specs (nightly).
  `PW_WORKERS=N` overrides workers.
- `yarn shot <name> --seed=777 --wait=8000` — screenshot into `review/`
- `yarn art:pilot [--tag=before|after] [--quality=neutral|final] [--sizes=…] [--views=…]` — Tambotoco
  art-direction before/after captures (seed 777, site `fundada`, HUD hidden) into `review/`
- `yarn record --mission=m_tambotoco --mode=clip` — simulated gameplay recording (MP4 + JSON in
  `review/`; `--mode=full` plays the whole mission with real orders and no cheats)
- `yarn video <trailer|episodio|todo|lista> --mission=m1_caral|all [--format=16x9|9x16|all] [--gpu]` — the video
  environment: per-mission trailers and educational episodes (guiones in `video/episodios/`, finished MP4s in
  the gitignored `video/out/`, frames deleted after each cut); see `video/README.md`
- `yarn trailer:mission --mission=m1_caral [--format=16x9|9x16] [--gpu]` — per-mission trailer (frames,
  cue and MP4 in `review/`); `yarn trailer:missions` does all 20; see `docs/design/mission-trailers.md`
- `yarn trailer:sheets [--only=…] [--from-git]` — rebuild the poster/opening sheets in
  `docs/media/mission-trailers/`; `--from-git` also films a before/after pair, the before side in a
  temporary worktree
- `yarn evidence` — list the captures a branch needs, as a PR-ready markdown block (warn-only)
- `yarn qa:checklist [--mission=ID]` — generate the human playtest checklist from the mission defs into `review/`
- `yarn audit:campaigns` — full m1–m9 briefing/tutorial/layout/victory audit into `review/audit/`
- `yarn sim [--seeds=…] [--max=…] [--difficulty=…]` — headless AI-vs-AI match runner (AI regression baseline)
- `yarn bench:check` — rig/fauna/mounted/siege/tank/vehicle/mixed structural budgets (`--assert`); SwiftShader is not a GPU benchmark
- `yarn bench:site-views` — real-GPU site-view pass (1280×800/1600×900, structural counts + shipped frames) into `review/site-views/`
- `yarn art:blender` — ingest the in-repo Blender renders into WebP + manifest (`--dry-run`, `--only=…`, `--force`)
- `HERO_SHEET=… yarn models:hero-sheet <hero_id>` — build a campaign hero's GLB from a reference sheet (config in `scripts/blender/heroes/`; method in `docs/art/heroes-from-sheet.md`)
- `yarn art:models` — meshopt-compress the committed GLBs in place (`--only=…`, `--dry-run`, `--force`)
- `yarn art:textures` — re-encode material PBR WebPs (`--only=…`, `--dry-run`, `--force`); `--terrain` downloads/verifies the CC0 terrain sources and packs `_albedo`/`_surface` (`--only=…`, `--dry-run`, `--check`)
- `yarn skirts` — regenerate the city fabric around the authored plazas (`src/model/defs/citySkirts.ts`)
  from `scripts/city_skirts.ts`; `tests/city-skirts.test.ts` fails when the committed file drifts
- `yarn dist:check` — verify `dist/` (<56 MB with building-kit, vegetation/prop-kit, character and per-hero caps and a file-count guard, ADRs 0013, 0014, 0015 and 0016) and the entry chunk (<600 KB gzip)
- `yarn art:validate` — validate the Blender render manifest/assets; `yarn art:review` — human review gate

Everything runs through `package.json`; there is no `npm test`. The CI gate, in order, is
`yarn typecheck && yarn lint && yarn format:check && yarn test && yarn build`, and the repo is kept at
**0 lint warnings** and Prettier-clean.
CI runs that `build` job on every PR, the `@smoke` E2E subset on PRs and the full E2E suite on `main`
(docs-only PRs — Markdown outside `docs/historia/` — run the E2E workflow as a fast no-op so the required
checks still report success). CI must be green, but merging also requires the review and explicit approval
described below.

## Authoring tools (Blender and GIMP)

- Sources live in `art-src/blender`, `art-src/gimp` and `art-src/textures` (terrain source scans); `.blend`/`.xcf` are Git LFS.
- Blender 5.3.0 is driven by `mcp-for-blender` on `localhost:9876` with safe mode; GIMP 3.2.6
  by `gimp3-mcp` on `localhost:9877`. Both are local authoring tools, **not** CI dependencies.
- MCP client config is **project-scoped** in this repo's `opencode.json` (gitignored); do not add
  Blender/GIMP to the global opencode config. The tracked reference is
  `docs/design/opencode.authoring.example.json`. Setup, ports, skills and troubleshooting are in
  [`docs/design/authoring-tools.md`](./docs/design/authoring-tools.md).
- Install only **one** GIMP MCP (`gimp3-mcp`, port 9877). A second bridge such as
  `gimp-agent-mcp` conflicts on the same port.
- Blender MCP requires Blender open + **N → MCP for Blender → Start MCP Server**. GIMP MCP
  requires GIMP open + **Tools → MCP → Start MCP Server**.
- Use `blender-game-assets` and `gimp-game-graphics` for project-specific conventions. The
  generic Blender recipes use legacy tool names; map them per `docs/design/authoring-tools.md`.

## Branches, PRs and review

- **Never commit directly to `main`.** Create a descriptive branch (`feat/…`, `fix/…`, `docs/…`), make the
  changes there and open a PR.
- **A change the player can see is not done until it was captured.** `yarn evidence` lists the captures the
  diff needs; attach the PNG to the PR and keep the command that produced it. `review/` is gitignored, so a
  path alone is not evidence — a docs/tests-only diff says "no visible change, because …" instead.
- **Run the `code-review` skill before merging** (standards + spec/issue axes). If the skill is unavailable,
  perform an equivalent independent review of the diff.
- **Fix the review findings, rerun the tests/CI, then merge.** The user has explicitly authorized this
  review → fix → merge loop for agent-driven work; do not wait for a separate merge approval unless they
  revoke that instruction. Never merge with unresolved review findings, failing CI or an unclear spec.
- **Do not self-merge outside that authorized loop**, and do not enable auto-merge.
- If work accidentally starts on `main`, move it to a branch before the first commit.

## Conventions

- **Language split**: code (identifiers, comments, docs) is **English**; only the text shown to the player
  (HUD, menus, narrative) and `docs/historia/**` stay **Spanish**. Player-facing UI copy lives in
  `src/i18n/es.ts` behind `t()`; historical proper nouns (civs, mission ids, place names) are data — never
  translate them.
- Strict TS (`strict`, ES2022, `moduleResolution: bundler`). No comments unless they add context the code
  cannot express. Prettier (single quotes, 120 cols) over `src/**/*.ts`, `scripts/**/*.{mjs,ts}`, `tests/**/*.ts`
  and `*.config.{ts,js}`.
- Prefer the data-driven defs (`src/model/defs/*`) and existing `src/util/*` over new constants. Type `EventBus`
  events in `GameEvents` (`src/core/types.ts`).
- Keep DOM ids, URL params and `localStorage` keys (`peru-settings`, `peru-campaign`) stable, even if Spanish.
- Import Three addons as `three/addons/...` (not `three/examples/jsm/...`).

## Domain invariants (not obvious from names)

- **`Era` (0-5) is the internal tech level; `HistoricalPeriod` (0-9) is the match's historical period.** Matches
  are **locked by period**: `period` fixes `startingEra` and disables era advancement. Do not conflate them.
- Only **coetaneous** civilizations may face each other (`civsForPeriod`).
- **History must not be invented**: no invented names, dates or battles; cite a source from `docs/historia/`.
  Chronology constraint for models/units: **no firearms, horses, vehicles or engines before 1532**, and no
  sci-fi in any era (outfit spec: `docs/historia/atuendos.md`).
- **Blender renders are provenance-gated**: `src/art/manifest.json` is the source of truth, new renders start
  `reviewed: false`, the game shows only reviewed renders (`?art=all` previews drafts), and a render is never
  presented as a historical photograph. `.blend`/`.xcf` sources are in Git LFS and the final PNG hash must be
  updated when GIMP retouches a render. See `docs/design/blender-art.md` and
  `docs/design/authoring-tools.md`.

## Debug harness

- `window.game` and `window.THREE` are exposed; the app opens the menu, so use `?play=1` (plus `?seed=`, `?fog=0`,
  `?low=1`, `?speed=`, `?era=N`, `?period=N`, `?mission=ID`, `?intro=0`, `?cine=1`, `?rig=1`, `?art=all`) to
  enter a match directly. `?city=caral` mounts the standalone Blender GLB showcase
  (`window.__cityDemo`); `?scenery=caral` mounts the modular Pyramid Mayor showcase and
  `?scenery=caral-anfiteatro` the Anfiteatro showcase (`window.__sceneryDemo`) instead of booting a match. `?rig=1` mounts the rigged-model demo
  (`window.__rigDemo`, `window.__modelAssets`). `?probe=1` mounts a blank page that exposes `window.__createHeadlessGame` for parity tests; `?replay=1` plays
  the stored replay (`localStorage['peru-replay']`) and `?noloop=1` skips auto-starting the loop (tests drive fixed
  steps). Every released mission opens from the campaign menu (`seriesMissions`
  in `src/campaign/progress.ts`; `OPEN_ALL_MISSIONS` in `src/core/release.ts` is the temporary switch that
  restores the per-chapter gate); the path only recommends the next one and planned entries stay unplayable.
- `yarn shot` and the scripts write generated PNG/JSON to `review/` (gitignored) — never edit those by hand.

## See also

[`README.md`](./README.md) · [`CONTRIBUTING.md`](./CONTRIBUTING.md) · [`docs/README.md`](./docs/README.md) ·
[`docs/GDD.md`](./docs/GDD.md) · [`docs/DECISIONS/`](./docs/DECISIONS/README.md) ·
[`docs/plan/ROADMAP.md`](./docs/plan/ROADMAP.md) · [`docs/development.md`](./docs/development.md) ·
[`docs/historia/`](./docs/historia/) · [`PROVENANCE.md`](./PROVENANCE.md) ·
[`docs/design/authoring-tools.md`](./docs/design/authoring-tools.md)
