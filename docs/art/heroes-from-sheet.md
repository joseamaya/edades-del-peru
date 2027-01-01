# Heroes from a reference sheet

How a campaign figure gets their own rigged model: a character sheet drawn for the figure, a Blender
pipeline that fits the shared body to it and projects the sheet onto it as the texture, and the game
wiring. Túpac Amaru II (m7, `tupac_amaru_hero.glb`) was the first one and Manco Inca
(`m_cusco_1536`) the second; Túpac's config
(`scripts/blender/heroes/tupac_amaru.json`) is the worked example and the regression test: the pipeline
must keep rebuilding his GLB byte for byte.

The method in one line: **do not model the figure from scratch; reshape the shared CC0 body until its
silhouettes match the sheet's, add the few garments the body cannot carry, and paint it with the sheet
itself.** Skeleton, weights and the six clips stay the shared ones, so the hero animates like everyone else.

## 1. The reference sheet

The sheet is the only input that varies, and its quality bounds the result. One image, **1536×1024**, four
panels side by side on a plain light-grey gradient:

| Panel    | Content                                                                      |
| -------- | ---------------------------------------------------------------------------- |
| front    | full body, head to soles, facing the viewer                                  |
| side     | full body in strict profile, **the figure's right side**, facing image right |
| back     | full body from behind                                                        |
| close-up | head and shoulders, facing the viewer, larger                                |

What makes a sheet usable:

- The same figure, outfit and scale in the three full-body panels; feet on one floor line, the head near the
  top. No props in the hands, no cape across the body, nothing touching the panel edges.
- A relaxed A-pose: arms hanging about 15° from the body, hands open and apart from the coat, feet slightly
  apart. Arms glued to the torso cannot be told apart from it, and the fit then has to guess.
- Even, flat light with soft shadows. Strong highlights and cast shadows get baked into the texture.
- Orthographic-looking views (no perspective, no three-quarter turn).

Prompt used for ChatGPT (adapt the figure and the outfit; keep the layout lines):

> Hoja de personaje para un videojuego, una sola imagen horizontal 1536×1024 con cuatro paneles en fila sobre
> fondo gris claro liso: (1) cuerpo entero de frente, (2) cuerpo entero de perfil mostrando su lado derecho y
> mirando hacia la derecha de la imagen, (3) cuerpo entero de espaldas, (4) primer plano de la cabeza y los
> hombros de frente. Mismo personaje, misma ropa y misma escala en las tres vistas de cuerpo entero, pies
> sobre la misma línea, postura relajada con los brazos colgando ligeramente separados del cuerpo y las manos
> abiertas, sin objetos en las manos. Luz uniforme y suave, sin sombras proyectadas, vista ortográfica.
> Personaje: [figura, época, edad, rasgos]. Vestimenta: [prendas, colores, materiales, según
> docs/historia/atuendos.md].

Ready-made prompts for every candidate are in [`hero-sheet-prompts.md`](hero-sheet-prompts.md).

**Rights.** Use a sheet the author generated (OpenAI's terms assign ChatGPT output to the user) or drew. Do
not use images downloaded from third-party 3D or image services, or anything whose licence does not let you
redistribute derived work. The sheet itself **never goes in the repo**; keep it local and pass its path in.
The baked texture is derived from it, and `PROVENANCE.md` says so.

**History.** The outfit follows `docs/historia/atuendos.md` and the campaign file; where dress is not
documented the model is a presentation reconstruction, and a face is a representation, not a portrait,
unless `commanders.ts` marks the figure `documented` and the sheet follows an attested likeness.

## 2. The pipeline

`scripts/blender/hero_sheet/` (Blender for the rig, the unwrap and the export; numpy/scipy for the rest):

| Step       | Script       | What it does                                                                      |
| ---------- | ------------ | --------------------------------------------------------------------------------- |
| `segment`  | `segment.py` | masks the four panels (background model, small-hole fill, floor-shadow cut)       |
|            | `measure.py` | suggests the calibration: top and sole rows, axis column of each panel            |
| `stage_a`  | `stage_a.py` | base body re-proportioned (height map, head, arms, hands) and posed to the sheet  |
|            | `align.py`   | slides the model sideways per panel; the best overlap is the true axis column     |
| `fit`      | `run_fit.py` | torso, arms and legs fitted row by row to the front/side silhouettes              |
| `assemble` | `build_c.py` | body + hair cap + the config's garments (`extras.py`) in one mesh                 |
| `uv`       | `uv.py`      | quad unwrap into one atlas, the head at extra texel density                       |
| `bake`     | `bake.py`    | every texel coloured from the panels that see it squarely; face from the close-up |
| `preview`  | `preview.py` | review renders (front, side, back, three-quarters, head) into `debug/`            |
| `export`   | `final.py`   | inverse skinning back to the T rest, 4 influences, GLB, then meshopt              |

`check.py` prints the silhouette IoU after stages A, B and C and writes an overlay
(yellow both, red model only, green sheet only) to `$HERO_WORK/debug/`.

Run it:

```bash
HERO_SHEET=/path/to/sheet.png yarn models:hero-sheet <hero_id>
STEPS=segment HERO_SHEET=… yarn models:hero-sheet <hero_id>          # one step (comma list)
STEPS=uv,bake,preview HERO_SHEET=… yarn models:hero-sheet <hero_id>  # re-texture only
```

Work files go to `review/hero_sheet/<hero_id>/` (gitignored), or `HERO_WORK`.

## 3. A new hero, step by step

1. **Config.** Copy `scripts/blender/heroes/tupac_amaru.json` to `<hero_id>.json`; set `id`, `out`
   (`src/assets/models/<hero_id>_hero.glb`), `mesh_name` (not `Body_m`: the meshopt pass decimates
   `Body_m` to the worker budget) and `material_name`; drop the `garments` that do not apply.
2. **Panels.** Set `sheet.panels` to the four panels' x ranges and `floor_row` to a row just above the
   feet's floor shadow. Run `STEPS=segment`; look at the masks (`masks.npz`): legs apart, no floor, no
   background. Paste `measure.py`'s top and sole rows into `calibration`.
3. **Proportions and stance.** Run `STEPS=stage_a`. Paste `align.py`'s columns into `calibration` and run
   it again. Then tune `proportions` (heights of knee, hip, shoulder and head; arm joints; hand size) and
   `stance` (arm angle, elbow, leg spread, toe-out) until the stage-A overlay matches by eye. A hero that
   carries a prop gets `stance.fist` (`{"sides": ["r"], "knuckle_x", "radius"}`): that hand's fingers are
   rolled round a staff-sized cylinder in the rest mesh, since the base fingers follow the hand bone and
   cannot be posed. The game hangs the prop at the centre of the hand's vertices. Target
   IoU ≥ 0.75 front/back, ≥ 0.65 side at this stage. Measure the sheet with a pixel grid, not by eye:
   heights are sheet rows over the calibration scale.
4. **Fit.** `STEPS=fit`. `fit.allowed_rows` limits each part to rows where the sheet shows it alone (a
   torso under crossed arms, legs under a skirt cannot be measured; leave those rows out). `leg_scale` is
   the leg width where it cannot be measured. Target ≥ 0.85 front.
5. **Garments.** `STEPS=assemble`. Builders: `coat_skirt` (coat or tunic skirt, open or closed front),
   `panel` (sash end, apron, flap), `hair_curtain` (long hair), `cape` (a short shoulder mantle, skinned from
   the body under it) and `bun` (a knot of hair placed from sheet pixels). Each takes sheet rows/columns and metric
   heights; see `extras.py`. Anything tight to the body (sleeves, breeches, stockings, a waistcoat) is not
   geometry: the texture carries it. Target ≥ 0.9 front, ≥ 0.85 side and back.
6. **Texture.** `STEPS=uv,bake,preview`. Set `bake.close.front_eyes` and `close_eyes` to the eye centres
   in the front panel and in the close-up (they map one onto the other), and `crop` to the close-up's head
   box. Look at `debug/preview_*.png` and `debug/coverage.png` (green seen, red filled): the face, the
   front and the back must come from the sheet; filled areas should only be under the arms and inside
   garments.
7. **Export and animation.** `STEPS=export`. Check the clips on the rig (walk, jog, attack, hit, death):
   skirts and hair follow pelvis/thighs and head/neck/spine weights; anything that tears needs its
   garment weights changed in `extras.py`.

### Options learned on Manco

- `sheet.background_band`: if the masks swallow the whole panel, the background is lighter or darker than the
  mid grey the default expects; set a band (0.05 worked) and the background is taken from the sheet border.
- `proportions.trapezius_drop` (0–1): the base body's shoulders slope up steeply from the neck; a coat hides
  it, bare shoulders do not. 0.8 brought Manco's shoulders to the sheet's.
- `bake.part_view_gain`: per body part, a gain per view, e.g. `{"arm": {"side": 0, "side_l": 0}}` when the
  profile places the arm over the garment and paints its pattern on the arm.

### Options learned on the Ayar brothers

- `coat_skirt.top_blend_px`: a tunic that hangs straight is wider than the tapered torso under it, and the
  fit cannot widen the torso on rows where the arms touch it. The skirt then started with a ledge round the
  waist. With this option its top row lies on the body and it reaches the sheet's width over that many rows.
  Do not start the skirt higher instead: where the arms touch the tunic the mask run includes them.
- `hide_body_rows` also suits a knee-length uncu: a thigh showed through it in the idle.
- A top knot on a man: `hair_cap_cut` plus `bun`, with the calibration's top row at the crown under the knot and
  the knot's centre low enough to sink into the skull (it floated when placed on the sheet's exact row).

### Options learned on the Mamas (the heroine base)

- `calibration.model_top`: the heroine base is shorter (hair top 1.826 after the proportion map); set it to the
  `hair top` that stage A prints. With a bun, the panel's top row is the crown under it, not the bun's top.
- `hide_body_rows` (`[top, bottom]` sheet rows): under a long closed skirt, the hips and legs between those
  rows are dropped. Without it a thigh came through the skirt in the idle and the walk, whatever the weights.
- `hair_cap_cut` (metres below the skull top): hair gathered up; the base cap's hanging locks are dropped and
  the skull under them is painted from the sheet. Moving them inside the head broke the face.
- `proportions.jaw_widen`: the base face narrows to a stylised V that long hair hides; 1.3 brought Mama
  Huaco's jaw to her sheet.
- A mantle with weights of its own tore at the chest and shoulders in the clips: `cape` blends the weights of
  the nearest body vertices instead.

## 4. Into the game

- `src/model/defs/modelAssets.ts`: a `<HERO>_HERO_ASSET_ID`, the id and the variant in the unions, and the
  mission → tag → rig entry in `MISSION_HERO_RIGS` (it selects the rig and preloads it in that mission only).
- `src/rendering/modelAssetRegistry.ts`: the import and the `MODEL_ASSET_DEFS` entry (copy `manco_inca_hero`).
- `tests/model-assets.test.ts`: the mapping, the preload, the size and the clips (copy the Manco test).
- `package.json`: a `models:<hero>` alias if useful.
- `PROVENANCE.md`: entry under _Rigged 3D models_ with the base, the sheet's origin (author, tool, not
  in the repo), SHA-256, size, contents and IoU (copy Túpac's).

## 5. Acceptance

- Silhouette IoU at stage C: front ≥ 0.9, side and back ≥ 0.85.
- GLB ≤ 0.8 MB (Túpac: 0.61 MB, 7.2k triangles, one 1024² JPEG); `yarn dist:check` passes: the
  per-hero cap is 1.5 MB and all rigged characters share 30 MB (ADRs 0013 and 0022).
- `npx vitest run tests/model-assets.test.ts` passes.
- In-game captures of the mission: close-up from five angles, the walk cycle and the RTS framing, no
  console errors.
- Rebuilding from a fresh `HERO_WORK` gives the same GLB.

## 6. Limits

- **Base bodies** live in `art-src/heroes/` and are frozen: a hero's GLB must not change because another
  asset was retouched. `hero_base_m.glb` is the procedural Ayar Manco of `yarn models:hero` (shipped as `manco_capac_hero.glb` until 2026-12-19, its `Body_m` rebuilt on 2026-12-18 with the region-weighted simplification and the fingers following the hand; Ayar Manco is now a sheet hero himself) (its Killke
  attire is dropped by `base.drop_prefixes`). `hero_base_f.glb` is the heroine base: the CC0 female body,
  long hair, eyes and brows on the same 65-bone skeleton with the six hero clips, proportion-baked like the
  male (`yarn models:hero-base-f`). For a heroine set
  `"base": {"glb": "art-src/heroes/hero_base_f.glb", "body": "Body_f", "hair": "Hair_f",
"drop_prefixes": ["Eyes_", "Eyebrows_", "Icosphere"]}`; the skeleton is shared, so the proportion and
  stance values start from the male ones and are tuned to the sheet as usual.
- **Hands and feet** keep the base shapes; the sheet only paints them. The hands take one skin tone, the median
  the views give them (`bake.py`), so the sleeve or the background projected onto their backs does not show.
- **Unseen surfaces** (under the arms, inside open garments) get colour from their neighbours.
- **Big silhouette pieces** (hats with brims, ponchos, capes, armour) need a new builder in `extras.py`.

## 7. Candidates

Commanders that walk the field as a tagged unit (`tag:` in `src/campaign/defs/missions/`), so a bespoke
model would be seen. Budget: see the end of section 8.

| Mission              | Tagged figures                          |
| -------------------- | --------------------------------------- |
| `m_tambotoco`        | The eight Ayar siblings (done)          |
| `m5_yahuar_pampa`    | Cusi Yupanqui (done)                    |
| `m6_chimu_inca`      | Túpac Yupanqui (done)                   |
| `m6b_guerra_civil`   | Quizquiz, Chalcuchímac, Huáscar (done)  |
| `m_lima`             | Pizarro                                 |
| `m_cusco_1536`       | Manco Inca (done)                       |
| `m_vilcabamba`       | Curi Paucar, Túpac Amaru I (done)       |
| `m7_tupac_amaru`     | Túpac Amaru II, Micaela Bastidas (done) |
| `m_junta_cusco`      | Melgar (done), Pumacahua                |
| `m_lima_1821`        | San Martín (done)                       |
| `m_real_felipe`      | Salom                                   |
| `m8_independencia`   | Miller                                  |
| `m_tarapaca`         | Cáceres, Bolognesi (done)               |
| `m_miraflores`       | Cáceres (done)                          |
| `m_brena`            | Cáceres (done)                          |
| `m9_guerra_pacifico` | Bolognesi (done)                        |

Pizarro and Pumacahua ride as cavalry in their missions: a hero rig replaces the whole asset, so they need
rider support (the hero seated on `mounted_rig`) before a bespoke model can ship. Female figures (Micaela Bastidas, the Mama) use `hero_base_f.glb` (section 6). The uniformed officers
left (Salom, Miller) wear the shared uniforms; a hero model for them is worth it only where the uniform differs from
their troops'.

## 8. Heroes for close-ups

Ayar Cachi (2026-12-29) is the first hero built to be filmed from two metres. Three things spoiled the others there:
the base body is cut to 4,000 triangles **and torn** (the sculpt's relax pass opened its UV seams: slits at the
neck, shoulders, waist and ankles), the tunic is painted on a tapered torso with a separate skirt, and the angle
unwrap cut the face into about 80 islands some 200 px across. Copy `heroes/ayar_cachi.json`; everything below is opt-in,
and a config without it still builds byte for byte what it built before (checked with the earlier configs of Ayar
Uchu and Mama Huaco). Ayar Manco, Ayar Uchu, Ayar Auca, Mama Ocllo and Mama Huaco followed the same day.

- `base`: `hero_base_m_hi.glb` with `"weld": true` (`yarn models:hero-base-m-hi`). For a heroine,
  `hero_base_f_hi.glb` (`yarn models:hero-base-f-hi`).
- `proportions.head_shift_y`: moves the head forward on the neck to match the profile.
- `fit.face`: registers the face with the front panel by landmarks: `rows` are [mesh row, sheet row] pairs (hairline,
  eyes, nose, mouth, chin), `depth` the same in columns of the side panel, `wide` its width. Read them off an overlay
  of the mesh on the sheet; a few pixels off give double brows and an ear on the cheek. `fit.profile_crown` draws in a
  forehead that comes out through the headband.
- `fit.profile_rows`: fits the face's profile to the side panel. `fit.arm_side_by_skin`: tells the arm from the
  cloth in profile by colour.
- Garments (`closeup.py`), in sheet pixels: `tunic` (one piece from the neck to the hem, with real armholes; give the
  cloth's edges also where an arm hides them), `mane` (a shell of loose hair, open at the face) and `headband`.
  `hide_body_rows` must start below the armhole, or its opening shows an empty body. `hide_arm_rows` drops the tops of
  the arms under a shawl, which came out through it when an arm rose. End `hide_body_rows` two rows below the hem and
  set the tunic's `thigh_share` to 0.75-0.8: with less, the thigh comes through the cloth at every step.
- More garments: `sash` (a belt), `shawl` (neck and hem as [degrees, row] curves round the body), `pin` and `braid`.
  `mane` takes `open_degrees` (open behind the ears), `gathered` (combed up, for a `bun`), `clear_neck` and `closed` (no
  hole at the crown). `headband` with `even` keeps its section and folds its top edge onto the hair. Look at the
  preview from above (`preview_top.png`): the game's camera sees the crown.
- `turban` (Mama Ipacura): a cloth wound over the hair, high at the brow and low at the nape. `curve` gives its top and
  bottom rows from the brow (-1) to the nape (1); `front` and `side` are its outline by rows, so it leans with the skull.
  It goes after the `mane`. Paint it with the `band` material (`"cool": true` keeps the brown hairline out of a blue one).
- `mane` with `over_cloth` (Mama Raua): hair down to the waist. It goes after the shawl, lies on it and passes from
  the head's weights to the back's between the two given rows. Keep the hair's whole section behind the shawl in the
  side panel, or its edges kink at the hem.
- `shawl.ease` evens the mantle out where it clung to the shoulder's muscles, and `arm_follow` hands it to the arm
  under it (the arm came out behind the hem when it swung back); `pin.lean` lays the pin on the breast.
- `fit.trunk_side`: the trunk's own back and front columns by rows, where a mantle or hanging hair hides them in
  profile. Without it the base's chest pushed the shawl and the pin forward. The head follows its weights only in part:
  if the chin stays short of its landmark, aim it a few pixels lower.
- `bake.soft_skin`: the views fade into each other near the cloth, and skin no view sees takes a broad mean.
  `bake.arm_from_row` leaves the mantle's shadow out of the arms.
- For the Inca captains (Cusi Yupanqui, Túpac Yupanqui, Quizquiz): a mantle tied at the breast is a `shawl` with a long
  back, plus a `knot` and two `tail` pieces; `shawl.iron` evens its V neck. `ear_disc`, `tassel` and
  `headband.ropes` (a llautu's cord) complete the dress. Short hair is a `mane` with `gathered` and `open_degrees`
  that opens it behind the ears.
- For Curi Paucar and Micaela Bastidas: `tunic.neck_v` is a neckline of two straight edges (`chest_dip` then takes
  [front, back]) and `tunic.shoulder` limits how far out the arm's top lifts the cloth; `sleeve` is a loose sleeve down to
  a gathered cuff, started below the shawl's shoulder; `shoe` is a closed shoe over the bare foot (with `hide_feet_row`);
  `mane.ears` keeps the ears from pushing the hair out; `pin.follow` moves the pin with the cloth it holds.
- For Chalcuchímac and Túpac Amaru I: `fringe` is a maskapaycha, threads from temple to temple under the `headband`
  built before it (take its `half`, `back`, `front` and `bend`). `headband.bend` near 1 tilts a llautu in a straight line
  from the brow to the nape. `pattern.inlay.tocapus` draws a band of tocapus when the sheet's are not usable;
  `materials.hair.open` keeps a llautu's dark strands out of the hair; `threads` and `grain` shape a `fringe` pattern.
- For Huáscar: `wrap` ties a band round one leg or foot, a fringed garter (`row`) or a strap of a sandal (`ahead`,
  `height`, `tilt`); a low `shoe` makes the sole. `tocapus.lines` sets several bands one under another, and
  `pattern.lower` changes the cloth's colour below a row.
- For the officers in a coat (Cáceres, Bolognesi, San Martín, Melgar) there is no `tunic`: the body itself is the coat.
  `fit.dress` smooths its muscles between two rows and fits it to the silhouettes again, `fit.shoulders` lifts the slope of
  the shoulders to the coat's, and `skirt` (open in front), `sash` (the belt), `collar`, `board`, `epaulette` and a `sleeve`
  used as a cuff are the pieces. A `wrap` makes the top of a boot and a `shoe` with `slim` and `toe` its foot.
- `fit.relief` raises a moustache, whiskers or a goatee from the skin; `fit.neck_half` slims the neck inside the collar;
  `mane.taper` lays short hair down at the hairline and the nape.
- `sheet.hole_px` and `sheet.close_rows` keep white breeches on a grey ground in the mask.
- `bake.keep_out` stops one view from painting a piece where the arm, the collar or the skirt covers it in the sheet, and
  can give those texels the colour of a clean patch. `bake.recolor` corrects a garment the sheet drew in another colour.
  `bake.hand_color` takes the hands' tone from a box on the sheet's hand. `tints.<name>.most` lets leather keep its shine.
- `HERO_DRAFT=1` bakes at 1024 px while a config is tuned. Never export with it.
- In the bake: `pattern.yoke` (a V of one colour over the pattern), `pattern.fade` (washes a colour out),
  `border.narrow` (a border whose width changes round the body), `cloth.<piece>.below` (a skirt of another cloth in the
  same piece), `materials.tints` (more garments told apart by colour), `hand_blend` and `one_tone` (wrists and ankles
  without the marks of the cuff and the hem).
- `even_normals` (rounds): the corner of an eye turned its own normal and a low sun drew it down the cheek as a scratch.
- Registering the face: draw the mesh and the sheet side by side with a row grid, and read both for the eyes, the nose's
  base, the mouth and the chin. Keep the sheet's own ears off the cheeks with `off_skin` circles.
- `proportions.trapezius_reach` lowers the base's steep neck under a mantle, and `fit.neck_side` brings the neck's back
  forward with the head; without them the collar stood on the shoulders like a yoke.
- `hide_under` (`{"piece": "manto", "margin": 0.055, "arm_margin": 0.018}`) drops the body and the tunic under a mantle, which a running or
  striking hero pushed through it.
- `bake.materials.dyed` is the cloth of one colour, for a mantle over another's tunic. `bake.off_skin` keeps the picture
  of a jewel or a tassel off the cheek behind it.
- `pattern.inlay` weaves a tocapu band between two rows, `border.upper` straightens a band the sheet draws curved
  (`"mirror": false` keeps a cord's twist) and `kind: "fringe"` paints a tassel's threads.
- `uv.roll_parts`: the face, the neck and each limb unroll as one island.
- `bake.materials` and `piece_material`: a piece only takes sheet pixels of its own material, so skin does not land on
  cloth. `loose_hair`: hair drawn over the jaw stays off the skin. `fill: "space"`: unseen skin takes the nearest
  seen skin on the figure.
- `bake.cloth`: the garment's picture round the body (`cloth.py`). `side_rows` is a clean band near the hem that
  continues the pattern up the sides; `period` keeps a repeating pattern in step; `weave` adds the thread from the close-up panel (pick a crop of one colour).
- `bake.cloth.<piece>.pattern`: weaves the pattern afresh round the body, because checks and zigzags projected from the
  panels do not meet at the sides. `kind` is `check`, `zigzag`, `stripes` or `plain`; its colours are averages of sheet
  boxes and `border` repeats half a motif read along a line of the sheet (`scale` when that line is on the close-up).
- `bake.close.match` and `bake.close.wrap`: soften the edge between the close-up and the panels and match their tone.
- `bake.ship_size`: 2048 for these heroes.

Cost: 25,700 to 37,100 triangles and 1.02 to 1.25 MB each, against 7,200 to 9,500 and 0.61. Rigged characters went from
8.5 to 13.5 MB, under the 14 MB cap of ADR 0017. With the eight siblings the mission's opening draws 584,835 triangles
in 199 calls, against 551,441 in 214 without the last two, and the frame is no slower on the integrated GPU.
