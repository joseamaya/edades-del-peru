# Blender art pipeline

This pipeline uses **Blender renders** as the primary source for historical campaign art,
architecture references, educational maps and tour concept art. The earlier AI-illustration
pilot was superseded by this pipeline and is no longer maintained.

The editable Blender project lives in the repository at `art-src/blender`. The `.blend`
sources are tracked with Git LFS; the renders, GLB exports, source manifest and hashes live
alongside them so provenance is reproducible. Blender is **not** a CI dependency.

## Data chain

```text
Blender project (.blend, .glb)
        ↓
renders/*.png                    (art-src/blender)
        ↓
GIMP 3.2                         (optional 2D retouch / post-process)
        ↓
art-src/blender/caral/renders.json
  + caral_asset_manifest.csv
  + source SHA-256 hashes
        ↓
yarn art:blender                 (verify, resize, WebP, manifest)
        ↓
src/art/manifest.json
public/media/generated/...       (WebP + variants)
public/media/generated/PROVENANCE.md
        ↓
HUD briefing / campaign prologue / Codex
```

## Source project

- Path: `art-src/blender/` (`.blend`/`.xcf` in Git LFS); terrain source scans live in `art-src/textures/`.
- Blender 5.3.0; authoring uses the local `mcp-for-blender` MCP (safe mode, port 9876).
- Scenes: `scenes/caral_city_master.blend`, `scenes/caral_rts_kit.blend`,
  `scenes/caral_vertical_slice.blend`, `scenes/caral_game_export.blend`.
- Exports: `exports/caral_pyramide_mayor.glb`, `exports/caral_rts_kit.glb` and the two city LODs.
- Asset table: `caral/caral_asset_manifest.csv` (footprints, heights, triangles, confidence).
- Renders: 1600×900 PNGs in `renders/`.
- 2D retouching: GIMP 3.2.6 through `gimp3-mcp` (port 9877), `.xcf` sources in
  `art-src/gimp/projects/`.

The exact `.blend`/`.glb` and render hashes are in
[`art-src/blender/caral/README.md`](../../art-src/blender/caral/README.md).

## Authoring tools

Blender and GIMP are local authoring tools, not runtime or CI dependencies. See
[`authoring-tools.md`](./authoring-tools.md) for installation, ports, safe mode, skills and
the source contract.

- Blender: `mcp-for-blender` over `localhost:9876`; safe mode enabled. Start the addon server
  from **N → MCP for Blender → Start MCP Server**.
- GIMP: `gimp3-mcp` 0.2.0 over `localhost:9877`. Start it from **Tools → MCP → Start MCP
  Server**. The plugin is installed in `~/.config/GIMP/3.2/plug-ins/gimp-mcp-plugin/`.
- `opencode.json` is local/gitignored; the tracked example is
  [`opencode.authoring.example.json`](./opencode.authoring.example.json).
- New `.blend`/`.xcf` files are stored in Git LFS (see `.gitattributes`).

## Game GLB showcase

The Blender project also exports the whole Caral city for the game:

| File                                    | LOD  | Tris   | Parts | Materials | Bytes   |
| --------------------------------------- | ---- | ------ | ----- | --------- | ------- |
| `src/assets/cities/caral_city_lod0.glb` | LOD0 | 18,120 | 10    | 10        | 906,728 |
| `src/assets/cities/caral_city_lod1.glb` | LOD1 | 6,194  | 10    | 10        | 454,348 |

Source: `art-src/blender/scenes/caral_game_export.blend`; export manifest:
`art-src/blender/caral/caral_city_game_manifest.csv`. Bounds are 30.4 × 2.814 × 49.628 game units,
Y-up, pivot at the centre of the footprint at ground level, main stair +Z. The city is merged by
material (10 draw calls) and excludes terrain/trees/rocks/humans.

`src/rendering/StaticModel.ts` loads static glTF/GLB files without requiring animation clips
(the unit `ModelAssets` path rejects files with no clips). `?city=caral` mounts a standalone
showcase with both LODs, shadows, orbit controls and `window.__cityDemo`.

```bash
yarn dev
# http://localhost:5173/?city=caral
```

The showcase exposes `bounds`, `lod0Triangles`, `lod1Triangles`, `drawCalls`, `materials`,
`lodLevel`, `setLod()` and `dispose()` for review/tests.

### Known caveats

- `MAT-Sand_Desert` is exported without a `baseColorFactor`; the viewer applies a sand fallback.
  Fix the material in Blender before using the city in the campaign.
- The export includes plaza stalls (`GEO-Caral_PlazaCentral_Stall_*`). The campaign says Caral has
  no attested market; review/remove them or document them as a plaza-gathering abstraction.
- The footprint (30×50) is much larger than the current landmark (~12×16) and needs a flat pad,
  a dedicated placement rule and a decision between visual-only and obstacle.
- The height (2.814) may read too flat at RTS zoom; this needs an in-game capture before integration.
- The full-city GLB is **showcase only**. `m1_caral` now uses the exact Ciudades Sagradas
  sacred-site GLB (`caral_site_lod0/1.glb`), not this showcase export and not the modular scenery. The
  release bundle imports only `caral_site_lod1.glb`; the 3.3 MB LOD0 is an authoring/preview source and
  stays out of `dist/`. `?lod=0` falls back to LOD1 for this site (and reports `sourceLod = 1`).

## Chavín site source

`m2_chavin` uses the project's Chavín preview model, re-exported without the
CyArk-derived Lanzón scan. The cleaned sources live in
`art-src/blender/chavin/chavin_lod0_clean.blend` / `chavin_lod1_clean.blend`
(LFS); the runtime GLBs are `src/assets/sites/chavin/chavin_site_lod0.glb` /
`chavin_site_lod1.glb`. The reproducible export is
`scripts/blender/export_chavin_site.py`; the campaign intro render is
`art-src/blender/site-intros/m2_chavin/hero.png`. The Lanzón in the game is a
project-owned low-poly interpretation, not the scan. See
`docs/design/chavin-sacred-site.md`.

## Moche site source

`m3_moche_recuay` draws the Huacas del Sol y de la Luna from the shared Moche architecture kit
([`moche-chimu-sites.md`](./moche-chimu-sites.md)): `src/assets/architecture/moche/`, built by
`scripts/blender/build_moche_architecture_kit.py` on `scripts/blender/arch_kit.py`, with the kit scene in
`art-src/blender/scenes/moche_architecture_kit.blend` (Git LFS). The pre-kit master and its campaign render
stay in `art-src/blender/moche/`; the retired `moche_site` GLB is a registry fallback. It is a
representative reconstruction, not a survey. See `docs/design/moche-sacred-site.md`.

## Wari site source

`m4_wari` draws the Wari complex from the shared Wari architecture kit
([`wari-chanca-sites.md`](./wari-chanca-sites.md)): `src/assets/architecture/wari/`, built by
`scripts/blender/build_wari_architecture_kit.py` on `scripts/blender/arch_kit.py`, with the kit scene in
`art-src/blender/scenes/wari_architecture_kit.blend` (Git LFS). The pre-kit master and its briefing render
stay in `art-src/blender/wari/`; the retired `wari_site` GLB is no longer drawn. `m5_yahuar_pampa` draws
its pucará from the same kit. They are representative reconstructions, not surveys. See
`docs/design/{wari-sacred-site,chanca-site}.md`.

## Fauna models

The project fauna models are authored by `scripts/blender/build_llama.py`, `build_alpaca.py`, `build_vicuna.py`,
`build_condor.py`, `build_pelican.py` and `build_deer.py`; each one saves its scene under `art-src/blender/scenes/` (Git LFS) and exports a single
skinned GLB. `scripts/blender/fauna_kit.py` owns the primitives they share (sRGB material, bmesh object,
ellipsoid, capsule, blended neck, box, wing plates and primaries); the alpaca, the condor, the pelican and the
deer are built on it, and the llama and the vicuña still carry their own copies (a mechanical migration that must
re-export both reviewed assets). The game copy is always the meshopt
artifact: run `yarn art:models --only=<id>` after the Blender build, then refresh the SHA in `PROVENANCE.md`.

## Mission decor GLBs (m5–m9)

The later campaigns use dedicated low-poly decor models instead of only the procedural landmark
builder. Sources and LODs live in `art-src/blender/mission-decor/` (Git LFS); the reproducible
builder is `scripts/blender/build_mission_decor.py`. Runtime GLBs are in
`src/assets/sites/{chanca,chimu,colonial,independence,arica}/`.

| Mission          | Model                 | Historical reference                  | Status                                                      |
| ---------------- | --------------------- | ------------------------------------- | ----------------------------------------------------------- |
| m5 Yahuar Pampa  | Wari kit              | Chanca pucará / highland fortress     | Blender kit; the bundled `chanca_fortress` GLB stays hidden |
| m6 Chimú–Inca    | Moche kit             | Chimú adobe compound and audiencia    | Blender kit; the bundled `chimu_compound` GLB stays hidden  |
| m6b Guerra Civil | Cusco kit             | Inca ushnu, plaza and walled precinct | Blender kit; the bundled `cusco_inca` GLB stays hidden      |
| m7 Túpac Amaru   | Colonial kit          | colonial church and plaza             | Blender kit; the bundled `colonial_church` GLB stays hidden |
| m8 Independencia | `independence_chapel` | campaign chapel and patriot camp      | Independence kit (heightfield + collision)                  |
| m9 Arica         | `arica_battery`       | port terrace, battery and warehouse   | authored site (heightfield + collision)                     |

Each model has LOD0/LOD1 and is loaded through `src/rendering/decorModels.ts`; the procedural
landmark remains the fallback if a GLB fails. They are visual-only: collision and pathfinding stay
with the mission terrain and layout. `?lod=0` previews the master.

### Campaign intro renders (m5, m_tambotoco, m6–m9)

m5 has an authored scene of its own: `art-src/blender/chanca/chanca_intro.blend`, built by
`scripts/blender/build_chanca_intro.py` from the Chanca heightmap, the project's terrain materials and
modelled geometry (pucará, camp, cast). It renders in EEVEE and is ingested from its own manifest:

```bash
blender --background --python scripts/blender/build_chanca_intro.py
yarn art:blender --manifest=art-src/blender/chanca/renders.json --only=m5_chanca-intro
```

The render was approved with `yarn art:review --id=m5_chanca-intro --reviewer="Miguel Amaya" --approve`,
but the mission was rebuilt and its briefing uses an in-engine still (`OUTDATED_INTRO_RENDERS`).

The Tambotoco intro follows the same pattern with `art-src/blender/tambotoco/tambotoco_intro.blend`,
built by `scripts/blender/build_tambotoco_intro.py`; its `m_tambotoco-intro` record is approved but
unused for the same reason (`OUTDATED_INTRO_RENDERS`).

The first missions of the later campaigns use `scripts/blender/build_site_intro.py` and
`art-src/blender/site-intros/renders.json`: `m_lima` (authored cathedral, cabildo and plaza), `m_junta_cusco`
(twin-tower cathedral and the Junta's militia) and `m9_guerra_pacifico` (battery, Morro and warship). Those
records are approved and used by `MISSION_ART`; they are ingested with:

```bash
yarn art:blender --manifest=art-src/blender/site-intros/renders.json
```

The remaining sites (m6b, m7 and m8) still have draft low-poly GLB portraits in
`art-src/blender/mission-decor/renders/`, generated by `scripts/blender/render_mission_decor.py` and
ingested with:

```bash
yarn art:blender --manifest=art-src/blender/mission-decor/renders.json
```

Those records start `reviewed: false` and remain hidden in the game until a human approves them with
`yarn art:review`. All of them are renderings, never historical photographs.

## Modular scenery

The first modular asset is `caral_pyramid_mayor` (Pyramid Mayor + Plaza Mayor). It is
isolated from `scenes/caral_rts_kit.blend`, excludes `PlazaCentral`, the market stalls and
the terrain, and is rebuilt by `scripts/blender/build_caral_scenery.py --asset=pyramid-mayor`.

| LOD  | Size X × Y × Z (game axes) | Tris  | Draw calls | Materials | Bytes   |
| ---- | -------------------------- | ----- | ---------- | --------- | ------- |
| LOD0 | 13.904 × 2.7744 × 15.5352  | 6,044 | 7          | 7         | 293,796 |
| LOD1 | 13.904 × 2.7744 × 15.529   | 2,408 | 7          | 7         | 154,020 |

- Pivot: footprint centre at ground level; foundations extend to -0.16.
- Orientation: Y-up; main stair +Z.
- The source objects are `GEO-Caral_PyramideMayor_LOD0` and `GEO-Caral_PlazaMayor_LOD0`.
- `?scenery=caral` mounts the LOD showcase; `?city=caral` remains the full-city showcase.
- Showcase only. `m1_caral` uses the exact sacred-site GLB instead; this modular Pyramid Mayor is not
  placed in the campaign.

### Upper-Half pyramids

The other five pyramids of the Upper Half are separate modular assets, exported with the same
script from the matching `caral_rts_kit.blend` objects:

| Asset                   | Plan anchor | LOD0 tris | Draw calls | Bytes  |
| ----------------------- | ----------- | --------- | ---------- | ------ |
| `caral_pyramid_central` | `central`   | 792       | 3          | 46,128 |
| `caral_pyramid_quarry`  | `quarry`    | 792       | 3          | 46,132 |
| `caral_pyramid_lesser`  | `lesser`    | 792       | 4          | 46,776 |
| `caral_pyramid_gallery` | `gallery`   | 924       | 3          | 53,252 |
| `caral_pyramid_huanca`  | `huanca`    | 792       | 4          | 46,780 |

These modules remain showcase/source assets. The campaign does not assemble them: `m1_caral` uses the
exact sacred-site GLB with its own Great Pyramid, Upper-Half complexes and Anfiteatro.

Rebuild one module with:

```bash
blender --background art-src/blender/scenes/caral_rts_kit.blend \
  --python scripts/blender/build_caral_scenery.py -- \
  --asset=central-pyramid
```

### Anfiteatro

`caral_anfiteatro` combines `GEO-Caral_TemploAnfiteatro_LOD0`, `GEO-Caral_AltarCircular_LOD0` and
`GEO-Caral_TemploBanqueta_LOD0`. The banqueta is a detached small platform in the source layout.

| LOD  | Size X × Y × Z (game axes) | Tris  | Draw calls | Materials | Bytes   |
| ---- | -------------------------- | ----- | ---------- | --------- | ------- |
| LOD0 | 19.704 × 1.016 × 7.2       | 3,520 | 7          | 7         | 170,580 |
| LOD1 | 19.704 × 1.016 × 7.2       | 1,403 | 7          | 7         | 84,880  |

- Pivot: footprint centre at ground level; foundations extend to -0.2.
- Orientation: Y-up; the source kit places the main approach toward +Z.
- `MAT-Sand_Desert` is fixed at build time by removing the procedural Base Color link that the glTF
  exporter cannot represent; the GLB exports its base color.
- `?scenery=caral-anfiteatro` mounts the showcase.
- Showcase only. `m1_caral` no longer places the modular Anfiteatro; its exact counterpart is part
  of the sacred-site GLB. The scenery demo remains visual-only and has no collision or pathfinding.

## Caral prop kit

Small scenery pieces for `m1_caral`, authored by `scripts/blender/build_caral_props_kit.py` and exported
to `src/assets/props/caral/`. The granodiorite outcrop replaces the primitive quarry node; the household
pieces replace the primitive enseres of an Áspero base (issue 393):

| Asset                | LOD  | Size X × Y × Z (game axes) | Tris | Draw calls | Bytes  | Materials                                                    |
| -------------------- | ---- | -------------------------- | ---- | ---------- | ------ | ------------------------------------------------------------ |
| `caral_granodiorite` | LOD0 | 6.49 × 2.145 × 4.918       | 420  | 1          | 19,348 | `MAT-Arch_Stone`                                             |
| `caral_granodiorite` | LOD1 | 5.871 × 2.199 × 4.146      | 80   | 1          | 6,240  | `MAT-Arch_Stone`                                             |
| `caral_hearth`       | LOD0 | 1.16 × 0.243 × 1.171       | 316  | 2          | 16,472 | `MAT-Arch_Stone`, `MAT-Arch_Wood`                            |
| `caral_hearth`       | LOD1 | 1.101 × 0.19 × 1.139       | 132  | 2          | 9,604  | `MAT-Arch_Stone`, `MAT-Arch_Wood`                            |
| `caral_drying_rack`  | LOD0 | 1.303 × 1.07 × 0.59        | 220  | 2          | 12,008 | `MAT-Arch_CaneMat`, `MAT-Arch_Wood`                          |
| `caral_drying_rack`  | LOD1 | 1.298 × 1.069 × 0.545      | 96   | 2          | 7,980  | `MAT-Arch_CaneMat`, `MAT-Arch_Wood`                          |
| `caral_basket`       | LOD0 | 0.54 × 0.456 × 0.54        | 188  | 2          | 10,788 | `MAT-Arch_CaneMat`, `MAT-Arch_Stone`                         |
| `caral_basket`       | LOD1 | 0.54 × 0.449 × 0.54        | 88   | 2          | 7,224  | `MAT-Arch_CaneMat`, `MAT-Arch_Stone`                         |
| `caral_gourd`        | LOD0 | 0.542 × 0.293 × 0.498      | 152  | 2          | 9,884  | `MAT-Arch_PlasterWhite`, `MAT-Arch_Wood`                     |
| `caral_gourd`        | LOD1 | 0.429 × 0.29 × 0.46        | 76   | 2          | 7,404  | `MAT-Arch_PlasterWhite`, `MAT-Arch_Wood`                     |
| `caral_bench`        | LOD0 | 1.013 × 0.375 × 0.347      | 132  | 1          | 7,288  | `MAT-Arch_Stone`                                             |
| `caral_bench`        | LOD1 | 1.0 × 0.39 × 0.34          | 24   | 1          | 3,196  | `MAT-Arch_Stone`                                             |
| `caral_windbreak`    | LOD0 | 1.22 × 1.106 × 0.114       | 108  | 2          | 7,748  | `MAT-Arch_CaneMat`, `MAT-Arch_Wood`                          |
| `caral_windbreak`    | LOD1 | 1.22 × 1.106 × 0.097       | 64   | 2          | 6,480  | `MAT-Arch_CaneMat`, `MAT-Arch_Wood`                          |
| `caral_cotton`       | LOD0 | 0.788 × 0.339 × 0.499      | 168  | 3          | 12,816 | `MAT-Arch_CaneMat`, `MAT-Arch_PlasterWhite`, `MAT-Arch_Wood` |
| `caral_cotton`       | LOD1 | 0.788 × 0.339 × 0.499      | 72   | 3          | 8,940  | `MAT-Arch_CaneMat`, `MAT-Arch_PlasterWhite`, `MAT-Arch_Wood` |
| `caral_loom`         | LOD0 | 0.96 × 1.16 × 0.69         | 264  | 3          | 13,304 | `MAT-Arch_CaneMat`, `MAT-Arch_PlasterWhite`, `MAT-Arch_Wood` |
| `caral_loom`         | LOD1 | 0.96 × 1.16 × 0.69         | 144  | 3          | 10,452 | `MAT-Arch_CaneMat`, `MAT-Arch_PlasterWhite`, `MAT-Arch_Wood` |
| `caral_crate`        | LOD0 | 0.695 × 0.509 × 0.544      | 240  | 1          | 8,520  | `MAT-Arch_Wood`                                              |
| `caral_crate`        | LOD1 | 0.695 × 0.49 × 0.544       | 168  | 1          | 6,892  | `MAT-Arch_Wood`                                              |
| `caral_barrel`       | LOD0 | 0.47 × 0.721 × 0.47        | 208  | 2          | 9,536  | `MAT-Arch_CaneMat`, `MAT-Arch_Wood`                          |
| `caral_barrel`       | LOD1 | 0.47 × 0.721 × 0.47        | 108  | 2          | 7,332  | `MAT-Arch_CaneMat`, `MAT-Arch_Wood`                          |

The `caral_loom` piece is shared with the Paracas, Wari and Inca household sets; its four-post frame is a
legible abstraction of a backstrap/ground loom, not a reconstruction (see `docs/design/visual-language.md`).
The `caral_crate` and `caral_barrel` pieces dress the post-1532 camps (colonial, republican and the 1780 rebel
camp, whose `avituallamiento` is documented); no source describes the crate or the coopered barrel, which are
assumed forms (the hoops reuse the cane band tinted dark because the palette has no metal).

- Pivot: footprint centre at ground level; the outcrop chunks extend below zero so the instancer can sink them.
- The household pieces reuse the shared architecture materials with finer UV tiles (0.7-1.5 m), a wider wood
  tile on the crate (2.4 m, so its broad boards do not read as wicker) and a per-piece `COLOR_0` tone, so the
  set adds no texture and only four materials per base.
- Manifests: `art-src/blender/exports/caral/props/`; the game copies are meshopt-compressed with
  `yarn art:models` (the optimizer keeps the world-scale UVs for `props/`).
- Runtime: `PropKitInstances` draws every stone node of m1 as one instanced mesh, tilted to the terrain
  normal; `SettlementDressing` bakes each base into one mesh per material and LOD and skips the shadow
  pass for the sub-metre props. `src/rendering/propsKit.ts` loads and prepares both sets.
- Evidence: `yarn capture:loom --out=docs/media/dressing-loom` for the loom,
  `yarn capture:colonial --out=docs/media/dressing-colonial` for the camps, and
  `node scripts/shots_evidence.mjs --scene=caral-household --out=review/evidence/caral-household`
  captures a close-up of the drying rack, the RTS view and a wide base view; stitch `close.png` and
  `rts.png` side by side and encode the 3200 × 900 WebP (`docs/media/caral-household-props.webp`). The
  `base.png` frame documents the clearance around the Plaza Mayor (`docs/media/caral-dressing-center.webp`).

## Source manifest

`art-src/blender/caral/renders.json`:

```json
{
  "version": 1,
  "sourceRoot": "art-src/blender",
  "assets": [
    {
      "id": "m1_caral-intro",
      "type": "campaign-intro",
      "scope": "mission",
      "campaignId": "la-senda-del-sol",
      "missionId": "m1_caral",
      "civilization": "caral",
      "period": 0,
      "era": 0,
      "region": "central_coast",
      "topic": "campaign_intro",
      "sceneType": "urban_ceremonial",
      "asset": "media/generated/campaigns/la-senda-del-sol/m1_caral/intro.webp",
      "render": "renders/caral_hero.png",
      "sceneFile": "scenes/caral_city_master.blend",
      "confidence": "documentado en planta; techos y remates inferidos",
      "camera": "hero",
      "renderer": "unknown",
      "license": "project-owned",
      "author": "Miguel Amaya",
      "renderedAt": "2026-10-23T21:07:44-05:00",
      "sourceSha256": "428f…",
      "sources": ["docs/historia/civilizaciones/caral.md", "…"],
      "alt": "…",
      "caption": "Caral, Arcaico Tardío · Render 3D del proyecto",
      "nature": "concept-art"
    }
  ]
}
```

`sourceRoot` is relative to the repository. Override it with `--source-root=` if the
Blender source layout moves.

## Ingestion

```bash
yarn art:blender
yarn art:blender --dry-run
yarn art:blender --only=m1_caral-intro --force
yarn art:blender --source-root=art-src/blender
yarn art:validate
```

The ingestion:

1. validates the source manifest (ids, types, civ/period/region, paths, sources);
2. resolves the source PNG and verifies its SHA-256 (when pinned);
3. resizes/crops and converts it to budgeted WebP with `sharp`;
4. writes the main asset and optional variant;
5. upserts the manifest record and regenerates `PROVENANCE.md` + the public manifest copy;
6. validates the full manifest and assets.

It never calls an AI provider and never runs Blender.

## Manifest record

`src/art/manifest.json` is the canonical machine-readable manifest. Each record includes:

- `id`, `type`, `scope`, `campaignId`, `missionId`, `civilization`, `period`, `era`, `region`;
- `topic`, `sceneType`, `asset`, `variants`;
- `sources` (dossier paths and the Blender asset CSV);
- `promptVersion` (`v1-blender-<hash>`), a render description, `negativePrompt: n/a (blender render)`;
- `provider: "blender"`, `model` (renderer), `generatedAt`;
- `nature`, `reviewed`, `reviewer`, `reviewedAt`, `disclaimer`;
- `alt`, `caption`, dimensions, bytes, WebP format, SHA-256;
- `blender`: `sceneFile`, `sourceRender`, `sourceSha256`, `sceneAssetId`, `confidence`,
  `camera`, `renderer`, `license`, `author`, `renderedAt`.

Every record answers where the render came from, which scene/camera produced it, which
historical sources support it, how confident the reconstruction is, and whether a human
reviewed it.

## Asset layout

```text
public/media/generated/
  campaigns/<campaignId>/<missionId>/intro.webp
  education/<civ>/<topic>.webp
  tours/<civ>/<topic>.webp
  PROVENANCE.md
  manifest.json
```

Assets are served from `public/` and are **not bundled** into the JavaScript. The UI uses the
Vite base URL, `loading="lazy"`, `decoding="async"` and a `?v=<promptVersion>` cache buster.
Campaign intro, map, environment and tour assets get a smaller `srcset` variant.

## UI integration

- `HUD.showBriefing()` shows the mission intro for `m1_caral`.
- The Codex campaign tab shows the first image for the mission.
- Captions always include: “No es una fotografía histórica: es un render 3D del proyecto.”
- Only `reviewed: true` assets are shown by default. Use `?art=all` (legacy `?aiart=all` also
  works) to preview drafts with a “Borrador sin revisar” badge.
- If no asset exists, the UI is unchanged.

## Pilot: Caral (`m1_caral`)

| Asset                        | Source render                | Type            |
| ---------------------------- | ---------------------------- | --------------- |
| `m1_caral-intro`             | `caral_hero.png`             | campaign intro  |
| `caral-architecture-pyramid` | `caral_mayor_close.png`      | architecture    |
| `caral-religion-plaza`       | `caral_anfiteatro_close.png` | religion        |
| `caral-map-city`             | `caral_ortho_top.png`        | educational map |
| `caral-tour-isometric`       | `caral_rts_isometric.png`    | tour concept    |

Caral is the first pilot because it has a complete Blender scene, a documented asset table and
an existing visual/campaign pilot in the repo. Missing categories (daily life, agriculture,
technology) can be added as new Blender renders; Caral has no documented war or ruler names,
and its clothing/faces are not documented, so a character-reference render is intentionally
out of scope.

## Adding a render

1. Render a new PNG into `art-src/blender/renders/` with a stable name. Optional GIMP
   retouching must export the final PNG to the same path and update the hash.
2. Add an entry to `art-src/blender/caral/renders.json` with the source hash, scene, camera,
   confidence, sources and Spanish `alt`/`caption`.
3. Run `yarn art:blender --only=<id>` for a new render, or add `--force` when replacing an
   existing render after retouching.
4. Review the WebP and run `yarn art:review --id=<id> --reviewer=<name> --approve`.
5. Run `yarn art:validate` and `yarn verify:fast`.

## Provenance and licence

- Renders are project-owned (`license: project-owned`), authored by Miguel Amaya.
- The source `.blend` files are in `art-src/blender/scenes` (Git LFS); their hashes are recorded in
  `art-src/blender/caral/README.md`. `.glb`/`.fbx` exports are tracked normally.
- GIMP `.xcf` sources live in `art-src/gimp/projects` (Git LFS); exported PNG/WebP files live in
  `art-src/gimp/exports` or replace the corresponding Blender render.
- Before publishing, audit the `.blend` scenes for external textures/HDRIs/models and record
  their licences.
- A render is an **artistic reconstruction**, not a photograph. The UI always says so.
- The raw source exports `caral_pyramide_mayor.glb`/`caral_rts_kit.glb` are not used at runtime. The
  modular Pyramid Mayor, five Upper-Half pyramids and Anfiteatro GLBs are showcase/source assets;
  `m1_caral` uses the exact sacred-site GLB instead.

## Verification

- `yarn art:validate` checks the manifest schema, historical ids, file existence, WebP header,
  dimensions, byte budgets, hashes, sources and review metadata.
- `tests/art-manifest.test.ts` covers the schema and file validation.
- `tests/art-caral-pilot.test.ts` checks the source manifest, ids, sources and pilot mapping.
- `yarn verify:fast` runs typecheck, lint, format, tests and build.
