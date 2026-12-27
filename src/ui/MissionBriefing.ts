import type { BriefingMap } from '../campaign/defs/briefingMaps';
import { t } from '../i18n';
import { BRIEFING_MAP_CSS, PAPER_NOISE, mountBriefingMap, type FreeRect } from './briefingMap';
import { backdrop } from './SeriesMenu';

/**
 * The mission briefing, staged like a classic RTS briefing: a parchment campaign map fills the screen
 * and zooms to the mission's region, with its banners and routes, and the title is set on it; below, the
 * story (with the render as a framed, chronicle-toned vignette) and the cast on the left, and a framed
 * plaque on the right, lifted over the map, with the objectives, the key facts and the call to action. The primary action is focused so Enter starts the mission; the secondary one goes back.
 * HUD prepares the content (already escaped HTML) and owns the overlay lifecycle.
 */
export interface BriefingView {
  readonly kicker: string;
  readonly title: string;
  readonly subtitle: string;
  /** Full-screen backdrop image: the mission's own art only, never another mission's. */
  readonly backdrop: string | undefined;
  /** The campaign colour, lighting the backdrop when the mission has no art. */
  readonly accent: string;
  /** Campaign map data and the side names for its legend; without it the backdrop image is used. */
  readonly map?: { readonly data: BriefingMap; readonly sides: { readonly player: string; readonly enemy?: string } };
  /** Optional render for the framed vignette (an `ed-art` figure with its caption and disclaimer). */
  readonly art: string;
  /** Story paragraphs and the historical context. */
  readonly story: string;
  readonly didYouKnow: string;
  readonly commanders: string;
  readonly sources: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  readonly objectives: readonly { readonly title: string; readonly optional: boolean }[];
  onStart(): void;
  onBack(): void;
}

export function renderBriefing(overlay: HTMLElement, v: BriefingView): void {
  ensureStyles();
  overlay.classList.add('ed-briefing-screen');
  backdrop(overlay, v.map ? '' : (v.backdrop ?? ''));
  const page = document.createElement('article');
  if (v.map) {
    const layer = document.createElement('div');
    overlay.appendChild(layer);
    mountBriefingMap(layer, v.map.data, { sides: v.map.sides, freeRect: () => freeRect(layer, page) });
  }
  overlay.style.setProperty('--campaign-accent', v.accent);
  page.className = 'ed-briefing';
  page.setAttribute('aria-labelledby', 'ed-briefing-title');
  const objectives = v.objectives
    .map(
      (o) =>
        `<li class="${o.optional ? 'optional' : ''}"><span class="mark" aria-hidden="true"></span><span>${o.title}</span>${
          o.optional ? `<em>${t('hud.menu.briefing.optional')}</em>` : ''
        }</li>`,
    )
    .join('');
  page.innerHTML = `
    <div class="brief-hero${v.map ? '' : ' brief-hero--plain'}">
      <header class="brief-head brief-frame">
        <div class="ed-menu-kicker">${v.kicker}</div>
        <h2 id="ed-briefing-title">${v.title}</h2>
        <div class="brief-subtitle">${v.subtitle}</div>
        <div class="ed-epic-band" aria-hidden="true"></div>
      </header>
    </div>
    <div class="brief-body brief-frame">
      <section class="brief-story">
        ${v.art ? `<div class="brief-vignette">${v.art}</div>` : ''}
        ${v.story}
        ${v.didYouKnow}
        ${v.commanders}
        ${v.sources}
      </section>
      <aside class="brief-sheet" aria-labelledby="ed-briefing-objectives">
        <h3 id="ed-briefing-objectives">${t('hud.menu.briefing.objectives')}</h3>
        <ul class="brief-objectives">${objectives}</ul>
        <dl class="brief-facts">${v.facts.map((f) => `<div><dt>${f.label}</dt><dd>${f.value}</dd></div>`).join('')}</dl>
        <div class="brief-actions">
          <button class="ed-primary" type="button" data-action="start">${t('hud.menu.briefing.start')}</button>
          <button class="ed-ghostbtn" type="button" data-action="back">${t('hud.menu.briefing.back')}</button>
        </div>
      </aside>
    </div>
  `;
  overlay.appendChild(page);
  const start = page.querySelector('[data-action="start"]') as HTMLButtonElement;
  start.addEventListener('click', v.onStart);
  page.querySelector('[data-action="back"]')!.addEventListener('click', v.onBack);
  start.focus({ preventScroll: true });
}

/**
 * Where the map shows clear of the page: above the kicker and, on a wide screen, between the title's
 * left edge zone and the plaque (which the title band does not reach at that height).
 */
function freeRect(layer: HTMLElement, page: HTMLElement): FreeRect | null {
  const box = layer.getBoundingClientRect();
  const kicker = page.querySelector('.brief-head')?.getBoundingClientRect();
  const sheet = page.querySelector('.brief-sheet')?.getBoundingClientRect();
  const legend = layer.querySelector('.brief-map-legend')?.getBoundingClientRect();
  const narrow = box.width <= 900;
  if (!kicker || !box.width) return null;
  // The legend sits top-left: only the full-width band of a narrow screen has to start below it.
  const top = Math.max(box.height * 0.04, narrow && legend && legend.height ? legend.bottom - box.top + 6 : 0);
  return {
    x0: narrow ? box.width * 0.05 : box.width * 0.3,
    x1: narrow || !sheet ? box.width * 0.95 : sheet.left - box.left - 8,
    y0: top,
    y1: kicker.top - box.top - 6,
  };
}

let styled = false;

function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const style = document.createElement('style');
  style.id = 'ed-briefing-css';
  style.textContent = CSS + BRIEFING_MAP_CSS;
  document.head.appendChild(style);
}

const CSS = /* css */ `
  .ed-epic.ed-briefing-screen { align-items: stretch; justify-content: center; background: radial-gradient(ellipse at 72% 30%, color-mix(in srgb, var(--campaign-accent, #c99a55) 32%, transparent), transparent 60%), #05070a; }
  .ed-briefing-screen .ed-epic-shade { background: linear-gradient(180deg, rgba(5,7,10,.7) 0%, rgba(5,7,10,.94) 45%, rgba(5,7,10,.97) 100%); }
  .ed-briefing-screen .ed-briefing {
    --gutter: clamp(16px, 3vw, 44px); --side: clamp(300px, 27vw, 380px); --col-gap: clamp(20px, 2.6vw, 40px);
    --hero-h: clamp(240px, 45vh, 520px); --lift: calc(var(--hero-h) * .5); --ink: #06080b;
    box-sizing: border-box; position: relative; z-index: 1; width: 100%; height: 100%; overflow: auto; display: block; padding: 0 0 clamp(14px, 3vh, 32px); text-align: left; background: none; border: 0; }
  .ed-briefing .brief-frame { box-sizing: border-box; width: min(1280px, 100% - 2 * var(--gutter)); margin-inline: auto; }

  /* Hero: a window on the campaign map (drawn by the layer behind), with the title set on it. */
  .ed-briefing .brief-hero { position: relative; height: var(--hero-h); }
  .ed-briefing .brief-hero--plain { --hero-h: clamp(190px, 30vh, 300px); }
  .ed-briefing .brief-head { position: absolute; z-index: 2; left: 0; right: 0; bottom: clamp(10px, 2.4vh, 26px); padding-right: calc(var(--side) + var(--col-gap)); animation: ed-epic-rise .9s .15s ease-out both; }
  .ed-briefing .ed-menu-kicker { display: inline-flex; align-items: center; gap: 10px; color: var(--gold); opacity: 1; font-size: 11px; letter-spacing: 4px; margin: 0; text-shadow: 0 2px 8px rgba(0,0,0,.9); }
  .ed-briefing .ed-menu-kicker::before { content: ''; width: 26px; height: 2px; background: linear-gradient(90deg, var(--campaign-accent, var(--gold)), var(--gold)); }
  .ed-briefing .brief-head h2 { margin: 8px 0 4px; font-size: clamp(40px, 5.4vw, 78px); font-weight: 700; line-height: .98; letter-spacing: 1.5px; text-align: left;
    background: linear-gradient(180deg, #fff6d8 0%, #f3d88f 42%, #c18e3c 78%, #8f6424 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 2px 0 rgba(40,26,8,.9)) drop-shadow(0 6px 24px rgba(0,0,0,.85)); }
  .ed-briefing .brief-subtitle { color: #efe6cf; font-size: 15px; letter-spacing: .6px; text-shadow: 0 2px 8px rgba(0,0,0,.95); }
  .ed-briefing .ed-epic-band { margin: 12px 0 0; }

  /* Body: story and cast on the left, the plaque on the right lifted over the hero. */
  .ed-briefing .brief-body { position: relative; z-index: 3; display: grid; grid-template-columns: minmax(0, 1fr) var(--side); gap: var(--col-gap); align-items: start; padding-top: clamp(10px, 1.8vh, 18px); }
  .ed-briefing .brief-story { max-width: 78ch; animation: ed-epic-rise .8s .35s ease-out both; }
  .ed-briefing .brief-story .ed-hist { margin: 0 0 12px; color: #e7e0ce; font-size: 15px; line-height: 1.7; white-space: pre-line; }
  .ed-briefing .brief-story .ed-hist b { color: var(--gold); font-family: Georgia, serif; }
  .ed-briefing .ed-sabias { display: flow-root; position: relative; margin: 2px 0 14px; padding: 10px 16px 10px 44px; font-size: 13px; line-height: 1.55; color: #ddd4bf;
    background: linear-gradient(90deg, rgba(232,195,106,.13), rgba(232,195,106,.04)); border: 1px solid rgba(232,195,106,.2); border-left: 3px solid var(--gold); border-radius: 0 4px 4px 0; }
  .ed-briefing .ed-sabias::before { content: '?'; position: absolute; left: 12px; top: 10px; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; font: 700 12px Georgia, serif; color: #1a1208; background: var(--gold); }
  .ed-briefing .ed-sabias b { color: var(--gold); }

  /* The render as a chronicle vignette: sepia and gold, engraved hatching, grain, a gilt frame. */
  .ed-briefing .brief-vignette { float: right; width: clamp(220px, 18vw, 280px); margin: 3px 0 10px clamp(14px, 1.6vw, 22px); padding: 6px 6px 4px; position: relative;
    background: linear-gradient(180deg, #3b2c17, #1c150b); border: 1px solid rgba(232,195,106,.65);
    box-shadow: inset 0 0 0 1px rgba(0,0,0,.65), 0 0 0 3px rgba(8,7,5,.92), 0 0 0 4px rgba(232,195,106,.3), 0 16px 36px rgba(0,0,0,.6);
    animation: ed-epic-rise .8s .5s ease-out both; }
  .ed-briefing .brief-vignette .ed-art { display: grid; margin: 0; }
  .ed-briefing .brief-vignette .ed-art img, .ed-briefing .brief-vignette .ed-art::before, .ed-briefing .brief-vignette .ed-art::after { grid-area: 1 / 1; }
  .ed-briefing .brief-vignette .ed-art img { width: 100%; height: auto; aspect-ratio: 16 / 9; max-height: none; object-fit: cover; border: 0; border-radius: 0; box-shadow: none;
    filter: sepia(.82) saturate(.8) contrast(1.14) brightness(.94); }
  .ed-briefing .brief-vignette .ed-art::before { content: ''; z-index: 1; pointer-events: none; background: linear-gradient(160deg, #e8c070, #a8732e); mix-blend-mode: soft-light; opacity: .55; }
  .ed-briefing .brief-vignette .ed-art::after { content: ''; z-index: 1; pointer-events: none; mix-blend-mode: multiply; background:
      radial-gradient(ellipse 75% 70% at 50% 50%, transparent 45%, rgba(70,42,12,.55) 85%, rgba(40,22,6,.85) 100%),
      repeating-linear-gradient(118deg, rgba(70,46,18,.16) 0 1px, transparent 1px 3px),
      ${PAPER_NOISE}; }
  .ed-briefing .brief-vignette figcaption { grid-area: 2 / 1; margin: 5px 2px 0; color: #cdbf9c; font-family: Georgia, serif; font-size: 10.5px; font-style: italic; line-height: 1.35; text-align: center; }

  /* Cast: framed portraits, larger than the old chips. */
  .ed-briefing .ed-commanders { clear: both; display: flex; flex-wrap: wrap; justify-content: flex-start; gap: 10px; margin: 0 0 10px; }
  .ed-briefing .ed-cmd-card { position: relative; flex: 0 1 218px; min-width: 0; max-width: none; gap: 12px; padding: 8px 12px 8px 8px; border: 1px solid rgba(232,195,106,.26); border-radius: 4px;
    background: linear-gradient(135deg, rgba(36,29,19,.88), rgba(12,14,18,.9)); box-shadow: inset 0 1px 0 rgba(255,236,190,.06), 0 8px 22px rgba(0,0,0,.35); animation: ed-epic-rise .6s ease-out both; }
  .ed-briefing .ed-cmd-card .ed-portrait { width: 64px; height: 64px; border-radius: 50%; background: radial-gradient(circle, rgba(232,195,106,.16), rgba(5,7,10,.6) 70%); box-shadow: 0 0 0 2px rgba(232,195,106,.6), 0 0 0 4px rgba(5,7,10,.85), 0 0 0 5px rgba(232,195,106,.25); }
  .ed-briefing .ed-cmd-info b { display: block; color: #f2dfae; font-family: Georgia, serif; font-size: 14px; }
  .ed-briefing .ed-cmd-info span { display: block; color: #cfc6b0; font-size: 11.5px; line-height: 1.3; }
  .ed-briefing .ed-cmd-info em { display: block; margin-top: 2px; color: var(--gold-dim); font-size: 9.5px; font-style: normal; letter-spacing: .6px; text-transform: uppercase; }
  .ed-briefing .ed-commanders--cast { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .ed-briefing .ed-commanders--cast .ed-cmd-card { padding: 6px 8px 6px 6px; gap: 9px; }
  .ed-briefing .ed-commanders--cast .ed-portrait { width: 50px; height: 50px; }
  .ed-briefing .ed-commanders--cast .ed-cmd-info b { font-size: 12.5px; }
  .ed-briefing .ed-commanders--cast .ed-cmd-info span { font-size: 10.5px; line-height: 1.25; }
  .ed-briefing .ed-commanders--cast .ed-cmd-info em { font-size: 8.5px; }
  .ed-briefing .ed-cmd-card:nth-child(2) { animation-delay: .45s; } .ed-briefing .ed-cmd-card:nth-child(3) { animation-delay: .5s; }
  .ed-briefing .ed-cmd-card:nth-child(4) { animation-delay: .55s; } .ed-briefing .ed-cmd-card:nth-child(5) { animation-delay: .6s; }
  .ed-briefing .ed-cmd-card:nth-child(6) { animation-delay: .65s; } .ed-briefing .ed-cmd-card:nth-child(7) { animation-delay: .7s; }
  .ed-briefing .ed-cmd-card:nth-child(8) { animation-delay: .75s; } .ed-briefing .ed-cmd-card:nth-child(n+9) { animation-delay: .8s; }
  .ed-briefing .ed-cmd-card:first-child { animation-delay: .4s; }
  .ed-briefing .ed-fuentes { margin: 6px 0 0; }

  /* The plaque: bronze, double gold rule, studs in the corners and a crest on top. */
  .ed-briefing .brief-sheet { position: sticky; top: 12px; margin-top: calc(-1 * var(--lift)); display: flex; flex-direction: column; gap: 12px; padding: 24px 24px 20px;
    border: 1px solid rgba(232,195,106,.6); border-radius: 3px; color: #ece4d0;
    background: radial-gradient(ellipse at 50% 0%, rgba(232,195,106,.12), transparent 60%), repeating-linear-gradient(135deg, rgba(255,255,255,.012) 0 2px, transparent 2px 5px), linear-gradient(180deg, rgba(33,26,16,.97) 0%, rgba(17,14,10,.97) 55%, rgba(10,9,7,.98) 100%);
    box-shadow: inset 0 0 0 4px rgba(8,7,5,.92), inset 0 0 0 5px rgba(232,195,106,.3), 0 0 0 1px rgba(0,0,0,.7), 0 30px 80px rgba(0,0,0,.7);
    animation: ed-brief-plaque .9s .25s cubic-bezier(.2,.7,.25,1) both; }
  .ed-briefing .brief-sheet::before { content: ''; position: absolute; top: -9px; left: 50%; width: 16px; height: 16px; transform: translateX(-50%) rotate(45deg);
    background: linear-gradient(135deg, #fff0bf, #e8c36a 50%, #9c6f2a); border: 1px solid #2a1d0b; box-shadow: 0 0 0 3px rgba(8,7,5,.9), 0 0 14px rgba(232,195,106,.5); }
  .ed-briefing .brief-sheet::after { content: ''; position: absolute; inset: 0; pointer-events: none; --stud: radial-gradient(circle, #f3d88f 0 1.6px, #7a5622 2.2px, transparent 2.8px);
    background: var(--stud) top 8px left 8px / 6px 6px no-repeat, var(--stud) top 8px right 8px / 6px 6px no-repeat, var(--stud) bottom 8px left 8px / 6px 6px no-repeat, var(--stud) bottom 8px right 8px / 6px 6px no-repeat; }
  .ed-briefing .brief-sheet h3 { display: flex; align-items: center; gap: 12px; margin: 0; color: var(--gold); font-size: 15px; letter-spacing: 4px; text-shadow: 0 1px 0 rgba(0,0,0,.8); }
  .ed-briefing .brief-sheet h3::before, .ed-briefing .brief-sheet h3::after { content: ''; flex: 1; height: 1px; background: linear-gradient(90deg, transparent, rgba(232,195,106,.6)); }
  .ed-briefing .brief-sheet h3::after { background: linear-gradient(90deg, rgba(232,195,106,.6), transparent); }
  .ed-briefing .brief-objectives { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 9px; }
  .ed-briefing .brief-objectives li { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; gap: 11px; align-items: baseline; color: #f5edd8; font-size: 14px; line-height: 1.45; }
  .ed-briefing .brief-objectives .mark { width: 8px; height: 8px; margin-left: 2px; transform: translateY(-1px) rotate(45deg); background: linear-gradient(135deg, #fff0bf, #e8c36a 55%, #a7782f); box-shadow: 0 0 0 2px rgba(8,7,5,.9), 0 0 0 3px rgba(232,195,106,.45); }
  .ed-briefing .brief-objectives li.optional { color: #b9b09b; }
  .ed-briefing .brief-objectives li.optional .mark { background: transparent; box-shadow: inset 0 0 0 1px var(--gold-dim); }
  .ed-briefing .brief-objectives em { font-style: normal; font-size: 9.5px; letter-spacing: 1px; text-transform: uppercase; color: var(--gold-dim); border: 1px solid rgba(232,195,106,.3); border-radius: 2px; padding: 1px 6px; }
  .ed-briefing .brief-facts { display: grid; gap: 7px; margin: 2px 0 0; padding: 12px 0 0; border-top: 1px solid rgba(232,195,106,.2); }
  .ed-briefing .brief-facts div { display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 10px; align-items: baseline; }
  .ed-briefing .brief-facts dt { color: var(--gold-dim); font-size: 10px; letter-spacing: 1.6px; text-transform: uppercase; }
  .ed-briefing .brief-facts dd { margin: 0; color: #dcd4c0; font-size: 12.5px; line-height: 1.4; }
  .ed-briefing .brief-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 4px; }
  .ed-briefing .brief-actions .ed-primary { position: relative; overflow: hidden; width: 100%; padding: 15px 18px; border: 1px solid #fff0bf; border-radius: 3px; font-family: Georgia, serif; font-size: 17px; font-weight: 700; letter-spacing: 3px; color: #1c1408;
    text-shadow: 0 1px 0 rgba(255,244,210,.55); background: linear-gradient(180deg, #fbe5a3 0%, #ebc66c 42%, #cf9f48 78%, #a9782f 100%);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.65), inset 0 -3px 0 rgba(96,64,16,.45), 0 0 0 1px rgba(0,0,0,.7), 0 0 0 4px rgba(232,195,106,.14), 0 12px 30px rgba(232,195,106,.22); transition: filter .15s, transform .15s; }
  .ed-briefing .brief-actions .ed-primary::after { content: ''; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%; transform: skewX(-20deg); background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent); animation: ed-brief-shine 4.5s 1.6s ease-in-out infinite; }
  .ed-briefing .brief-actions .ed-primary:hover { filter: brightness(1.08); transform: translateY(-1px); }
  .ed-briefing .brief-actions .ed-primary:focus-visible { outline: 2px solid #fff3cf; outline-offset: 4px; }
  .ed-briefing .brief-actions .ed-ghostbtn { width: 100%; border: 1px solid rgba(232,195,106,.3); background: rgba(5,7,10,.45); color: #d9cfb6; }

  @keyframes ed-brief-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes ed-brief-plaque { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: none; } }
  @keyframes ed-brief-shine { 0%, 70% { left: -60%; } 100% { left: 130%; } }
  @media (prefers-reduced-motion: reduce) {
    .ed-briefing *, .ed-briefing *::before, .ed-briefing *::after { animation: none !important; }
  }
  @media (max-height: 780px) and (min-width: 901px) {
    .ed-briefing-screen .ed-briefing { --hero-h: clamp(200px, 40vh, 320px); --lift: calc(var(--hero-h) * .58); }
    .ed-briefing .brief-head h2 { font-size: clamp(36px, 4.4vw, 56px); }
    .ed-briefing .brief-head .ed-epic-band { margin-top: 8px; }
    .ed-briefing .brief-story .ed-hist { font-size: 14px; line-height: 1.55; margin-bottom: 8px; }
    .ed-briefing .brief-vignette { width: 210px; margin-bottom: 6px; }
    .ed-briefing .ed-sabias { margin-bottom: 10px; padding-top: 7px; padding-bottom: 7px; font-size: 12px; }
    .ed-briefing .ed-sabias::before { top: 7px; }
    .ed-briefing .ed-commanders--cast { gap: 6px; }
    .ed-briefing .ed-commanders--cast .ed-cmd-card { padding: 4px 8px 4px 5px; }
    .ed-briefing .ed-commanders--cast .ed-portrait { width: 44px; height: 44px; }
    /* Nine or more in the cast: five across keeps them in two rows. */
    .ed-briefing .ed-commanders--cast:has(> :nth-child(9)) { grid-template-columns: repeat(5, minmax(0, 1fr)); }
    .ed-briefing .ed-commanders--cast:has(> :nth-child(9)) .ed-cmd-card { gap: 6px; padding: 4px 4px 4px 5px; }
    .ed-briefing .ed-commanders--cast:has(> :nth-child(9)) .ed-portrait { width: 34px; height: 34px; }
    .ed-briefing .ed-commanders--cast:has(> :nth-child(9)) .ed-cmd-info b { font-size: 12px; }
    .ed-briefing .ed-commanders--cast:has(> :nth-child(9)) .ed-cmd-info span { font-size: 10px; }
    .ed-briefing .ed-commanders--cast:has(> :nth-child(9)) .ed-cmd-info em { font-size: 7.5px; letter-spacing: 0; }
    .ed-briefing .brief-sheet { gap: 10px; padding: 20px 20px 16px; }
    .ed-briefing .brief-actions .ed-primary { padding: 13px 16px; }
  }
  @media (max-width: 1100px) and (min-width: 901px) {
    .ed-briefing .ed-commanders--cast { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
  @media (max-width: 900px) {
    .ed-briefing-screen .ed-briefing { --hero-h: clamp(220px, 40vh, 360px); }
    .ed-briefing .brief-hero { height: auto; padding-top: clamp(190px, 33vh, 320px); }
    .ed-briefing .brief-head { position: relative; bottom: auto; padding-right: 0; }
    .ed-briefing .brief-head h2 { font-size: clamp(32px, 9vw, 48px); }
    .ed-briefing .ed-menu-kicker { display: block; font-size: 10px; letter-spacing: 2.5px; line-height: 1.5; }
    .ed-briefing .ed-menu-kicker::before { display: none; }
    .ed-briefing .brief-vignette { float: none; width: auto; margin: 0 0 14px; }
    .ed-briefing .brief-body { grid-template-columns: minmax(0, 1fr); padding-top: 18px; }
    .ed-briefing .brief-sheet { position: static; order: -1; margin-top: 0; }
    .ed-briefing .ed-commanders--cast { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ed-briefing .ed-cmd-card { flex: 1 1 100%; }
  }
`;
