# Per-mission trailers

**Status:** Living.

One 15-30 s cinematic trailer per campaign mission, captured offline from the real game and cut with the
visual language of the 60 s saga trailer (`scripts/trailer60.json`): a title card over the opening shot, one
gameplay beat with the HUD, and the standard end card over the closing shot.

The result is an in-engine recreation of the game, never a historical film: the same rule as every other
capture in this repo. Mission titles, places and heroes come from the mission definitions; nothing is
invented for the trailer.

## Commands

The everyday entry point is `yarn video trailer --mission=<id>` (see `video/README.md`): it runs the three
steps below into `video/out/trailers/<format>/` and deletes the frames once the MP4 is cut. The scripts below
remain the building blocks, and the educational episodes reuse them.

```bash
# One mission: capture, cue and cut, 16:9 or 9:16 (output under review/mission-trailers-<format>/).
yarn trailer:mission --mission=m1_caral --format=16x9 --gpu
yarn trailer:mission --mission=m1_caral --format=9x16 --gpu

# Every mission in the plan.
yarn trailer:missions --format=16x9 --gpu

# The three steps separately.
yarn trailer:capture --mission=m1_caral --gpu
yarn trailer:music --mission=m1_caral --out=review/mission-trailers-16x9/m1_caral-music.wav
yarn trailer:cut --mission=m1_caral --format=16x9

# Staging check: three frames per shot instead of the full sequence.
node scripts/mission_trailer.mjs --mission=m1_caral --preview=3 --gpu
```

`--preview=N` films only N frames per shot, `--only=apertura,cierre` filters shots (forwarded to the
capture) and `--mission=a,b` filters missions; `yarn trailer:mission` requires at least one `--mission`,
while `yarn trailer:missions` runs all 20. Output defaults to `review/mission-trailers-<format>/` (the
`--dir`/`--out` flags override it), which is gitignored; publishing is a manual step and the MP4s are never
part of `dist/`. Next to each MP4, `<mission>-cover.jpg` is a frame under its title card, ready for a video
thumbnail.

## Pieces

| File | Role |
| --- | --- |
| `scripts/mission-trailers.json` | The plan: 20 missions, each with its metadata and 3-5 shots |
| `scripts/mission_trailer.mjs` | Offline capture: a browser context per shot, frames as `<shot>/00000.jpg` |
| `scripts/mission_trailer_music.py` | A synthesised cue timed from the plan (`trailer_music_lib.py`) |
| `scripts/mission_trailer_edit.mjs` | Cut, grade, title card, end card, mux (`trailer_edit_lib.mjs`) |
| `scripts/mission_trailers_all.mjs` | Capture → music → cut for every mission in one command |
| `scripts/mission_trailers_plan.mjs` | Shared plan load, format target and cut timeline |
| `scripts/trailer_stages.mjs` | Staging blocks shared with the 60 s trailer, reusable by `preset` |
| `scripts/trailer_capture_lib.mjs` | `stageShot` / `filmShot`: the virtual clock, staging and camera |

The 60 s saga trailer (`scripts/trailer60*`) shares these modules; the per-mission trailers and the 60 s
trailer must not drift apart. The one-off local trailer experiments that used to live beside them are gone.

## The plan

```jsonc
{
  "fps": 30,
  "end": { "seconds": 5, "title": "EDADES DEL PERÚ", "…": "…" },
  "missions": {
    "m1_caral": {
      "number": 1,
      "act": "CULTURAS PREINCAS",
      "title": "La Ciudad Sagrada",
      "place": "Caral · c. 3000–1800 a.C.",
      "hero": "",
      "shots": [
        { "name": "apertura", "seconds": 5.5, "anchor": "site", "camera": { "…": "…" } },
        { "name": "juego", "preset": "caral", "seconds": 6 }
      ]
    }
  }
}
```

The shot `name` is also the `--only` filter and the directory the frames land in
(`review/mission-trailers-<format>/<mission>/<name>/`), so it stays lowercase ASCII (Tambotoco's herd beat
is `rebano`, not `rebaño`).

A shot is either a staged block reused by `preset` (see `trailer_stages.mjs`) with per-mission overrides, or
a block authored in the plan. Every field of the 60 s staging is available: `time`, `rows`, `hero`,
`follow`, `build`, `phases`, `fires`, `missionFires`, `eye`/`look`, `rts`, `hud`, `clearLens`, `warmup`.
`fauna: true` keeps the ambient fauna visible for a shot. The capture hides rings, markers and animals on
every non-HUD shot so a wandering animal cannot cross a staged beat; the HUD gameplay shot shows the live
game, fauna included, and the shots that are about the animals opt back in.

### Anchors

Coordinates rot when a site moves, so the plan prefers live anchors:

- `anchor`: `site`, `kit`, `opening`, `base`, `hero`, `canal`, `departure` or `objective` on the shot itself,
  with `camera.from/to = { dist, height, azimuth, dx, dz }` orbits around that point (and optional `lookDx`,
  `lookDz`, `lookHeight`). `site` resolves to `siteCenter`, then the layout's site focus, then the player
  centre; `kit` uses the authored kit anchor (`siteAnchor`), for sites whose mission focus sits off the
  built city (Miraflores); `canal` and `departure` resolve the live canal and departure points, and
  `objective` the beat's own goal (its ring centre, the canal gate, or the city).
- `rts.anchor`: the same anchors for the game's own camera; `dx/dz` and `toDx/toDz` offset it.
- `rows[].anchor`: spawn a unit block relative to an anchor (`dx/dz`), heading `toDx/toDz`.

Fixed `eye`/`look` pairs remain available for hand-tuned shots (the Caral valley, for example).

## Showcase cut (every objective)

A second plan, `scripts/mission-showcases.json`, cuts a longer vertical piece (about a minute) that
shows every objective of a mission, one short beat each, captioned with the goal and grouped by act.
It reuses the same capture, music and edit scripts through `--plan`:

```bash
node scripts/mission_trailer.mjs --mission=m1_caral --format=9x16 --plan=scripts/mission-showcases.json [--preview=3] [--only=a3-feria]
python3 scripts/mission_trailer_music.py --mission=m1_caral --plan=scripts/mission-showcases.json --out=review/mission-trailers-9x16/m1_caral-music.wav
node scripts/mission_trailer_edit.mjs --mission=m1_caral --format=9x16 --plan=scripts/mission-showcases.json
```

A showcase beat stages the mission state instead of playing to it:

- `objectives.through`: every objective before this one in the mission order is marked completed and
  this one is open (the same state jump the e2e playthrough uses, without firing triggers or waves).
- `anchor: "objective"` resolves the beat's own goal (its ring centre, the canal gate, or the city),
  and `canal`, `departure` resolve the live canal and departure points. `canal: "open"` opens the gate
  and `stock` fills the store for a staged construction.
- `caption` is the beat's line and `act` names its act: the edit draws the act card on the first shot
  of each act and the caption at the foot of the frame.
- A row's `order: "gather"` works the nearest source of its `gather` kind (a resource node such as
  `fishing`, `tree` or `mine`, or a building such as `farm`), so the beat shows the trade instead of a
  walk; `warmup` lets the crew reach the source before the first filmed frame.
- `"music": "calm"` in the plan asks the cue for the long cut: the pad carries the picture, a hit
  lands only when the act turns and the pulse is a slow heartbeat.

`tests/mission-showcases.test.ts` enforces that every objective of the mission appears exactly once,
in the mission's own order, with a camera and a caption. The standard plan's 3-5 shots / 15-30 s
contract does not apply to the showcase plan.

## Director's cut

`scripts/mission-cuts.json` is the short vertical cut (8-14 shots of 3 s or more, 40-60 s) that sells
the game instead of listing objectives. It runs through the same `--plan` commands. A shot carries no
objective `caption` and no `act`: a narrative `subtitle` (drawn from the mission's own documented text)
tells the story, and the title and end cards carry the rest.

- `v.keep` holds the 16:9 eye and look in the tall frame (the default steps 28 % toward the subject),
  so an establishing shot keeps the city and the landscape around it.
- Title, place, end-card lines and subtitles are fitted to the frame: a long title splits at its colon
  and only shrinks when a line still does not fit.
- A shot may name several `phases` (for example `foundation` → `fill` → `finished` → `in_use`) to show
  the city rising in one take.
- `tests/mission-cuts.test.ts` holds the plan to that shape.

The same edit also cuts single-shot story clips (`scripts/edu-videos.json`): `--only=NAME` keeps one
shot, `--plain=1` drops the title and end cards, `--silent=1` skips the music mux, and a shot's `texts`
array draws free lines (title, one didactic line, its sources) fitted to the frame.

## Recipe per trailer

1. **Apertura** — the mission's site at its era's light, a slow orbit in.
2. **Momento** (optional) — the mission's signature beat, reused from `trailer_stages.mjs` when it exists.
3. **Juego** — the RTS camera with the HUD visible: the mission's own build or battle, driven with real orders.
   Tambotoco inserts a herd beat (`rebano`, `fauna: true`) between the staged moment and the gameplay shot:
   the ayllu's llamas and alpacas with the hamlet behind. Its `eye`/`look` pairs frame `AYLLU_HERD`; the plan
   test fails if the look point drifts more than 4 m from the herd, so moving the animals cannot leave the
   shot filming empty grass. The mission also overrides the preset's wide camera on `momento` to push in on
   Manco, so the hero's sculpted body reads at trailer scale.
4. **Cierre** — a pull-out over the site with the end card on top.

`grade: "night"` gives a shot the day-for-night grade in the cut (Cusco 1536, Vilcabamba).

## Calibration

A new or moved shot starts with `--preview=3` and a look at `review/mission-trailers-16x9/<mission>/<shot>/`:

- `00000.jpg` is the first frame, `00001.jpg` the middle, `00002.jpg` the last.
- If the site is out of frame, rotate `azimuth`; if it is too small, lower `dist`; if a wall blocks the lens,
  raise `height` or move `azimuth` away from the buildings.
- The film language follows `docs/plan/trailer-shot-list.md`: alternate presentation, battle, crowd and
  gameplay; do not repeat the same framing in adjacent shots.
- The tall cut frames with the same plan, so calibrate it separately: `--format=9x16 --preview=3`. A shot
  that loses its subject there carries a `v` block next to the 16:9 data, which never changes the wide cut:
  - anchored/orbit shots: `v.eye` and `v.look` are `[x, y, z]` pairs (first and last frame; `y` is metres
    above the terrain), with optional `v.fov`; without them the tall camera steps 28 % toward the subject and
    opens the lens 1.5×;
  - RTS shots: `v.rts` overrides `at`/`to`/`height`. It is absolute and merges before the anchor resolves, so
    a shot uses either `rts.anchor` or `v.rts.at`, never both.

## Evidence

The rendered contact sheets live with the docs, one frame per mission:
[`../media/mission-trailers/posters-16x9.webp`](../media/mission-trailers/posters-16x9.webp) and
[`../media/mission-trailers/posters-9x16.webp`](../media/mission-trailers/posters-9x16.webp). The
before/after of the denser cities is
[`../media/mission-trailers/cities-before-after.webp`](../media/mission-trailers/cities-before-after.webp), and
the eight re-framed openings are in
[`../media/mission-trailers/cities-aperturas.webp`](../media/mission-trailers/cities-aperturas.webp). The two
Limas are
[`../media/mission-trailers/lima-eras.webp`](../media/mission-trailers/lima-eras.webp): the founding traza of
1535 (the mission's Act I), the besieged city of 1536 (the trailer's opening) and the built city of 1821. The
tall-format overrides are shown at mid-shot, before and after, in
[`../media/mission-trailers/vertical-framing.webp`](../media/mission-trailers/vertical-framing.webp).

`yarn trailer:sheets` rebuilds the posters and openings from the rendered MP4s in
`review/mission-trailers-{16x9,9x16}/` and skips the two comparison sheets, which use captured stills. Add
`--from-git [ref]` and the script films the before side itself in a temporary worktree (`origin/main` by
default) and the after side in this tree, so a branch's before/after is one command:

  yarn trailer:sheets --only=before-after --from-git
  yarn trailer:sheets --only=vertical-framing --from-git

The comparison sheets are historical evidence: a bare run never re-shoots them against the current branch.
To rebuild one, pass the ref that predates the change, or give the frame directories (`--before`/`--after`,
`--vertical-before`/`--vertical-after`) if they are already on disk. `lima-eras.webp` needs a still of Lima
1535 in its `traza` phase (`--lima-traza`), and is skipped without it. The script's docstring has the details.

## Known first-pass limits

- Framing is calibrated per mission at contact-sheet scale; a hand pass per mission will still improve
  individual shots. The tall format is the roughest: the game camera crops the sides, and a beat whose action
  spans more ground than the 9:16 lens holds needs a `v` block. Two carry one today (`vertical-framing.webp`):
  Miraflores' `momento` gets a dedicated tall camera that keeps the column and the redoubt in frame, and Chan
  Chan's `juego` gets its own RTS centre and height. The other ~78 beats inherited the default tall framing;
  spot-check them with `--preview=3` when a mission changes.
- The mission `title` and `act` are asserted against `MISSIONS`/`CAMPAIGNS`; the `place` and `hero` lines are
  curated locator copy (area and date), not the mission's `subtitle`.
- `m2_chavin` stages `consolidation`, `plazas`, `black_white` and `apogee`; the kit reads as flat plaster
  from the air, so its shots stay low and close.
