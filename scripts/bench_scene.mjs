import fs from 'fs';
import os from 'os';
import path from 'path';
import { readSceneStats } from './perf-probes.mjs';
import {
  launchChromium,
  withViteServer,
  cliArg,
  useGpu,
  isSoftwareRenderer,
  readGlRenderer,
  waitForHighlandKits,
} from './lib.mjs';

/**
 * Scene budget for a mission's opening view (docs/design/art-direction.md §7): one plain scene render
 * (shadow pass included, post-processing excluded) at 1600x900 and zoom 54, plus the Blender
 * vegetation/fauna kit isolated by hiding it. `--frames` additionally samples the shipped frame, so the
 * structural pass and the player-visible frame are reported side by side. Triangle and draw-call counts are machine-independent,
 * unlike FPS: headless Chromium renders in software unless `--gpu` (or `GPU=1`) asks for the host GPU.
 *
 * Usage: node scripts/bench_scene.mjs [--mission=m1_caral] [--stage=late] [--assert] [--out=review/bench-scene.json]
 *        [--gpu] [--gl=egl|angle-vulkan|...] [--frames] [--quality=high|low] [--viewport=1600x900] [--direct]
 *        [--no-refraction] [--attribute] [--shot=review/frame.png]
 *
 * `--frames` also measures the shipped frame (loop running, post-processing on, 2 s of rAF samples) at the pinned
 * framing: that is the frame the player actually sees in a mission, unlike the structural draws-only pass.
 *
 * `--stage=late` measures m1's end game instead of its opening: the whole city in use (fair tents, sacred
 * fire, cooking smoke), the act IV drought and 30 extra workers, viewed over the Sacred City.
 * `--stage=camp` measures Act III at `foundation`: the Pyramid Mayor under construction, the camp and
 * its six-worker crew, viewed from the south-west.
 * `--stage=battle` measures the mission's peak battle from its own authored waves (`BATTLE_STAGES`).
 */
const mission = cliArg('mission') ?? 'm1_caral';
const stage = cliArg('stage') ?? 'opening';
const assert = process.argv.includes('--assert');
const frames = process.argv.includes('--frames');
// Splits the scene cost by groups (units, unit shadows, landmark, terrain) instead of guessing.
const attribute = process.argv.includes('--attribute');
const quality = String(cliArg('quality', 'high'));
if (!['high', 'medium', 'low'].includes(quality)) {
  console.error(`invalid --quality "${quality}" (use high|medium|low)`);
  process.exit(1);
}
// Skips post-processing and the water refraction pass, so the frame shows the scene + shadows alone.
const direct = process.argv.includes('--direct');
if ((direct || process.argv.includes('--no-refraction')) && !frames) {
  console.warn('--direct and --no-refraction only affect the --frames sample; ignoring them');
}
// Keeps post-processing but skips the extra full-scene refraction pass.
const noRefraction = process.argv.includes('--no-refraction');
const outFile = cliArg('out') ?? 'review/bench-scene.json';
// Optional PNG of the measured frame, for PR evidence (same camera, same stage as the numbers).
const shotFile = cliArg('shot');
// The roadmap's site-view pass records 1280x800 and 1600x900; the default stays the historical 1600x900.
const viewport = String(cliArg('viewport', '1600x900'));
const [viewWidth, viewHeight] = viewport.split('x').map((n) => Number.parseInt(n, 10));
if (!Number.isFinite(viewWidth) || !Number.isFinite(viewHeight) || viewWidth < 320 || viewHeight < 240) {
  throw new Error(`invalid --viewport=${viewport}; expected WIDTHxHEIGHT`);
}

// Ratchet: §7 targets 600k triangles and 200 draw calls per frame. m1 measured 877k / 441 before the
// tree-instance, water and flier-shadow cuts, ~685k / 413 after them, ~497k / 414 with the terrain
// LOD, ~477k / 271 after batching resource nodes, the site and the fauna, ~477k / 228 with the
// consolidated workers and ~467k / 203 after the heritage proxies and house materials, ~332k / 204
// with the simplified worker bodies (12k -> 2.5k triangles) and body-only unit shadows; tighten as it
// gets cheaper.
const BUDGETS = {
  // Kit counts include the shadow pass; the fauna is instanced per species and part.
  // The Áspero opening draws its village (huaca and fishing houses, ~5 materials in the main and shadow
  // passes) next to the base: +15 calls over the former Caral-terrace opening.
  // The household props kit adds 8 calls (four shared materials per base, two bases, no shadow pass:
  // the pieces are sub-metre); pinning every LOD manager to the measured framing adds the quarry's
  // shadow pass (+2), and the pacae shrubs add 3 materials x 2 LODs with their shadows (up to +12).
  // Measured opening: 371 147-390 999 tris / 170-174 calls, kit 92 512-112 364 / 51-55; the five
  // started complexes at foundation add ~25k tris and the Act III valley groves add ~9-17k more,
  // depending on which clusters fall inside the 30 m LOD0 ring.
  // 2026-12-05: those numbers were software runs, where the ground cover is off. With `--gpu` the cover
  // drew all ~16k instances (196k tris) and the opening measured 539,717 / 164. The cover now uploads only
  // the chunks in view (33.5k) and rigs beyond 40 m draw their far geometry (rigLod.ts, units 45k -> 15k):
  // 346,355 / 164 hardware, 305,537 / 161 software. The cap is ratcheted 400k -> 375k (~8 % for the groves).
  m1_caral: { sceneTriangles: 375_000, sceneDrawCalls: 230, kitTriangles: 120_000, kitDrawCalls: 56 },
  // End game over the city with 35 workers in view: art-direction §7 (600k triangles). It measured
  // 1.57M / 396 before the worker cuts and ~582k / 261 after. Skinned workers cannot be instanced, so
  // each one in view is ~6 draws (body, hair, garments, tool, team ring, body shadow) on top of the
  // opening's scene: the call budget allows that crowd over the opening's 230.
  m1_caral_late: { sceneTriangles: 600_000, sceneDrawCalls: 275, kitTriangles: 80_000, kitDrawCalls: 36 },
  // Act III at foundation: the phase-1 Mayor, the five started complexes, the camp, its six visible rigs,
  // the valley groves and the staked plazas. After waiting for both city LODs it measured 413 286-421 870
  // tris / 105-106 calls, kit 84 132-92 716 / 31; the camera sees fewer trees than the opening because
  // it looks at the terrace. The cap leaves ~4 % headroom for an async load outlier.
  m1_caral_camp: { sceneTriangles: 440_000, sceneDrawCalls: 120, kitTriangles: 110_000, kitDrawCalls: 40 },
  // Chavín opening: the phased kit, highland vegetation and the base. The rebuild (#744) measured 687,132 /
  // 254 with `--gpu`: the ground cover's 231k (all instances) and a six-mason crew of 56k / 40 calls. With
  // the cover culled to the view (34k) and far rigs (crew 20k, units 15k): 424,648 / 254 hardware, 380,834 /
  // 249 software. The call cap was a pre-rebuild guess: the crew's six skinned rigs are ~6.7 draws each
  // (body, hair, tunic, garments, consolidated attire, body shadow) and cannot be instanced, and the cover
  // adds four draws in hardware only. 265 keeps ~4 %.
  m2_chavin: { sceneTriangles: 450_000, sceneDrawCalls: 265, kitTriangles: 100_000, kitDrawCalls: 40 },
  // Late Chavín: measured 382,026 / 315 (SwiftShader) and 395,616 / 319 (`--gpu`) on 2026-12-08, unchanged since
  // #749 re-recorded only the openings; the call cap keeps ~7 %.
  m2_chavin_late: { sceneTriangles: 600_000, sceneDrawCalls: 340, kitTriangles: 100_000, kitDrawCalls: 40 },
  // Tambotoco opening: the ayllu site, eight nameplates and the hero rings/banners/tunic accents.
  // 2026-11-16 art pass: 479,416/264 on the Intel RPL-S (hardware high) and 436,666/265 in software.
  // The site now merges per surface family (not one mesh for the whole 256 m phase), the blob shadows
  // are one instanced draw, and the ground cover/water grid were trimmed; the opening drops from
  // 625,811/313 (hardware, before this pass) with 4% headroom on both counters.
  // E3a adds the andes vegetation kit: 9,352/9 opening and 34,306/12 late; the scene caps stay unchanged.
  // The fieldstone prop (2026-12-03) draws 40 clusters at 140 triangles in one material, counted twice by
  // the shadow pass: 11,200/2, so the late kit goes 34,306/12 → 45,506/14.
  // 2026-12-21: the party leaves the cave with two more warriors (ten calls each), 265 → 285 measured.
  // 2026-12-27: twenty-eight people leave the cave (21 before): 453,169 / 316, about 170 of the calls theirs. The kit
  // cap had been stale since the 320 m map (26,648 measured before this change, 32,998 after).
  // 2026-12-29: five siblings rebuilt for close-ups (ADR 0017), 461,581 -> 522,129 triangles, same 217 calls. The frame
  // did not move on the integrated GPU (p50 23.2/23.2 ms against 23.0/23.3), so the cap goes 500k -> 560k.
  // Same day: Mama Ipacura and Mama Raua too, 551,441 / 214 -> 584,835 / 199. In three alternated pairs on a busy
  // machine the frame was no slower (p50 26.7-31.8 ms against 27.3-42.1), so the cap goes 560k -> 620k.
  // 2026-12-30: the loose shrub is the kit's chilca and counts here, drawn only in view: kit 33,638 / 8 -> 36,406 / 10,
  // the scene 619,777 -> 612,705. Kit cap 36k -> 39k.
  m_tambotoco: { sceneTriangles: 620_000, sceneDrawCalls: 335, kitTriangles: 39_000, kitDrawCalls: 10 },
  // The founded Inticancha at victory. 2026-11-16: 651,452/352 hardware high and 608,204/346 in
  // software, under the unchanged 660k/360 cap (the old hardware run was 808,827/301: the art pass
  // trades triangles for calls but stays inside both counters).
  // 2026-12-13: the late view now frames the 320 m Inticancha, whose highland kit measures 48,342 / 9;
  // the kit cap moves 48k -> 50k for that view, the scene stays far under 660k / 360 (406,381 / 199).
  // 2026-12-30: with the chilca, kit 49,166 / 8 -> 50,550 / 10 and the scene 467,056 -> 458,600. Kit cap 50k -> 54k.
  m_tambotoco_late: { sceneTriangles: 660_000, sceneDrawCalls: 360, kitTriangles: 54_000, kitDrawCalls: 16 },
  // Lima on its 320 m valley of 1535 (2026-12-30, `--gpu`), ~15 % over: the opening measured 338,363 / 199 (kit
  // 18,672 / 14) and the low city of 1536 384,525 / 208 (kit 36,040 / 22). The colonial city it replaces drew 874k / 627.
  m_lima: { sceneTriangles: 390_000, sceneDrawCalls: 230, kitTriangles: 22_000, kitDrawCalls: 17 },
  m_lima_late: { sceneTriangles: 445_000, sceneDrawCalls: 240, kitTriangles: 42_000, kitDrawCalls: 26 },
  // La Junta's opening on its 320 m valley, by night (2026-12-28, software): 418,674 / 291 with 33,022 / 17 kit,
  // capped ~7 % over. The four-act version drew 700,460.
  // 2026-12-30: with the chilca, kit 35,516 / 17 -> 36,900 / 19.
  // 2026-12-30 (`--gpu`): main had grown to 507,178 / 399; with natural light and the new barracks 454,774 / 351.
  // 2026-12-31, the Cusco's own city (`--gpu`): 480,532 / 362, kit 33,584 / 17, frame p50 22 ms (main 453,814 / 349, 33 ms).
  m_junta_cusco: { sceneTriangles: 505_000, sceneDrawCalls: 385, kitTriangles: 39_000, kitDrawCalls: 19 },
  // Moche valley opening on the 320 m map (the 256 m transect stretched ×1.25): the canal, the huacas, the
  // works' quarries and the starting column. 2026-12-10 software: 530,520 / 352 (kit 115,228 / 22); the
  // 550k / 125k cap leaves ~4 % / 8 % headroom. The late view measures 501,740 / 429 (kit 113,132 / 10) and
  // the plaza battle 486,085 / 415 (kit 94,864 / 10). The 2026-12-05 hardware note below predates the 320 m
  // stretch and the Luna's works.
  // 2026-12-05: the bench waits for the algarrobo and sauce tree kits, which the kit counter includes:
  // 98,356 / 22 hardware, 88,624 / 22 software (the 12k / 8 cap predated them). The scene measured 765,774 /
  // 278 with `--gpu` (ground cover 200k, 16 rigged units 152k); with the cover culled to the view and far
  // rigs (units 51k): 460,018 / 278 hardware, 436,076 / 275 software. Ratcheted to ~7 % / 6 % headroom.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 490,791 / 350.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  m3_moche_recuay: { sceneTriangles: 550_000, sceneDrawCalls: 375, kitTriangles: 125_000, kitDrawCalls: 24 },
  // Wari highland opening: the basin, the andenes, the complex and the highland kit. Measured
  // 402,391 / 202 with 85,910 / 16 kit after the Wari household dressing (#679) took the kit from 12 to
  // 16 draws; the scene is two calls over §7's 200-call target. The 20-call cap keeps the fieldstone prop's two and 12 % call headroom
  // (the 100k triangle cap is 16 % over the measured kit).
  // The andes fieldstone prop adds two kit draws (colour + shadow) to every highland row.
  // 2026-12-12, after the 320 m redesign: the opening is the sparse capital core, Conchopata and the Baúl
  // frontier, measured at 370,065 / 171 with a 70,506 / 10 kit on SwiftShader. The old 480k / 228 cap is
  // kept as headroom; the hardware run is pending (SwiftShader is not a GPU benchmark).
  m4_wari: { sceneTriangles: 480_000, sceneDrawCalls: 228, kitTriangles: 100_000, kitDrawCalls: 20 },
  // Yahuar Pampa opening: Cusco, the pampa and the Chanca heights. Measured ~682k / 362; over the 600k target.
  // This row was a 0/0 placeholder: the andes molle/sauce kit and the Chanca household dressing (#685)
  // draw in the measured frame as 73,708 tris / 11 calls. The 85k/15 caps keep ~15 % and the fieldstone prop's two calls.
  // 2026-12-05 (`--gpu`, after the ground cover was culled to the view): main measured 601,139 / 342 with an
  // 86,102 / 16 kit, already over the kit cap. The four-act rebuild (the Killke town round the Inticancha, the
  // Carmenca works and their crews, a morning light) measures 580,295 / 367; the clearings round the House of
  // the Sun reseat the trees, 89,332 / 16 kit. Scene cap ratcheted to 640k (~10 %), the kit cap re-recorded at
  // 95k / 17.
  // 2026-12-07 (`--gpu`, period battles): the Cusco defenders grow from 9 to 21 and the Ichupampa garrison from
  // 7 to 14 (docs/design/batallas-de-epoca.md). Each soldier is a skinned rig of ~5 draws with its shadow, so the
  // opening measures 626,183 / 453 (45 rigs). Re-recorded at 660k / 495 (~5 % / ~9 %).
  // 2026-12-27 (`--gpu`, five acts): Viracocha's court, the two captains and the watchers stand in this view as real
  // units. Measured 680,352 / 572 against 619,554 / 477 on main the same day; ~7 % over.
  m5_yahuar_pampa: { sceneTriangles: 730_000, sceneDrawCalls: 610, kitTriangles: 95_000, kitDrawCalls: 17 },
  // Chimú north-coast opening: the camp, Paramonga and the canal. Measured ~499k / 273; first-pass cap.
  // The Chimú household dressing (#685) brings the kit to 13,792 / 6; the old 3-call cap predated it,
  // and the 8-call cap leaves two calls of headroom.
  // 2026-12-06 (`--gpu`, the four-act rebuild: the ciudadela wall, the crew's heaps at the intake, a morning
  // light): 425,747 / 256 with a 14,776 / 6 kit. Ratcheted to 470k / 282 (~10 %).
  // 2026-12-07: the north coast now plants algarrobo (huarango) instead of the generic broad crown, so the
  // coastal pack's huarango draws here as at Caral and Lima: 73,872 / 14 (software). Scene 444,091 / 243.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 537,177 / 314.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-24 (`--gpu`, La Guerra del Norte): the prince opens the war with 36 real fighters, the first host stands
  // across the ford and the map holds four green valleys, so the crops and groves of Paramonga fill the view.
  // Measured 632,044 / 557 with a 104,280 / 30 kit; re-recorded ~5 % / ~7 % over.
  // 2026-12-30 (`--gpu`, after the Inca art passes: Chan Chan's sectors, dress by rank, tents, sourced plants):
  // measured 918,542-921,974 / 329 with a 43,956 / 48 kit. Raised ~5 % / ~8 % over because the frame holds on an
  // integrated GPU (UHD 770, quiet machine): 22.0 ms p50 at medium and 27.6 ms at high, against the 30 FPS target.
  m6_chimu_inca: { sceneTriangles: 970_000, sceneDrawCalls: 595, kitTriangles: 110_000, kitDrawCalls: 52 },
  // Inca civil war opening: the Quito camp and Quipaipan. Measured 689,709 / 418; over the 600k target.
  // This row was a 0/0 placeholder: the pampa keeps primitive broad/needle trees, but the Inca household
  // dressing (#679) draws at the measured frame as 1,552 tris / 4 calls (four LOD draws, no shadow pass).
  // The 2.5k/6 caps cover it plus headroom for one more draw.
  // 2026-12-06: main already measured 840,274 / 374 (`--gpu`), over the 745k cap; the four-act rebuild (the
  // qollqa works and porters by the camp, two more workers) measures 842,430 / 421 (`--gpu`) and 776,204 / 401
  // in software. Re-recorded at 930k / 465 (~10 % over the GPU figure). Over the 600k target, as before.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 913,272 / 555.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 320 m map (2026-12, PR #888): the Cotabamba, the ford, the narrow bridge and the Quiuipay quarries draw
  // ~597 calls at the opening (739k tris); re-recorded from 595, as the 256 m caps were before.
  // 2026-12-27 (software, five acts): the whole army stands at the opening, 64 real fighters with no workers;
  // measured 744,471 / 815. ~5 draws per added rig (no instancing); calls re-recorded ~7 % over.
  // The Andean trees since 2026-12-30: kit 33,694 / 15 measured.
  m6b_guerra_civil: { sceneTriangles: 930_000, sceneDrawCalls: 870, kitTriangles: 42_000, kitDrawCalls: 18 },
  // La Independencia on its own 320 m map, five acts (2026-12-29, `--gpu`): opening 510,816 / 346, kit 12,600 / 2.
  // 2026-12-31 (`--gpu`), natural light, the totora of the lake and the open bivouac: 668,952 / 351, kit 164,360 / 4.
  m8_independencia: { sceneTriangles: 715_000, sceneDrawCalls: 390, kitTriangles: 175_000, kitDrawCalls: 4 },
  // Cusco 1536 opening: its own basin/Sacsayhuamán field, the city, the camp and the highland kit.
  // Measured 760,532 / 604 with 87,542 / 12 kit at ratification. The current structural pass reads
  // 640,346 / 389 with 71,454 / 16 kit after the Inca household dressing (#679). The scene cap is not
  // re-ratcheted here: the drop is not attributable to this dress-only diff and a scene tightening needs
  // its own hardware `--gpu --frames` check. The 20-call kit cap leaves two calls. Four acts (2026-12-06): main
  // read 787,958 / 410; Manco's qollqa works, their porters and the levelled pircas pad read 805,873 / 437, so
  // the scene cap moves to 830k (the late view stays under its own).
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 871,949 / 594.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-14 (320 m redesign, software): measured 765,804 / 572, kit 23,400 / 15; cap ratcheted to 810k / 620.
  // 2026-12-29 (`--gpu`), five acts on its own city: 682,018 / 190, kit 14,280 / 2.
  m_cusco_1536: { sceneTriangles: 740_000, sceneDrawCalls: 220, kitTriangles: 18_000, kitDrawCalls: 4 },
  // Breña opening: the Mantaro valley, the communities and the highland kit. The mission heightfield
  // reshapes the scatter into 14 species objects (one carries two materials): measured 676k-682k / 598
  // with 44k-50k / 15 kit. The camp dressing measures 73,050 / 18; the 22-call cap leaves two.
  // 2026-12-29 (`--gpu`), five acts on the 320 m valley: 317,489 / 182, kit 16,240 / 2.
  m_brena: { sceneTriangles: 400_000, sceneDrawCalls: 260, kitTriangles: 60_000, kitDrawCalls: 12 },
  // Phase 1 mission-scoped heightfields: each reused site now has its own relief, so its opening is measured
  // on its own field instead of inheriting the base site's cap. The kit caps keep the same generous headroom
  // as the other missions, because the visible instance count varies a few percent between runs.
  // Lima 1821 opening on the Rímac oasis field: the irrigated plain carries the same grove density as
  // m_lima. Measured 784k-882k / 710 with 63k-160k / 18 kit (the kit count follows the grove LOD mix). The
  // camp dressing measures 81,572 / 21; the 23-call cap leaves two.
  m_lima_1821: { sceneTriangles: 950_000, sceneDrawCalls: 780, kitTriangles: 190_000, kitDrawCalls: 23 },
  // Miraflores 1881: the city and the defence line over the same oasis plain. Measured 727k-819k / 546
  // with 64k-178k / 13-18 kit (the grove LOD mix varies; the camp dressing adds the republican sets).
  // Four acts (2026-12-08, `--gpu`, the `linea` phase, no works standing yet): 582,256 / 419 with 79,868 / 21 kit
  // (18 objects; software 543,476 / 408 with 69,808 / 13), so the kit call cap rises to 22.
  // 2026-12-29 (`--gpu`), five acts on its own plain: 454,571 / 211, kit 10,740 / 10.
  // 2026-12-31, towns, forts and crops of the republic: 654,290 / 161.
  m_miraflores: { sceneTriangles: 700_000, sceneDrawCalls: 300, kitTriangles: 60_000, kitDrawCalls: 16 },
  // Callao 1824 on the bay field: the Real Felipe and the royalist garrison. Measured 725,170-728,950 / 679-683
  // with 37,680-39,972 / 18. The patriot and royalist camps measure 32,916 / 21; the 23-call cap leaves two.
  // 2026-12-28 (`--gpu`), five acts: the relief battalions, the sap and the boats; measured 828,620 / 776, kit 33 calls
  // (main already drew 33).
  m_real_felipe: { sceneTriangles: 885_000, sceneDrawCalls: 830, kitTriangles: 60_000, kitDrawCalls: 36 },
  // Tarapacá 1879 in the inland quebrada: measured 569,480-569,816 / 502-505 with 2,160 / 2 kit.
  // 2026-12-29 (`--gpu`), five acts on its own 320 m valley, with trees along the water: 393,334 / 322, kit 9,064 / 18.
  m_tarapaca: { sceneTriangles: 470_000, sceneDrawCalls: 380, kitTriangles: 14_000, kitDrawCalls: 20 },
  // Vilcabamba 1572 in the cloud-forest valley (amazon region, no GLB tree kit). The wet Urubamba and
  // the visual-only canopy bands cost structure but no new asset: measured 680,044 / 499 with 644 trees
  // (244 gatherable + 400 decorative). The Inca household dressing (#679) adds four LOD draws: kit
  // 1,552 / 4, so the 6-call cap leaves two. The cap is raised for the selva pilot only (roadmap §10).
  m_vilcabamba: { sceneTriangles: 630_000, sceneDrawCalls: 140, kitTriangles: 5_000, kitDrawCalls: 6 },
  // Late views of the seven D3 missions: each fields its own roster at the site (14 opening troops against
  // 14 of the kinds its enemy waves bring; `ROSTER_LATE_MISSIONS`). Two SwiftShader passes on 2026-12-01
  // read within 0.5 % (scene tris / calls, kit tris / calls); the scene caps keep ~5 % tris and ~8 % calls,
  // the kit caps keep each opening's (the grove LOD mix moves the kit count between runs).
  // Lima 1821: 1,169,039 / 641, kit 108,964 / 13. The heaviest of the seven (over m6b late's 1.01M).
  m_lima_1821_late: { sceneTriangles: 1_230_000, sceneDrawCalls: 700, kitTriangles: 190_000, kitDrawCalls: 23 },
  // Miraflores: 924,717 / 502-503, kit 50,480 / 16.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 712,402 / 613.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-29 (`--gpu`), five acts: 607,238 / 433, kit 6,064 / 10.
  // 2026-12-31, towns, forts and crops of the republic: 880,516 / 449.
  m_miraflores_late: { sceneTriangles: 940_000, sceneDrawCalls: 500, kitTriangles: 60_000, kitDrawCalls: 16 },
  // Real Felipe: 942,257-942,297 / 624-626, kit 25,656 / 22; the kit call cap leaves two.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 678,629 / 727.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-28 (`--gpu`), five acts: the relief battalions, the sap and the boats; 104 rigs in view, measured
  // 929,806 / 873, p50 as Lima 1821's late view on the same machine.
  m_real_felipe_late: { sceneTriangles: 995_000, sceneDrawCalls: 935, kitTriangles: 60_000, kitDrawCalls: 36 },
  // Tarapacá: 648,623 / 357, kit 720 / 2.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 413,568 / 456.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-29 (`--gpu`), five acts: 525,615 / 503, kit 8,960 / 18.
  m_tarapaca_late: { sceneTriangles: 600_000, sceneDrawCalls: 545, kitTriangles: 14_000, kitDrawCalls: 20 },
  // Vilcabamba: 777,082 / 364; the base dressing is off-frame at the refuge, so the kit reads 0 / 0. Four acts
  // (2026-12-06), the `fardos` phase with the galgas, the cargo and the court's porters: 532,341 / 399 (main
  // 512,919 / 360); the call cap moved from 400 to 440. The x-ray silhouettes of units behind tree crowns
  // (2026-12-08, one body draw per hidden unit): 555,718 / 441 against 538,822 / 419 without; cap 440 -> 470.
  m_vilcabamba_late: { sceneTriangles: 630_000, sceneDrawCalls: 230, kitTriangles: 5_000, kitDrawCalls: 6 },
  // Cusco 1536: 856,952 / 437, kit 78,100 / 10. Four acts (2026-12-06), the `pircas` phase with the qollqas and
  // the barricades standing: 793,708 / 461 (main 756,135 / 436).
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 827,192 / 505.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-14 (320 m redesign, software): measured 790,902 / 473, kit 80,834 / 12; cap ratcheted to 835k / 510.
  // 2026-12-29 (`--gpu`), five acts on its own city: 630,263 / 219, kit 14,280 / 2.
  m_cusco_1536_late: { sceneTriangles: 690_000, sceneDrawCalls: 250, kitTriangles: 18_000, kitDrawCalls: 4 },
  // Breña: 984,606-984,726 / 559-562, kit 78,630 / 18.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 778,881 / 659.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-29 (`--gpu`), five acts: 403,195 / 230, kit 30,660 / 10.
  m_brena_late: { sceneTriangles: 500_000, sceneDrawCalls: 310, kitTriangles: 60_000, kitDrawCalls: 16 },
  // Túpac Amaru opening on the 256 m valley: the camp, the chapel, the starting column and the highland
  // kit. Measured 521,318/491 before the late-era site/kit rebuild (621e3fae) and 573,562-575,966/455-458
  // after it (18,644/12 kit before the dressing). The current pass measures 15,106-17,760 / 12-16 kit with
  // the rebel camp dressing; the 20-call cap leaves the fieldstone prop's two calls. 595k gives 3.3% headroom and
  // stays under §7's 600k target; the call count is over §7's 200 target.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 595,397 / 461.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // The 320 m valley (2026-12-28): 472,541 / 369 with 38,374 / 16 kit, its willows by the rivers.
  // 2026-12-30 (`--gpu`), natural light and the straw villages: 474,171 / 331 (main 471,381 / 367), kit 42,120 / 18.
  // 2026-12-31, the Cusco's own city; a larger keepout rolls the trees anew (`--gpu`): 488,637 / 381, kit 49,522 / 18,
  // frame p50 29 ms (main 474,171 / 331, kit 42,120, 33 ms).
  m7_tupac_amaru: { sceneTriangles: 515_000, sceneDrawCalls: 400, kitTriangles: 53_000, kitDrawCalls: 18 },
  // The huacas plaza under Recuay pressure: measured ~721k / 568; still over art-direction §7's 600k target.
  // Kit 4,172 / 6 with the Moche household dressing (#679); since the regional ground and trees (#759) the late
  // view holds the coastal grove: 68,072 / 10 on 2026-12-08, capped ~7 % over like the opening.
  m3_moche_recuay_late: { sceneTriangles: 770_000, sceneDrawCalls: 600, kitTriangles: 125_000, kitDrawCalls: 12 },
  // The Wari frontier with its line and Tiahuanaco influence. The 320 m redesign adds Conchopata, the
  // capital's sectors and Cerro Baúl: remeasured 2026-12-12 at 451,253 / 368 with a 107,690 / 6 kit on
  // SwiftShader, capped ~5 % over (the hardware re-run is pending).
  m4_wari_late: { sceneTriangles: 525_000, sceneDrawCalls: 375, kitTriangles: 110_000, kitDrawCalls: 12 },
  // The Inca counterattack on the Chanca heights: measured ~761k / 521; over the 600k target. The same
  // trees + Chanca dressing kit measures 86,738 / 14 late; the 0/0 placeholder becomes 100k/16 with the
  // same ~15 % triangle headroom.
  // 2026-12-05 (`--gpu`, the four-act rebuild): 511,759 / 434 with an 85,956 / 13 kit; ratcheted to
  // 565k / 480 (~10 %).
  // 2026-12-07 (`--gpu`, period battles): the doubled garrison stands in this view; 553,005 / 516 (69 rigs at
  // ~5 draws each). Re-recorded at 580k / 550 (~5 % / ~7 %).
  // 2026-12-27 (`--gpu`): main had already grown past the cap (697,592 / 536); the five acts add 35k / 25 with the
  // captains and the court: 732,511 / 561. Re-recorded ~7 % over.
  m5_yahuar_pampa_late: { sceneTriangles: 785_000, sceneDrawCalls: 600, kitTriangles: 100_000, kitDrawCalls: 18 },
  // The peak of the battle (`--stage=battle`, `BATTLE_STAGES`): the Carmenca and western columns in host order
  // against the Cusco defenders, 77 rigs on screen. First measured 2026-12-07 (`--gpu`): 669,714 / 549 with a
  // 57,604 / 10 kit. Over §7's targets like every battle view; the rigs are ~64 % of the calls (no instancing,
  // see the plan's crowd-rendering step). Caps ~7 % / ~9 % over. The x-ray silhouettes of units behind tree
  // crowns (2026-12-08): 729,450 / 588 against 711,966 / 554 without; the triangle cap moved to 760,000.
  // 2026-12-22 (software renderer, the redesign): 808,132 / 601 against 702,918 / 473 on main. The assault grew from 32
  // to 50 Chancas, and Chañan Curi Coca's neighbours stand with the defenders. Caps ~5 % / ~8 % over.
  // 2026-12-27 (`--gpu`, five acts): 34 + 20 Chancas, the captains and the people on the hills: 882,917 / 739 against
  // 734,092 / 595 on main. Re-recorded ~7 % / ~8 % over.
  m5_yahuar_pampa_battle: { sceneTriangles: 945_000, sceneDrawCalls: 800, kitTriangles: 95_000, kitDrawCalls: 17 },
  // Each mission's battle peak (`--stage=battle`, `BATTLE_STAGES`): its own authored waves in period order,
  // fired through `Mission.runTrigger`. First measured 2026-12-07 (`--gpu`); caps ~7 % (tris) / ~8 % (calls) over.
  // m3_moche_recuay: 403,280 / 327, 34 rigs.
  m3_moche_recuay_battle: { sceneTriangles: 510_000, sceneDrawCalls: 440, kitTriangles: 100_000, kitDrawCalls: 12 },
  // m6_chimu_inca: 603,069 / 441, 60 rigs.
  // 2026-12-30: 631,194 / 179 with a 28,840 / 28 kit; 20.1 ms p50 at medium. Only the kit draws are re-recorded.
  m6_chimu_inca_battle: { sceneTriangles: 650_000, sceneDrawCalls: 480, kitTriangles: 98_000, kitDrawCalls: 31 },
  // m6b_guerra_civil: 853,544 / 475, 83 rigs.
  // 2026-12-27 (software, five acts): the opening of the day at Huanacu-pampa; measured 842,442 / 745, ~7 % over.
  // The Andean trees since 2026-12-30: kit 30,668 / 8 measured.
  m6b_guerra_civil_battle: { sceneTriangles: 915_000, sceneDrawCalls: 800, kitTriangles: 38_000, kitDrawCalls: 10 },
  // m_lima, Quizu's column in the street of the ford (2026-12-30, `--gpu`): 602,756–658,656 / 232–254, kit 60,756 / 22.
  m_lima_battle: { sceneTriangles: 735_000, sceneDrawCalls: 285, kitTriangles: 68_000, kitDrawCalls: 26 },
  // m_cusco_1536, Hernando on the plain of Ollantaytambo (2026-12-29, `--gpu`): 474,399 / 57, kit 14,280 / 2.
  m_cusco_1536_battle: { sceneTriangles: 540_000, sceneDrawCalls: 90, kitTriangles: 18_000, kitDrawCalls: 4 },
  // m_vilcabamba, the assault on Huayna Pucará (2026-12-30, `--gpu`): 467,910 / 57. Opening 550,191 / 99, late 551,231 / 177.
  m_vilcabamba_battle: { sceneTriangles: 540_000, sceneDrawCalls: 90, kitTriangles: 2_500, kitDrawCalls: 6 },
  // m7_tupac_amaru, Del Valle before the wall (2026-12-28): 484,977 / 296 with 40,764 / 9 kit.
  // 2026-12-30 (`--gpu`): 546,110-560,856 / 293-324, frame p50 31 ms (main 519,242 / 359, 48 ms).
  // 2026-12-31 (`--gpu`): 570,739 / 343, kit 50,910 / 8, frame p50 36 ms.
  m7_tupac_amaru_battle: { sceneTriangles: 600_000, sceneDrawCalls: 360, kitTriangles: 54_000, kitDrawCalls: 11 },
  // Umachiri, the king's infantry in the Llalli (`t_acto5`, `t_cubrir`; 2026-12-28, software): 455,042 / 366, kit
  // 12,320 / 2.
  // 2026-12-30 (`--gpu`): the camera follows the fight, so runs differ: 334,335-545,728 / 199-461, kit 27,966 / 10 (main
  // 24,880 / 10), frame p50 43-76 ms (main 74 ms).
  m_junta_cusco_battle: { sceneTriangles: 585_000, sceneDrawCalls: 495, kitTriangles: 30_000, kitDrawCalls: 11 },
  // m_lima_1821: 838,770 / 692, 74 rigs. 2026-12-07: the battle row is Canterac against the siege line
  // (`t_acto4`), framed on the groves east of the battery: 861,606 / 639, kit 81,112 / 20.
  m_lima_1821_battle: { sceneTriangles: 900_000, sceneDrawCalls: 750, kitTriangles: 84_000, kitDrawCalls: 21 },
  // m8_independencia: Canterac's charge at the mouth of the strait (2026-12-29, `--gpu`): 223,756 / 70.
  // 2026-12-31 (`--gpu`), natural light, the totora of the lake and the open bivouac: 374,162 / 82.
  m8_independencia_battle: { sceneTriangles: 400_000, sceneDrawCalls: 100, kitTriangles: 175_000, kitDrawCalls: 4 },
  // m_real_felipe: 561,195 / 557, 59 rigs.
  // 2026-12-28 (`--gpu`), five acts: 857,180 / 776, kit 24,480 / 33.
  m_real_felipe_battle: { sceneTriangles: 915_000, sceneDrawCalls: 830, kitTriangles: 29_000, kitDrawCalls: 36 },
  // m_tarapaca: 339,944 / 286, 55 rigs.
  // 2026-12-29 (`--gpu`), the two fronts of Act II: 323,142 / 227, kit 6,864 / 14.
  // 2026-12-31, towns, forts and crops of the republic: 374,748 / 280.
  m_tarapaca_battle: { sceneTriangles: 402_000, sceneDrawCalls: 310, kitTriangles: 12_000, kitDrawCalls: 16 },
  // 2026-12-29 (`--gpu`), five acts, the assault on both forts: 263,448 / 138, kit 1,440 / 2.
  // 2026-12-31, towns, forts and crops of the republic: 591,048 / 179.
  m9_guerra_pacifico_battle: { sceneTriangles: 635_000, sceneDrawCalls: 195, kitTriangles: 4_000, kitDrawCalls: 4 },
  // m_miraflores: 732,571 / 634, 70 rigs.
  // 2026-12-29 (`--gpu`), five acts: 486,942 / 259, kit 10,740 / 10; the camera sees part of the line.
  m_miraflores_battle: { sceneTriangles: 785_000, sceneDrawCalls: 560, kitTriangles: 60_000, kitDrawCalls: 16 },
  // m_brena: 708,937 / 505 at the ambush, galgas standing (2026-12-08); the works add kit draw calls.
  // 2026-12-29 (`--gpu`), Marcavalle at the start of Act III: 239,263 / 70, kit 16,240 / 2.
  // 2026-12-31, towns, forts and crops of the republic: 656,689 / 383.
  m_brena_battle: { sceneTriangles: 705_000, sceneDrawCalls: 410, kitTriangles: 60_000, kitDrawCalls: 12 },
  // The surrender of Chan Chan: measured ~765k / 516; over the 600k target. The Chimú household dressing
  // (#685) measures 13,976 / 6 late; the call cap matches the opening's 8.
  // 2026-12-06 (`--gpu`, Act IV: the bank and the finished Inca centre with its officials beside the
  // capitulated city): 545,190 / 477 with a 14,696 / 6 kit; ratcheted to 600k / 525 (~10 %).
  // 2026-12-07: the huarango grove (see the opening row) measures 70,476 / 14 late; scene 571,802 / 482.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 654,944 / 539.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // 2026-12-24 (`--gpu`, the surrender in the valley of Chimu): 675,216 / 451 with a 55,368 / 22 kit.
  // 2026-12-30: 754,512 / 277 with a 44,452 / 32 kit; 18.6 ms p50 at medium. ~5 % / ~9 % over.
  m6_chimu_inca_late: { sceneTriangles: 795_000, sceneDrawCalls: 580, kitTriangles: 85_000, kitDrawCalls: 35 },
  // The battle of Quipaipan: measured ~967k / 673 before the mission-scoped arroyo and field. The late scene
  // includes the 0.5 s opening garrison (`t_guarnicion`); the probe disables the intro guard so the settle
  // updates advance the mission and it is always present. Idle runs measure 1,011,049 / 722 (five runs);
  // under load the row stays at 724-726, so the 740 draw cap keeps ~2% headroom. The 1,025k triangle cap
  // covers 1,011k. Over 600k. The same Inca household dressing measures 640 / 4 late; 2.5k/6 covers both.
  // 2026-12-06, the four-act rebuild with the late scene set to `quiuipay` (the qollqas and the finished camp):
  // 836,032 / 451 (`--gpu`; main 838,786 / 550) and 790,852 / 447 in software. Ratcheted to 920k / 500.
  // 2026-12-07 (`--gpu`, period battles rollout): the doubled garrison stands in this view; measured 886,478 / 531.
  // ~5 draws per added rig (no instancing); re-recorded ~7 % over.
  // The Andean trees since 2026-12-30: kit 56,424 / 8 measured.
  m6b_guerra_civil_late: { sceneTriangles: 920_000, sceneDrawCalls: 570, kitTriangles: 70_000, kitDrawCalls: 10 },
  // Quinua with the tents pitched (2026-12-29, `--gpu`): 356,018 / 226.
  // 2026-12-31 (`--gpu`), natural light, the totora of the lake and the open bivouac: 494,726 / 219.
  m8_independencia_late: { sceneTriangles: 530_000, sceneDrawCalls: 260, kitTriangles: 175_000, kitDrawCalls: 4 },
  // Act V with the wall of Combapata standing (2026-12-28): 422,116 / 240 with 46,776 / 6 kit.
  // The Junta's city by day (2026-12-31, `--gpu`): 468,725 / 299, kit 27,508 / 8, frame p50 40 ms.
  m_junta_cusco_late: { sceneTriangles: 495_000, sceneDrawCalls: 320, kitTriangles: 30_000, kitDrawCalls: 9 },
  m7_tupac_amaru_late: { sceneTriangles: 450_000, sceneDrawCalls: 260, kitTriangles: 50_000, kitDrawCalls: 8 },
  // Arica on its own 320 m plaza, five acts (2026-12-29, `--gpu`): opening 274,950 / 157, kit 1,440 / 2 (nothing grows there).
  // 2026-12-31, towns, forts and crops of the republic: 408,792 / 143.
  m9_guerra_pacifico: { sceneTriangles: 440_000, sceneDrawCalls: 190, kitTriangles: 4_000, kitDrawCalls: 4 },
  // The crowd staged in the town: 320,810 / 237.
  // 2026-12-31, towns, forts and crops of the republic: 492,506 / 242.
  m9_guerra_pacifico_late: { sceneTriangles: 530_000, sceneDrawCalls: 280, kitTriangles: 4_000, kitDrawCalls: 4 },
};
/**
 * `--stage=battle`: the battle at its peak, from the mission's own authored waves fired through
 * `Mission.runTrigger` (not a hand-staged roster), played `seconds` so the formed hosts stand on their halt
 * line, and framed at `focus` (world metres).
 */
const BATTLE_STAGES = {
  // Act II: the Carmenca and western columns (34 + 20 Chancas in host order) against the Cusco defenders.
  // Carmenca, authored at (139, 142) on 256 m and stretched onto the 320 m pilot map.
  m5_yahuar_pampa: {
    triggers: ['t_asalto', 't_columna_campo', 't_oeste'],
    seconds: 22,
    focus: { x: 173.75, z: 177.5 },
  },
  // Without `focus`, the view frames the centroid of the men the triggers brought on, after `seconds`.
  // The Recuay party on the highland route. 't_templo' brought the battle until #798 moved the waves out of
  // the temple acts; since then it raised no men and the view framed the map corner (0, 0).
  m3_moche_recuay: { triggers: ['t_frontera'], seconds: 20 },
  m6_chimu_inca: { triggers: ['t_valle', 't_ola2'], seconds: 15 },
  m6b_guerra_civil: { triggers: ['t_dia_formado', 't_ola2'], seconds: 15 },
  // Act V: Quizu's column in the street of the ford, with the hidden horse.
  m_lima: { triggers: ['t_acto4', 't_acto5', 't_cruza'], seconds: 26, focus: { x: 168, z: 160 } },
  // Act V: Hernando's infantry and horsemen on the plain of Ollantaytambo, under the terraces.
  m_cusco_1536: { triggers: ['t_acto5', 't_llegan', 't_caballeria'], seconds: 15, focus: { x: 72, z: 206 } },
  // Act III: the assault from the heights on the fort.
  m_vilcabamba: { triggers: ['t_resistir', 't_asalto'], seconds: 15, focus: { x: 238, z: 156 } },
  m7_tupac_amaru: { triggers: ['t_acto5', 't_del_valle'], seconds: 15 },
  m_junta_cusco: { triggers: ['t_acto5', 't_cubrir'], seconds: 15 },
  m_lima_1821: { triggers: ['t_acto4'], seconds: 15 },
  m8_independencia: { triggers: ['t_acto2_a1_suarez', 't_canterac'], seconds: 15, focus: { x: 112, z: 122 } },
  m_real_felipe: { triggers: ['t_salidas_oleadas'], seconds: 15 },
  m_tarapaca: { triggers: ['t_acto2', 't_ramirez_sigue', 't_arteaga_sigue'], seconds: 15 },
  // March has to end first: its ships and gangs are gone by June.
  m9_guerra_pacifico: { triggers: ['t_fuera', 't_acto2', 't_acto3_a2_norte'], seconds: 15 },
  m_miraflores: { triggers: ['t_fuego', 't_contra1', 't_rechazo1'], seconds: 15 },
  m_brena: { triggers: ['t_acto3'], seconds: 15 },
};

/** Late views staged from the mission's own roster (see the late branch below). */
const ROSTER_LATE_MISSIONS = [
  'm_lima_1821',
  'm_miraflores',
  'm_real_felipe',
  'm_tarapaca',
  'm_vilcabamba',
  'm_cusco_1536',
  'm_brena',
];
const KIT_NAMES = /^(trees_kit_|props_kit_|fauna_(deer|riparian_bird)_(body|leg|wingL|wingR)$)/;
const HIGHLAND_KIT_MISSIONS = new Set([
  'm2_chavin',
  'm4_wari',
  'm7_tupac_amaru',
  'm_junta_cusco',
  'm_cusco_1536',
  'm_brena',
]);

const { base, close } = await withViteServer();
const browser = await launchChromium();
let failed = false;
try {
  const page = await (await browser.newContext({ viewport: { width: viewWidth, height: viewHeight } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/?mission=${mission}&intro=0&fog=0&seed=777`, { waitUntil: 'networkidle' });
  await page.waitForFunction(
    (id) => {
      const g = window.game;
      if (!g?.mission) return false;
      if (id === 'm2_chavin') return (g.scene.getObjectByName?.('chavin_city_lod0')?.children.length ?? 0) > 0;
      if (id === 'm_lima') return !!g.colonialCity?.group?.parent && !!g.trees?.hasKit?.('sauce');
      if (id === 'm_junta_cusco' || id === 'm7_tupac_amaru') {
        return !!g.landmark?.getObjectByName('colonial_site');
      }
      if (id === 'm3_moche_recuay') {
        return (
          !!g.landmark?.getObjectByName('moche_site') && !!g.trees?.hasKit?.('algarrobo') && !!g.trees.hasKit('sauce')
        );
      }
      if (id === 'm4_wari') {
        if (
          !g.landmark?.getObjectByName('wari_site') ||
          !(g.settlementDressing ?? []).every((d) => d.attached !== false)
        ) {
          return false;
        }
      }
      if (id === 'm5_yahuar_pampa') {
        // The pampa keeps primitive broad/needle trees, not a GLB kit: wait for the site and dressing.
        if (
          !g.landmark?.getObjectByName('chanca_site') ||
          !(g.settlementDressing ?? []).every((d) => d.attached !== false)
        ) {
          return false;
        }
      }
      if (id === 'm6_chimu_inca' && !g.landmark?.getObjectByName('chimu_site')) return false;
      if (id === 'm6b_guerra_civil') {
        // The pampa keeps primitive broad/needle trees, not a GLB kit: wait for the site and dressing.
        if (
          !g.landmark?.getObjectByName('cusco_inca_site') ||
          !(g.settlementDressing ?? []).every((d) => d.attached !== false)
        ) {
          return false;
        }
      }
      if (id === 'm8_independencia') {
        if (
          !g.landmark?.getObjectByName('independence_site') ||
          !(g.settlementDressing ?? []).every((d) => d.attached !== false)
        ) {
          return false;
        }
      }
      if (id === 'm_cusco_1536' || id === 'm_brena') {
        if (
          !g.landmark?.getObjectByName(id === 'm_cusco_1536' ? 'cusco_inca_site' : 'independence_site') ||
          !(g.settlementDressing ?? []).every((d) => d.attached !== false)
        ) {
          return false;
        }
      }
      if (id === 'm_tambotoco') return !!g.landmark?.getObjectByName('ayllu_site')?.userData.heroesReady;
      if (id === 'm9_guerra_pacifico' && !g.landmark?.getObjectByName('arica_site')) return false;
      // Wait for every kit family the mission's vegetation pack draws: a half-loaded batch measured a
      // different scene. Packs without kits (amazon, inland skirmish) only wait for the settlement dressing.
      const pack = g.vegetationPack;
      const required = pack === 'caral' ? ['algarrobo', 'sauce'] : pack === 'andes' ? ['molle', 'pacay', 'sauce'] : [];
      for (const variant of required) if (!g.trees?.hasKit?.(variant)) return false;
      for (const species of ['deer', 'riparian_bird']) {
        if (g.wildlife?.species?.().has(species) && !g.wildlife.hasKit(species)) return false;
      }
      if (g.mapProfile?.quarryStyle && !g.quarries?.model) return false;
      if (g.mapProfile?.berryShrub === 'pacae' && !g.pacae?.model) return false;
      return (g.settlementDressing ?? []).every((d) => d.attached !== false);
    },
    mission,
    { timeout: 90_000 },
  );
  if (mission === 'm_tambotoco' || HIGHLAND_KIT_MISSIONS.has(mission)) await waitForHighlandKits(page);
  await page
    .locator('.ed-primary', { hasText: 'COMENZAR' })
    .first()
    .click({ timeout: 5000 })
    .catch(() => {});
  // The site's crews load after the site exists; a half-armed crew measured a different scene. The opening is
  // an empty terrace (the Act III camp crew has no one yet), so wait for any armed crew: Pueblo Nuevo's.
  if (mission === 'm1_caral') {
    await page.waitForFunction(
      () =>
        (window.game?.siteCrews ?? []).some((crew) => crew.count > 0) &&
        !!window.game?.landmark?.getObjectByName('caral_city_lod0') &&
        !!window.game?.landmark?.getObjectByName('caral_city_lod1'),
      null,
      { timeout: 30_000 },
    );
  }
  await page.waitForTimeout(2000);
  const result = await page.evaluate(
    ({ kitPattern, stage, mission, quality, attribute, rosterLate, battle }) => {
      const g = window.game;
      const kit = new RegExp(kitPattern);
      // Pin the requested preset (same call as bench.mjs: it does not persist the choice) and freeze the
      // governor, which would otherwise downgrade before the sample starts. The preset applies the
      // pack's own LOD0 radius through Game.kitLod0RadiusFor.
      g.qualityGovernor.setUserQuality(quality);
      g.qualityGovernor.update = () => {};
      let p = g.playerCenter(0);
      if (stage === 'camp') {
        g.setSitePhase('foundation');
        const site = g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 });
        p = { x: site.x - 10, z: site.z + 30 };
      }
      if (stage === 'battle') {
        // The act card the first wave opens would hold the mission clock: play the battle through it.
        g.isCinematicActive = () => false;
        // The mission card pauses the match: play it, or the columns stand at their spawn.
        if (g.getPaused()) g.togglePause();
        const before = new Set(g.units.keys());
        for (const id of battle.triggers) {
          // A renamed trigger would otherwise leave the bench measuring half the battle in silence.
          if (!g.mission.runTrigger(id)) throw new Error(`battle trigger '${id}' does not exist in ${mission}`);
        }
        let t = 1;
        for (let i = 0; i < battle.seconds * 20; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
        const fresh = [...g.units.values()].filter((u) => !before.has(u.id) && !u.dead);
        // Without men the centroid is the map corner and the bench would measure an empty view as the battle.
        if (!battle.focus && fresh.length === 0) {
          throw new Error(`battle triggers ${battle.triggers.join(', ')} raised no units in ${mission}`);
        }
        p = battle.focus ?? {
          x: fresh.reduce((sum, u) => sum + u.pos.x, 0) / Math.max(1, fresh.length),
          z: fresh.reduce((sum, u) => sum + u.pos.z, 0) / Math.max(1, fresh.length),
        };
      }
      if (stage === 'late') {
        if (g.sitePhasePlan) {
          g.setSitePhase(
            mission === 'm2_chavin'
              ? 'apogee'
              : mission === 'm_tambotoco'
                ? 'fundada'
                : mission === 'm_lima'
                  ? 'ciudad'
                  : mission === 'm6_chimu_inca'
                    ? // Act V: the crews at the new acequia, before the city that surrendered.
                      'rendicion'
                    : mission === 'm6b_guerra_civil'
                      ? // Act V: the victors' quarters at Quiuipay, by the city.
                        'quiuipay'
                      : mission === 'm_cusco_1536'
                        ? // From Act II on: what the fire left of the city.
                          'cenizas'
                        : mission === 'm_vilcabamba'
                          ? // Act V: what the fire left of the city.
                            'cenizas'
                          : mission === 'm7_tupac_amaru'
                            ? // Act V: the church in ruins and the wall of Combapata standing.
                              'muro'
                            : mission === 'm8_independencia'
                              ? // Acts IV and V: the tents on the pampa of Quinua.
                                'vivac'
                              : mission === 'm5_yahuar_pampa'
                                ? // Act IV: the House of the Sun finished on the Inticancha's ground.
                                  'coricancha'
                                : 'in_use',
          );
        }
        // The four canchas are works of their own: raise them before looking.
        if (mission === 'm_tambotoco')
          for (const id of ['cancha_q', 'cancha_ch', 'cancha_s', 'cancha_y']) g.addSiteBuild(id);
        // Tambotoco's `site` ref is Huanacaure; Act IV lives at Inticancha. Frame the four canchas
        // themselves, or the "late" view measures the shrine meadow and the settlement sits off-camera.
        const canchas =
          mission === 'm_tambotoco'
            ? [
                [247, 106],
                [271, 100],
                [264, 88],
                [260, 114],
              ]
            : null;
        const site =
          canchas === null
            ? g.resolveMissionPoint({ ref: 'site', dx: 0, dz: 0 })
            : {
                x: canchas.reduce((sum, [x]) => sum + x, 0) / canchas.length,
                z: canchas.reduce((sum, [, z]) => sum + z, 0) / canchas.length,
              };
        if (mission === 'm8_independencia') {
          // Act V: Ayacucho.
          for (let i = 0; i < 14; i++) {
            const kind = i % 5 === 0 ? 'patriota_montonera' : 'rifleman';
            g.spawnScriptedUnit(kind, 0, site.x - 15 + (i % 5) * 5, site.z + 10 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 12; i++) {
            const kind = i % 4 === 0 ? 'realista_dragon' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 10 + (i % 4) * 5, site.z - 10 + Math.floor(i / 4) * 4);
          }
        } else if (mission === 'm6b_guerra_civil') {
          // Act II: the battle of Quipaipan. `musketeer` is the legacy ranged id (hondero), not a firearm.
          for (let i = 0; i < 14; i++) {
            const kind = i % 5 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 0, site.x - 15 + (i % 5) * 5, site.z + 10 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 12; i++) {
            const kind = i % 4 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 10 + (i % 4) * 5, site.z - 10 + Math.floor(i / 4) * 4);
          }
        } else if (mission === 'm6_chimu_inca') {
          // The hosts of Chimor before their capital. `musketeer` is the legacy ranged id (hondero), not a firearm.
          for (let i = 0; i < 14; i++) {
            const kind = i % 4 === 0 ? 'rifleman' : 'soldier';
            g.spawnScriptedUnit(kind, 0, site.x - 16 + (i % 5) * 5, site.z + 10 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 12; i++) {
            const kind = i % 4 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 10 + (i % 4) * 5, site.z - 10 + Math.floor(i / 4) * 4);
          }
        } else if (mission === 'm5_yahuar_pampa') {
          // Act II: the Inca counterattack on the Chanca heights. `musketeer` is the legacy ranged id
          // (hondero in this era), not a firearm.
          for (let i = 0; i < 14; i++) {
            const kind = i % 4 === 0 ? 'rifleman' : 'soldier';
            g.spawnScriptedUnit(kind, 0, site.x - 15 + (i % 5) * 5, site.z + 10 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 12; i++) {
            const kind = i % 4 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 10 + (i % 4) * 5, site.z - 10 + Math.floor(i / 4) * 4);
          }
        } else if (mission === 'm4_wari') {
          // Act III: the frontier node with Wari workers/guardians and Tiahuanaco influence.
          for (let i = 0; i < 12; i++) {
            const kind = i % 5 === 0 ? 'wari_guardian' : i % 4 === 0 ? 'worker' : 'soldier';
            g.spawnScriptedUnit(kind, 0, site.x - 14 + (i % 4) * 5, site.z + 10 + Math.floor(i / 4) * 4);
          }
          for (let i = 0; i < 10; i++) {
            // `musketeer` is the legacy ranged id: Tiahuanaco fields honderos, not firearms.
            const kind = i % 4 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 10 + (i % 5) * 5, site.z - 10 + Math.floor(i / 5) * 4);
          }
        } else if (mission === 'm3_moche_recuay') {
          // Act II: the huacas plaza under Recuay pressure.
          for (let i = 0; i < 14; i++) {
            const kind = i % 4 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 0, site.x - 14 + (i % 5) * 5, site.z + 9 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 12; i++) {
            const kind = i % 4 === 0 ? 'musketeer' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 9 + (i % 4) * 5, site.z - 10 + Math.floor(i / 4) * 4);
          }
        } else if (mission === 'm7_tupac_amaru') {
          // The siege of Act IV: rebels on the slopes and the royalists at the Cusco.
          for (let i = 0; i < 14; i++) {
            const kind = i % 4 === 0 ? 'rifleman' : 'soldier';
            g.spawnScriptedUnit(kind, 0, site.x - 16 + (i % 5) * 5, site.z + 10 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 14; i++) {
            const kind = i % 5 === 0 ? 'realista_dragon' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 10 + (i % 5) * 5, site.z - 8 + Math.floor(i / 5) * 4);
          }
        } else if (mission === 'm9_guerra_pacifico') {
          // March has to end first: by the assault its ships, its coal and its gangs are gone.
          g.isCinematicActive = () => false;
          for (const id of ['t_fuera', 't_acto2'])
            if (!g.mission.runTrigger(id)) throw new Error(`trigger '${id}' does not exist in ${mission}`);
          if (g.getPaused()) g.togglePause();
          for (let i = 1; i <= 20; i++) g.update(0.05, i * 0.05);
          // The garrison and the Chilean infantry in the town.
          for (let i = 0; i < 12; i++) {
            const kind = i % 3 === 0 ? 'republica_defensor' : 'rifleman';
            g.spawnScriptedUnit(kind, 0, site.x - 14 + (i % 4) * 5, site.z + 10 + Math.floor(i / 4) * 4);
          }
          for (let i = 0; i < 16; i++) {
            const kind = i % 4 === 0 ? 'chile_infante' : 'soldier';
            g.spawnScriptedUnit(kind, 1, site.x + 8 + (i % 4) * 5, site.z + 6 + Math.floor(i / 4) * 4);
          }
        } else if (rosterLate) {
          // The D3 missions have no hand-staged late battle: field the mission's own roster at its site, the
          // player's opening troops against the kinds its enemy waves bring (workers and scouts excluded).
          const def = g.mission.def;
          const combat = (kind) => kind !== 'worker' && kind !== 'scout';
          const own = [...new Set((def.start?.units ?? []).map((u) => u.kind).filter(combat))];
          const foe = [
            ...new Set(
              def.triggers
                .flatMap((tr) => tr.effects)
                .filter((fx) => fx.type === 'wave' && fx.owner === 1)
                .flatMap((fx) => fx.units.map((u) => u.kind))
                .filter(combat),
            ),
          ];
          for (let i = 0; i < 14; i++) {
            g.spawnScriptedUnit(own[i % own.length], 0, site.x - 15 + (i % 5) * 5, site.z + 10 + Math.floor(i / 5) * 4);
          }
          for (let i = 0; i < 14; i++) {
            g.spawnScriptedUnit(foe[i % foe.length], 1, site.x + 10 + (i % 5) * 5, site.z - 10 + Math.floor(i / 5) * 4);
          }
        } else if (mission !== 'm_tambotoco') {
          const crowd = mission === 'm2_chavin' ? 20 : 30;
          for (let i = 0; i < crowd; i++) {
            g.spawnScriptedUnit('worker', 0, site.x - 12 + (i % 6) * 4, site.z + 18 + Math.floor(i / 6) * 3);
          }
        }
        if (canchas) {
          // Measure the Act IV settlement, not an empty meadow: the store and the four canchas.
          g.spawnScriptedBuilding('mill', 0, site.x, site.z);
          for (const [x, z] of canchas) g.spawnScriptedBuilding('house', 0, x, z);
        }
        let t = 1;
        for (let i = 0; i < 60; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
        if (mission === 'm1_caral') g.startEnvironmentalEvent('drought', true);
        g.camera.moveTo(site.x, site.z + 20, true);
        for (let i = 0; i < 40; i++) {
          g.update(0.05, t);
          t += 0.05;
        }
        p = { x: site.x, z: site.z + 20 };
      }
      g.camera.moveTo(p.x, p.z, true);
      g.camera.setHeight(54);
      // Pin every LOD manager to the measured framing, like the trees: their per-frame update depends
      // on where the camera happened to be when the loop last ran.
      const focus = g.camera.getTarget();
      g.trees.update(0, focus);
      g.quarries?.update(focus);
      g.pacae?.update(focus);
      for (const d of g.settlementDressing ?? []) d.update(focus);
      for (let i = 0; i < 120; i++) g.camera.update(1 / 30, i / 30);
      g.camera.camera.updateMatrixWorld();
      g.terrain.updateLod(g.camera.camera.position, true);
      g.groundCover?.cull(g.camera.camera);
      // Every crew, at the settled eye: the eye picks each figure's level of detail.
      for (const crew of g.siteCrews ?? []) crew.update(0, focus, g.camera.camera.position);
      for (const u of g.units.values()) u.unitView?.updateLod(g.camera.camera.position);
      // Refit the sun's shadow frustum to this view, as the frame loop does.
      g.runtime.frameShadows();
      g.sky.update(0);
      const measure = () => {
        const info = g.renderer.info;
        // Per sample: the shadow pass must be in both the full and the kit-hidden numbers, so the
        // difference isolates the kit instead of dropping the whole shadow pass.
        g.runtime.frameShadows();
        info.autoReset = false;
        info.reset();
        g.renderer.render(g.scene, g.camera.camera);
        const out = { calls: info.render.calls, triangles: info.render.triangles };
        out.camera = g.camera.camera.position.toArray().map((v) => Math.round(v));
        info.autoReset = true;
        return out;
      };
      const scene = measure();
      const kitObjects = [];
      g.scene.traverse((o) => {
        if (kit.test(o.name) && o.visible) kitObjects.push(o);
      });
      kitObjects.forEach((o) => (o.visible = false));
      const withoutKit = measure();
      kitObjects.forEach((o) => (o.visible = true));
      let attribution = null;
      if (attribute) {
        const units = [...g.units.values()];
        const unitGroups = units.map((u) => u.unitView?.view.group).filter(Boolean);
        const rigRoots = units.map((u) => u.rig?.root).filter(Boolean);
        const delta = (name, objects) => {
          const prev = objects.map((o) => o.visible);
          for (const o of objects) o.visible = false;
          const off = measure();
          objects.forEach((o, i) => (o.visible = prev[i]));
          return { name, calls: scene.calls - off.calls, triangles: scene.triangles - off.triangles };
        };
        const rows = [delta('units', unitGroups), delta('landmark', g.landmark ? [g.landmark] : [])];
        if (g.terrain?.group) rows.push(delta('terrain', [g.terrain.group]));
        if (g.groundCover?.group) rows.push(delta('ground-cover', [g.groundCover.group]));
        const crewRoots = (g.siteCrews ?? []).map((c) => c.group).filter(Boolean);
        if (crewRoots.length) {
          rows.push(delta('site-crew', crewRoots));
          // Per crew, so a costly cast or a crew that should be culled stands out.
          (g.siteCrews ?? []).forEach((c, i) => {
            if (!c.group.visible || !c.group.children.length) return;
            rows.push(delta(`  crew#${i} (${c.group.children.length} figures)`, [c.group]));
          });
        }
        // The shadow pass draws each caster again: turn them off instead of hiding the units.
        const casters = [];
        for (const root of rigRoots) {
          root.traverse((o) => {
            if (o.isMesh && o.castShadow) casters.push(o);
          });
        }
        for (const m of casters) m.castShadow = false;
        const noUnitShadow = measure();
        for (const m of casters) m.castShadow = true;
        rows.push({
          name: 'unit-shadow',
          calls: scene.calls - noUnitShadow.calls,
          triangles: scene.triangles - noUnitShadow.triangles,
        });
        attribution = { rows, units: units.length, rigged: rigRoots.length };
      }
      return {
        scene,
        kit: { calls: scene.calls - withoutKit.calls, triangles: scene.triangles - withoutKit.triangles },
        kitObjects: kitObjects.length,
        ...(attribution ? { attribution } : {}),
      };
    },
    {
      kitPattern: KIT_NAMES.source,
      stage,
      mission,
      quality,
      attribute,
      rosterLate: ROSTER_LATE_MISSIONS.includes(mission),
      battle: BATTLE_STAGES[mission] ?? null,
    },
  );
  if (shotFile) {
    fs.mkdirSync(path.dirname(path.resolve(shotFile)), { recursive: true });
    await page.screenshot({ path: path.resolve(shotFile) });
  }
  const sceneStats = await readSceneStats(page);
  const frame = frames
    ? await page.evaluate(
        async ({ ms, direct, noRefraction }) => {
          const g = window.game;
          window.__directRender = direct;
          if (noRefraction) window.__noWaterRefraction = true;
          g.loop.stop();
          g.loop.start();
          const longTasks = [];
          try {
            const po = new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) longTasks.push(entry.duration);
            });
            po.observe({ type: 'longtask' });
          } catch {
            /* longtask unsupported */
          }
          const times = [];
          await new Promise((done) => {
            let last = performance.now();
            const end = last + ms;
            let first = true;
            const step = () => {
              const now = performance.now();
              if (!first) times.push(now - last);
              first = false;
              last = now;
              if (now >= end) done();
              else requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
          });
          times.sort((a, b) => a - b);
          const at = (p) => times[Math.min(times.length - 1, Math.floor(times.length * p))];
          const p50 = at(0.5);
          const loopFps = g.loop.getFps();
          // `renderer.info` after a post-processed frame describes only the last quad, so count the whole
          // frame on its own (same trap bench.mjs documents).
          g.loop.stop();
          g.runtime.frameShadows();
          const info = g.renderer.info;
          info.autoReset = false;
          info.reset();
          g.runtime.render();
          const drawCalls = info.render.calls;
          const triangles = info.render.triangles;
          info.autoReset = true;
          info.reset();
          return {
            samples: times.length,
            loopFps,
            fpsP50: 1000 / p50,
            frameMsAvg: times.reduce((s, x) => s + x, 0) / times.length,
            frameMsP50: p50,
            frameMsP95: at(0.95),
            frameMsP99: at(0.99),
            framesAt60Hz: p50 / (1000 / 60),
            quality: g.runtime.getAppliedQuality(),
            cinematic: g.postfx.cinematicEnabled,
            direct,
            refraction: !direct && g.shouldRenderWaterRefraction(),
            pixelRatio: g.renderer.getPixelRatio(),
            drawCalls,
            triangles,
            camera: g.camera.camera.position.toArray().map((v) => Math.round(v)),
            longTasks: longTasks.length,
            longTaskMs: longTasks.reduce((s, x) => s + x, 0),
          };
        },
        { ms: 2000, direct, noRefraction },
      )
    : null;

  const budget = stage === 'opening' ? BUDGETS[mission] : BUDGETS[`${mission}_${stage}`];
  const gl = await readGlRenderer(page);
  const gpuInfo = { ...gl, software: isSoftwareRenderer(`${gl.renderer} ${gl.vendor}`) };
  const report = {
    mission,
    stage,
    quality,
    viewport: { width: viewWidth, height: viewHeight },
    ...result,
    sceneStats,
    frame,
    budget,
    gpu: gpuInfo,
    loadavg: os.loadavg().map((v) => Math.round(v * 100) / 100),
    errors,
  };
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2) + '\n');
  console.log(
    `${mission}: scene ${result.scene.triangles} tris / ${result.scene.calls} calls; ` +
      `vegetation+fauna kit ${result.kit.triangles} tris / ${result.kit.calls} calls (${result.kitObjects} objects)`,
  );
  console.log(
    `scene objects: ${sceneStats.meshes} meshes (${sceneStats.instancedMeshes} instanced), ` +
      `${sceneStats.uniqueGeometries} geometries, ${sceneStats.uniqueMaterials} materials`,
  );
  console.log(`renderer: ${gpuInfo.renderer} (${gpuInfo.software ? 'software' : 'hardware'})`);
  if (result.attribution) {
    const { rows, units, rigged } = result.attribution;
    console.log(`attribution: ${units} units (${rigged} rigged)`);
    for (const row of rows) {
      const perUnit = row.name === 'units' && units > 0 ? ` (${(row.calls / units).toFixed(1)} calls/unit)` : '';
      console.log(
        `  ${row.name}: -${row.calls} calls / -${row.triangles} tris${perUnit} ` +
          `(${((row.calls / Math.max(1, result.scene.calls)) * 100).toFixed(0)}% of calls)`,
      );
    }
  }
  if (frame) {
    console.log(
      `frame: p50/p95/p99 ${frame.frameMsP50.toFixed(1)}/${frame.frameMsP95.toFixed(1)}/${frame.frameMsP99.toFixed(1)} ms ` +
        `(fps ${frame.fpsP50.toFixed(0)} from p50, loop counter ${frame.loopFps}, ${frame.framesAt60Hz.toFixed(1)} frames at 60 Hz, ` +
        `quality=${frame.quality}, cinematic=${frame.cinematic}, refraction=${frame.refraction}, ` +
        `pixelRatio=${frame.pixelRatio}, long tasks ${frame.longTasks}/${frame.longTaskMs.toFixed(0)} ms)`,
    );
  }
  if (useGpu() && gpuInfo.software) {
    console.error(
      `--gpu was requested but the page rendered in software (${gpuInfo.renderer}). Try --gl=egl, --gl=angle-vulkan or run with a display.`,
    );
    failed = true;
  }
  if (assert) {
    const problems = [];
    if (!budget) problems.push(`no budget for ${mission}`);
    else {
      if (result.scene.triangles > budget.sceneTriangles)
        problems.push(`scene triangles ${result.scene.triangles} > ${budget.sceneTriangles}`);
      if (result.scene.calls > budget.sceneDrawCalls)
        problems.push(`scene draw calls ${result.scene.calls} > ${budget.sceneDrawCalls}`);
      if (result.kit.triangles > budget.kitTriangles)
        problems.push(`kit triangles ${result.kit.triangles} > ${budget.kitTriangles}`);
      if (result.kit.calls > budget.kitDrawCalls)
        problems.push(`kit draw calls ${result.kit.calls} > ${budget.kitDrawCalls}`);
      if (result.kitObjects === 0) problems.push('vegetation kit not drawn');
    }
    if (errors.length) problems.push(`page errors: ${errors.slice(0, 3).join(' | ')}`);
    if (problems.length) {
      console.error(`scene budget failed: ${problems.join('; ')}`);
      failed = true;
    }
  }
} finally {
  await browser.close();
  await close();
}
if (failed) process.exit(1);
