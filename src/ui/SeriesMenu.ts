import {
  CAMPAIGNS,
  campaignIsReleased,
  campaignRoman,
  campaignSteps,
  getReleasedMission,
  missionPosition,
  romanNumeral,
} from '../campaign/defs/campaigns';
import type { CampaignId } from '../campaign/defs/campaigns';
import {
  isCampaignFinished,
  isMissionCompleted,
  missionGate,
  nextSeriesMission,
  seriesMissions,
  type CampaignProgress,
} from '../campaign/progress';
import { t } from '../i18n';
import { isHomeAge, mountHomeScenes } from './homeScene';
import { CAMPAIGN_ART, MENU_BACKDROP, MENU_GALLERY, MISSION_ART } from './menuArt';
import { escapeHtml as esc } from '../util/escapeHtml';
import { publicAsset } from '../util/publicAsset';

/**
 * The series front door: the main menu and the campaign path ("La Senda del Sol"). Every released
 * mission is open; the path only recommends the next one. Rendering only: HUD owns the overlay
 * lifecycle and the actions.
 */

export interface MainMenuActions {
  readonly progress: CampaignProgress;
  readonly hasSave: boolean;
  /** A stored save exists but this build cannot load it (e.g. m9 before 256 m). */
  readonly saveIncompatible: boolean;
  readonly hasReplay: boolean;
  readonly skirmish: boolean;
  onContinue(): void;
  /** Open the campaign path, on `campaignId`'s chapter when the player picked one from the timeline. */
  onCampaigns(campaignId?: CampaignId): void;
  onPlay(missionId: string): void;
  onSkirmish(): void;
  onCodex(): void;
  onControls(): void;
  onOptions(): void;
  onCredits(): void;
  onIntro(): void;
  onReplay(): void;
}

export interface CampaignPathActions {
  readonly progress: CampaignProgress;
  readonly selected?: CampaignId;
  onPlay(missionId: string): void;
  onPrologue(campaignId: CampaignId): void;
  onEnding(campaignId: CampaignId): void;
  onSeriesEnding(): void;
  onBack(): void;
}

/** First paragraph of a mission's history, trimmed to two sentences for a menu line. */
function missionBlurb(missionId: string): string {
  const history = getReleasedMission(missionId)?.history ?? '';
  const first = history.split('\n')[0] ?? '';
  // A sentence ends at . ! ? followed by a capital, so 'c. 3000 a.C.' is not cut.
  const sentences = first.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/u);
  return sentences.slice(0, 2).join(' ').trim();
}

function missionTitle(missionId: string): string {
  return getReleasedMission(missionId)?.title ?? missionId;
}

function artStyle(url: string | undefined, accent: string): string {
  const image = url ? `, url("${url}")` : '';
  return `--campaign-accent:${accent};background-image:linear-gradient(180deg, rgba(6,8,11,.05), rgba(6,8,11,.82))${image}, radial-gradient(circle at 50% 30%, ${accent}55, transparent 70%)`;
}

/** The drifting, shaded full-screen backdrop shared by the menu screens and the mission briefing. */
export function backdrop(parent: HTMLElement, image = MENU_BACKDROP): void {
  ensureStyles();
  parent.classList.add('ed-epic');
  const bg = document.createElement('div');
  bg.className = 'ed-epic-bg';
  if (image) bg.style.backgroundImage = `url("${image}")`;
  const shade = document.createElement('div');
  shade.className = 'ed-epic-shade';
  parent.append(bg, shade);
}

/**
 * Swap the backdrop of a screen built with `backdrop()` for another scene: the new layer fades in over
 * the old one, which is then removed. A missing image keeps the current backdrop.
 */
export function setBackdrop(parent: HTMLElement, image: string | undefined): void {
  if (!image) return;
  const layers = parent.querySelectorAll<HTMLElement>(':scope > .ed-epic-bg');
  const current = layers[layers.length - 1];
  if (!current || current.dataset.image === image) return;
  const next = document.createElement('div');
  next.className = 'ed-epic-bg ed-epic-bg--in';
  next.dataset.image = image;
  next.style.backgroundImage = `url("${image}")`;
  current.after(next);
  next.addEventListener('animationend', () => layers.forEach((l) => l.remove()), { once: true });
  // Reduced motion runs no animation, so the old layers go at once.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) layers.forEach((l) => l.remove());
}

/** Seconds each age of the gallery stays on screen. */
const GALLERY_SECONDS = 9;

/**
 * The title gate's backdrop: the ages of `MENU_GALLERY` crossfade in turn under drifting embers,
 * with the scene's caption in the corner. Reduced motion keeps the first age, without embers. The
 * cycle stops once the screen leaves the page.
 */
function gallery(overlay: HTMLElement): void {
  const first = MENU_GALLERY[0]!;
  backdrop(overlay, first.image);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caption = document.createElement('div');
  caption.className = 'ed-epic-caption';
  caption.setAttribute('aria-hidden', 'true');
  caption.textContent = t(`hud.menu.gallery.${first.caption}`);
  overlay.querySelector(':scope > .ed-epic-shade')!.after(caption);
  if (reduced) return;
  const embers = document.createElement('div');
  embers.className = 'ed-epic-embers';
  embers.setAttribute('aria-hidden', 'true');
  embers.innerHTML = Array.from({ length: 22 }, (_, i) => {
    const x = (i * 37) % 100;
    const size = 2 + ((i * 7) % 4);
    const time = 9 + ((i * 5) % 9);
    const delay = -((i * 13) % 17);
    const sway = ((i % 5) - 2) * 18;
    return `<i style="--x:${x}%;--s:${size}px;--t:${time}s;--d:${delay}s;--w:${sway}px"></i>`;
  }).join('');
  caption.after(embers);
  let index = 0;
  const timer = window.setInterval(() => {
    if (!overlay.isConnected) {
      window.clearInterval(timer);
      return;
    }
    index = (index + 1) % MENU_GALLERY.length;
    const age = MENU_GALLERY[index]!;
    // Load the frame before the crossfade starts, so it never fades in half drawn.
    const img = new Image();
    img.onload = () => {
      if (!overlay.isConnected) return;
      setBackdrop(overlay, age.image);
      caption.classList.remove('ed-epic-caption--in');
      void caption.offsetWidth;
      caption.textContent = t(`hud.menu.gallery.${age.caption}`);
      caption.classList.add('ed-epic-caption--in');
    };
    img.src = age.image;
  }, GALLERY_SECONDS * 1000);
}

/** Dress the first-launch title gate with the animated backdrop and the gold title. */
export function decorateTitleScreen(overlay: HTMLElement): void {
  gallery(overlay);
  overlay.querySelector('h1')?.insertAdjacentHTML('afterend', '<div class="ed-epic-band" aria-hidden="true"></div>');
}

const LINKS = [
  { href: publicAsset('acerca/'), label: 'hud.menu.main.about', external: false },
  { href: 'https://github.com/joseamaya/edades-del-peru', label: 'hud.menu.main.github', external: true },
  { href: 'https://www.tiktok.com/@edadesdelperu.juego', label: 'hud.menu.main.tiktok', external: true },
] as const;

/**
 * Fill the main-menu overlay. It is the landing of index.html in its second state (`src/styles/home.css` draws
 * both): the same title and scenes, one primary action (the saved match, or the next mission), the other entries as
 * a list, and the five campaigns on a line of time that opens each chapter.
 */
export function renderMainMenu(overlay: HTMLElement, a: MainMenuActions): void {
  overlay.classList.add('home');
  const path = seriesMissions();
  const next = nextSeriesMission(a.progress);
  const campaign =
    CAMPAIGNS.find((c) => c.id === (next?.campaignId ?? path[path.length - 1]?.campaignId)) ?? CAMPAIGNS[0]!;

  overlay.innerHTML = `
    <div class="home-scene"></div>
    <div class="home-shade"></div>
    <nav class="home-links" aria-label="${t('hud.menu.main.links')}">
      ${LINKS.map((l) => `<a href="${l.href}"${l.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${t(l.label)}</a>`).join('')}
    </nav>
    <div class="home-main ed-menu-shell">
      <h1 class="home-title"><span>${t('hud.menu.main.titleTop')}</span> <span>${t('hud.menu.main.titleBottom')}</span></h1>
      <div class="home-fret" aria-hidden="true"></div>
      <button class="home-play" type="button"></button>
      <nav class="home-nav" aria-label="${t('hud.menu.main.nav')}"></nav>
      <p class="home-note">${t('app.version')}</p>
    </div>
    <ol class="home-ages" aria-label="${t('hud.menu.main.timeline')}"></ol>
  `;

  const nav = overlay.querySelector('.home-nav') as HTMLElement;
  const add = (label: string, hint: string, onClick: () => void): void => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.innerHTML = `<span>${esc(label)}</span> <small>${esc(hint)}</small>`;
    btn.addEventListener('click', onClick);
    nav.appendChild(btn);
  };

  const playLabel = next ? t('hud.menu.senda.play', { title: missionTitle(next.missionId) }) : t('hud.menu.senda.view');
  const position = next && missionPosition(next.missionId);
  const playHint = position
    ? t('hud.menu.senda.position', { campaign: campaign.title, n: position.n, total: position.total })
    : t('hud.menu.senda.allDone');
  const onPlay = (): void => (next ? a.onPlay(next.missionId) : a.onCampaigns());
  const play = overlay.querySelector('.home-play') as HTMLButtonElement;
  const [label, hint] = a.hasSave
    ? [t('hud.menu.main.continue'), t('hud.menu.main.continueHint')]
    : [playLabel, playHint];
  play.innerHTML = `${esc(label)} <small>${esc(hint)}</small>`;
  play.addEventListener('click', a.hasSave ? a.onContinue : onPlay);

  if (a.hasSave && next) add(playLabel, playHint, onPlay);
  add(t('hud.menu.main.campaigns'), t('hud.menu.main.campaignsHint'), () => a.onCampaigns());
  if (a.skirmish) add(t('hud.menu.main.skirmish'), t('hud.menu.main.skirmishHint'), a.onSkirmish);
  add(t('hud.menu.main.codex'), t('hud.menu.main.codexHint'), a.onCodex);
  add(t('hud.menu.main.controls'), t('hud.menu.main.controlsHint'), a.onControls);
  add(t('hud.menu.main.options'), t('hud.menu.main.optionsHint'), a.onOptions);
  add(t('hud.menu.main.credits'), t('hud.menu.main.creditsHint'), a.onCredits);
  add(t('hud.menu.main.intro'), t('hud.menu.main.introHint'), a.onIntro);
  if (a.hasReplay) add(t('hud.menu.main.replay'), t('hud.menu.main.replayHint'), a.onReplay);
  if (a.saveIncompatible) {
    const note = document.createElement('p');
    note.className = 'home-note';
    note.textContent = t('hud.menu.main.saveIncompatible');
    play.after(note);
  }

  const ages = overlay.querySelector('.home-ages') as HTMLElement;
  for (const c of CAMPAIGNS) {
    const done = c.releasedMissionIds.filter((id) => isMissionCompleted(a.progress, id)).length;
    const item = document.createElement('li');
    item.dataset.age = c.id;
    item.innerHTML = `<button class="home-age" type="button"><b>${esc(c.title)}</b> <span>${esc(c.era)}</span> <span>${t(
      'hud.menu.senda.progress',
      { done, total: c.releasedMissionIds.length },
    )}</span></button>`;
    const btn = item.querySelector('button')!;
    btn.disabled = !campaignIsReleased(c);
    btn.addEventListener('click', () => a.onCampaigns(c.id));
    ages.appendChild(item);
  }

  // Coming from the landing, the scene on screen stays; otherwise the menu opens on the player's own chapter.
  const shown = document.getElementById('landing')?.dataset.age;
  const first = isHomeAge(shown) ? shown : campaign.id;
  const scenes = mountHomeScenes(overlay, first);
  for (const item of ages.querySelectorAll<HTMLElement>('li')) {
    const preview = (): void => {
      scenes.hold(true);
      if (isHomeAge(item.dataset.age)) scenes.show(item.dataset.age);
    };
    item.addEventListener('pointerenter', preview);
    item.addEventListener('focusin', preview);
    item.addEventListener('pointerleave', () => scenes.hold(false));
    item.addEventListener('focusout', () => scenes.hold(false));
  }
  play.focus({ preventScroll: true });
}

/** Fill the campaign-path overlay: the five chapters in a row, the selected one's missions below. */
export function renderCampaignPath(overlay: HTMLElement, a: CampaignPathActions): void {
  ensureStyles();
  overlay.classList.add('ed-epic');
  backdrop(overlay);
  const openCampaigns = new Set(CAMPAIGNS.filter(campaignIsReleased).map((c) => c.id));
  const unlocked = (id: CampaignId): boolean => openCampaigns.has(id);
  const next = nextSeriesMission(a.progress);
  let selected =
    a.selected && unlocked(a.selected)
      ? a.selected
      : (next?.campaignId ?? [...CAMPAIGNS].reverse().find((c) => unlocked(c.id))?.id ?? CAMPAIGNS[0]!.id);

  const panel = document.createElement('div');
  panel.className = 'ed-campaign-panel';
  panel.innerHTML = `
    <header class="ed-campaign-head">
      <div>
        <div class="ed-menu-kicker">${t('app.series')}</div>
        <h2>${t('hud.menu.campaignHub.title')}</h2>
        <div class="sub">${t('hud.menu.campaignHub.subtitle')}</div>
      </div>
      <button class="ed-ghostbtn" type="button" data-action="back">${t('hud.menu.campaignHub.back')}</button>
    </header>
    <div class="ed-senda-track" role="tablist"></div>
    <section class="ed-senda-detail"></section>
  `;
  overlay.appendChild(panel);
  panel.querySelector('[data-action="back"]')!.addEventListener('click', a.onBack);
  const track = panel.querySelector('.ed-senda-track') as HTMLElement;
  const detail = panel.querySelector('.ed-senda-detail') as HTMLElement;

  const cards = new Map<CampaignId, HTMLButtonElement>();
  CAMPAIGNS.forEach((campaign) => {
    const open = unlocked(campaign.id);
    // Completion is looked up across the whole save: a mission keeps its progress if it moves chapter.
    const done = campaign.releasedMissionIds.filter((id) => isMissionCompleted(a.progress, id)).length;
    const total = campaign.releasedMissionIds.length;
    const planned = campaign.path.length - total;
    const state = !open ? 'locked' : done >= total ? 'done' : done > 0 ? 'progress' : 'open';
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `ed-campaign-card ${state}`;
    card.setAttribute('role', 'tab');
    card.style.setProperty('--campaign-accent', campaign.accent);
    card.dataset.campaign = campaign.id;
    card.disabled = !open;
    card.innerHTML = `
      <div class="art" style='${artStyle(CAMPAIGN_ART[campaign.id], campaign.accent)}'>
        <span class="numeral">${campaignRoman(campaign.id)}</span>
        <span class="badge">${state === 'locked' ? '🔒 ' : state === 'done' ? '✓ ' : ''}${t(`hud.menu.campaignHub.state.${state}`)}</span>
      </div>
      <div class="era">${t('hud.menu.campaignHub.campaignNumber', { n: campaignRoman(campaign.id), total: romanNumeral(CAMPAIGNS.length) })} · ${esc(campaign.era)}</div>
      <h3>${esc(campaign.title)}</h3>
      <p>${esc(campaign.subtitle)}</p>
      <div class="card-meta">${
        open
          ? total === 1
            ? t('hud.menu.campaignHub.completedOne', { done, total })
            : t('hud.menu.campaignHub.completed', { done, total })
          : t('hud.menu.campaignHub.lockedHint')
      }${planned > 0 ? ` · ${t('hud.menu.campaignHub.plannedCount', { n: planned })}` : ''}</div>
    `;
    card.addEventListener('click', () => select(campaign.id));
    track.appendChild(card);
    cards.set(campaign.id, card);
  });

  function select(id: CampaignId): void {
    selected = id;
    for (const [cid, card] of cards) {
      card.classList.toggle('selected', cid === id);
      card.setAttribute('aria-selected', String(cid === id));
    }
    const campaign = CAMPAIGNS.find((c) => c.id === id)!;
    detail.style.setProperty('--campaign-accent', campaign.accent);
    // The whole screen takes the chapter's own scene, cross-fading from the previous one.
    setBackdrop(overlay, CAMPAIGN_ART[campaign.id]);
    detail.innerHTML = `
      <div class="story">
        <div class="era">${esc(campaign.era)}</div>
        <h3>${esc(campaign.title)}</h3>
        <p>${esc(campaign.summary)}</p>
        <button class="ed-ghostbtn" type="button" data-action="prologue">${t('hud.menu.campaignHub.intro', { campaign: esc(campaign.title) })}</button>
      </div>
      <ol class="ed-senda-missions"></ol>
    `;
    detail.querySelector('[data-action="prologue"]')!.addEventListener('click', () => a.onPrologue(campaign.id));
    // The closing scenes tell how the campaign ends, so they wait for its last mission.
    if (campaign.ending && isCampaignFinished(a.progress, campaign)) {
      const story = detail.querySelector('.story') as HTMLElement;
      const scene = (action: string, label: string, play: () => void): void => {
        const button = document.createElement('button');
        button.className = 'ed-ghostbtn';
        button.type = 'button';
        button.dataset.action = action;
        button.textContent = label;
        button.addEventListener('click', play);
        story.append(' ', button);
      };
      scene('ending', t('hud.menu.campaignHub.ending', { campaign: campaign.title }), () => a.onEnding(campaign.id));
      if (campaign === CAMPAIGNS.at(-1))
        scene('series-ending', t('hud.menu.campaignHub.seriesEnding'), () => a.onSeriesEnding());
    }
    const list = detail.querySelector('.ed-senda-missions') as HTMLElement;
    campaignSteps(campaign).forEach((step, n) => {
      if (step.kind === 'planned') {
        // Announced, not built: its place in the chapter, no play button and no lock to clear.
        const p = step.planned;
        const row = document.createElement('li');
        row.className = 'ed-senda-mission planned';
        row.dataset.planned = p.id;
        row.innerHTML = `
          <span class="node">${n + 1}</span>
          <span class="thumb" aria-hidden="true"></span>
          <div class="info">
            <div class="label">${t('hud.menu.campaignHub.missionNumber', { n: n + 1, total: campaign.path.length })} · ${esc(p.subtitle)}${p.label ? ` · <em>${esc(p.label)}</em>` : ''}</div>
            <b>${esc(p.title)}</b>
            <p>${esc(p.summary)}</p>
          </div>
          <span class="planned-tag">${t('hud.menu.campaignHub.planned')}</span>
        `;
        list.appendChild(row);
        return;
      }
      const missionId = step.id;
      const completed = isMissionCompleted(a.progress, missionId);
      // The gate defaults to OPEN_ALL_MISSIONS (`src/core/release.ts`), the temporary window switch.
      const gate = missionGate(a.progress, missionId);
      const open = gate.open;
      const state = completed ? 'done' : open ? 'open' : 'locked';
      const title = missionTitle(missionId);
      const row = document.createElement('li');
      row.className = `ed-senda-mission ${state}`;
      const thumb = MISSION_ART[missionId];
      row.innerHTML = `
        <span class="node">${completed ? '✓' : open ? n + 1 : '🔒'}</span>
        <span class="thumb"${thumb ? ` style='background-image:url("${thumb}")'` : ''} aria-hidden="true"></span>
        <div class="info">
          <div class="label">${t('hud.menu.campaignHub.missionNumber', { n: n + 1, total: campaign.path.length })} · ${esc(getReleasedMission(missionId)?.subtitle ?? '')}</div>
          <b>${esc(title)}</b>
          <p>${esc(open ? missionBlurb(missionId) : t('hud.menu.campaignHub.missionLocked', { title: gate.requires ? missionTitle(gate.requires) : '' }))}</p>
        </div>
      `;
      if (open) {
        const play = document.createElement('button');
        play.type = 'button';
        play.className = completed ? 'ed-ghostbtn' : 'ed-primary';
        play.textContent = completed ? t('hud.menu.campaignHub.replay') : t('hud.menu.campaignHub.playShort');
        play.setAttribute(
          'aria-label',
          completed ? t('hud.menu.campaignHub.replayAria', { title }) : t('hud.menu.campaignHub.play', { title }),
        );
        play.addEventListener('click', () => a.onPlay(missionId));
        row.appendChild(play);
      }
      list.appendChild(row);
    });
  }
  select(selected);
}

export interface SeriesFinaleActions {
  readonly progress: CampaignProgress;
  onPlay(missionId: string): void;
  onBack(): void;
}

/** The last screen of the game: the whole path, with the missions won and the ones still waiting. */
export function renderSeriesFinale(overlay: HTMLElement, a: SeriesFinaleActions): void {
  ensureStyles();
  overlay.classList.add('ed-epic');
  backdrop(overlay);
  const path = seriesMissions();
  const done = path.filter((m) => isMissionCompleted(a.progress, m.missionId)).length;
  const panel = document.createElement('div');
  panel.className = 'ed-finale';
  panel.innerHTML = `
    <div class="ed-menu-kicker">${t('hud.menu.finale.kicker')}</div>
    <h2>${t('hud.menu.finale.title')}</h2>
    <p class="sub">${t(done === path.length ? 'hud.menu.finale.all' : 'hud.menu.finale.some', { done, total: path.length })}</p>
    <div class="ed-finale-path"></div>
    <button class="ed-primary" type="button" data-action="back">${t('hud.victory.backCampaigns')}</button>
  `;
  overlay.appendChild(panel);
  const list = panel.querySelector('.ed-finale-path') as HTMLElement;
  for (const campaign of CAMPAIGNS.filter(campaignIsReleased)) {
    const column = document.createElement('section');
    column.style.setProperty('--campaign-accent', campaign.accent);
    column.innerHTML = `<h3>${esc(campaign.title)}</h3><div class="era">${esc(campaign.era)}</div>`;
    for (const id of campaign.releasedMissionIds) {
      const won = isMissionCompleted(a.progress, id);
      const open = missionGate(a.progress, id).open;
      const row = document.createElement(won || !open ? 'div' : 'button');
      row.className = `ed-finale-mission ${won ? 'done' : 'missing'}`;
      row.dataset.mission = id;
      row.innerHTML = `<span aria-hidden="true">${won ? '✓' : '○'}</span> <b>${esc(missionTitle(id))}</b><small>${t(
        won ? 'hud.menu.finale.done' : 'hud.menu.finale.missing',
      )}</small>`;
      if (row instanceof HTMLButtonElement) {
        row.type = 'button';
        row.addEventListener('click', () => a.onPlay(id));
      }
      column.appendChild(row);
    }
    list.appendChild(column);
  }
  const back = panel.querySelector('[data-action="back"]') as HTMLButtonElement;
  back.addEventListener('click', a.onBack);
  back.focus({ preventScroll: true });
}

let styled = false;

function ensureStyles(): void {
  if (styled) return;
  styled = true;
  const style = document.createElement('style');
  style.id = 'ed-series-menu-css';
  style.textContent = CSS;
  document.head.appendChild(style);
}

/** A stepped Andean fret, repeated as the gold band under the title. */
const BAND = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='12' viewBox='0 0 36 12'%3E%3Cpath d='M0 11h6V7h6V3h6v4h-3v4h9V7h-3V3h6v4h6v4h3' fill='none' stroke='%23e8c36a' stroke-width='1.4'/%3E%3C/svg%3E")`;

const CSS = /* css */ `
  .ed-epic { overflow: hidden; background: #05070a; backdrop-filter: none; }
  .ed-epic-bg { position: absolute; inset: -4%; background-size: cover; background-position: 60% 45%; animation: ed-epic-drift 48s ease-in-out infinite alternate; filter: saturate(1.08) contrast(1.05); }
  .ed-epic-shade { position: absolute; inset: 0; pointer-events: none; background:
    radial-gradient(ellipse at 70% 40%, transparent 0%, rgba(4,6,9,.18) 45%, rgba(4,6,9,.72) 100%),
    linear-gradient(90deg, rgba(4,6,9,.94) 0%, rgba(4,6,9,.7) 30%, rgba(4,6,9,0) 62%),
    linear-gradient(0deg, rgba(4,6,9,.9) 0%, rgba(4,6,9,0) 42%); }
  .ed-epic-caption { position: absolute; z-index: 1; top: clamp(20px, 4vh, 44px); right: clamp(20px, 4vw, 64px); display: flex; align-items: center; gap: 10px; pointer-events: none;
    color: #f0dca6; font-family: Georgia, serif; font-size: 12px; letter-spacing: 3px; text-transform: uppercase; text-shadow: 0 2px 10px rgba(0,0,0,.95); opacity: .85; }
  .ed-epic-caption::before { content: ''; width: 34px; height: 1px; background: linear-gradient(90deg, transparent, var(--gold)); }
  .ed-epic-caption--in { animation: ed-epic-fade 1.4s ease-out both; }
  .ed-epic-embers { position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
  .ed-epic-embers i { position: absolute; left: var(--x); bottom: -12px; width: var(--s); height: var(--s); border-radius: 50%; opacity: 0;
    background: radial-gradient(circle, #fff1c4 0%, #f3b54a 45%, rgba(230,120,40,0) 72%); box-shadow: 0 0 8px 2px rgba(243,170,70,.55);
    animation: ed-epic-ember var(--t) linear var(--d) infinite; }
  @keyframes ed-epic-ember { 0% { opacity: 0; transform: translate(0, 0) scale(1); } 12% { opacity: .9; } 70% { opacity: .55; } 100% { opacity: 0; transform: translate(var(--w), -78vh) scale(.4); } }
  @media (max-width: 900px) { .ed-epic-caption { display: none; } }
  @keyframes ed-epic-drift { from { transform: scale(1.02) translate(0, 0); } to { transform: scale(1.1) translate(-2%, -1.5%); } }
  @keyframes ed-epic-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { .ed-epic-bg { animation: none !important; } }

  .ed-epic.ed-title-screen .ed-epic-shade { background: radial-gradient(ellipse at 50% 52%, rgba(4,6,9,.78) 0%, rgba(4,6,9,.55) 40%, rgba(4,6,9,.9) 100%); }
  .ed-epic .ed-title-card { z-index: 2; animation: ed-epic-rise 1.1s ease-out both; }
  .ed-epic .ed-title-card h1 { background: linear-gradient(180deg, #fff3cf 0%, #f0d48a 45%, #b9873a 100%); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 6px 26px rgba(0,0,0,.85)); letter-spacing: 5px; }
  .ed-epic .ed-title-card .kicker { color: var(--gold); opacity: .85; letter-spacing: 7px; }
  .ed-epic .ed-title-card .sub { color: #d8d0bd; font-size: 15px; }
  .ed-epic .ed-title-card .ed-epic-band { margin: 6px auto 18px; -webkit-mask: linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent); mask: linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent); }
  .ed-epic .ed-menu-kicker { color: var(--gold); opacity: .8; font-size: 11px; letter-spacing: 6px; }
  .ed-epic-band { height: 12px; width: min(420px, 100%); margin: 18px 0 2px; background: ${BAND} repeat-x left center / 36px 12px; opacity: .75; -webkit-mask: linear-gradient(90deg, #000 60%, transparent); mask: linear-gradient(90deg, #000 60%, transparent); }
  .ed-epic .ed-title-card .ed-primary { position: relative; overflow: hidden; padding: 14px 54px; border: 1px solid #fff0bf; border-radius: 3px; font-family: Georgia, serif; font-size: 16px; font-weight: 700; letter-spacing: 3px; text-transform: uppercase; color: #1c1408; text-shadow: 0 1px 0 rgba(255,244,210,.55);
    background: linear-gradient(180deg, #fbe5a3 0%, #ebc66c 42%, #cf9f48 78%, #a9782f 100%);
    box-shadow: inset 0 1px 0 rgba(255,255,255,.65), inset 0 -3px 0 rgba(96,64,16,.45), 0 0 0 1px rgba(0,0,0,.7), 0 0 0 4px rgba(232,195,106,.14), 0 12px 30px rgba(232,195,106,.22); }
  .ed-epic .ed-title-card .ed-primary:hover { filter: brightness(1.08); }
  .ed-campaign-card .art { position: relative; background-size: cover; background-position: center; }
  .numeral { position: absolute; left: 16px; bottom: 6px; font-family: Georgia, serif; font-size: 44px; font-weight: 700; color: #f6e3ae; text-shadow: 0 3px 16px rgba(0,0,0,.9); letter-spacing: 2px; }

  .ed-epic.ed-campaign-hub { align-items: stretch; justify-content: center; }
  .ed-epic .ed-campaign-panel { box-sizing: border-box; position: relative; z-index: 1; width: min(1240px, 96vw); max-height: none; height: 100%; overflow: auto; background: none; border: 0; box-shadow: none; display: flex; flex-direction: column; gap: 14px; padding: clamp(18px, 3vh, 40px) clamp(16px, 3vw, 40px); }
  .ed-epic.ed-campaign-hub .ed-epic-shade { background: radial-gradient(ellipse at 50% 30%, rgba(4,6,9,.45), rgba(4,6,9,.9) 75%), linear-gradient(0deg, rgba(4,6,9,.85), rgba(4,6,9,.35)); }
  .ed-epic .ed-campaign-head { align-items: flex-end; margin: 0; }
  .ed-epic .ed-campaign-head .ed-ghostbtn { border: 1px solid rgba(232,195,106,.45); color: var(--gold); padding: 9px 18px; background: rgba(8,10,14,.6); }
  .ed-epic .ed-campaign-head h2 { font-size: clamp(34px, 4.4vw, 56px); color: #f3e5bb; text-shadow: 0 4px 24px rgba(0,0,0,.8); margin: 4px 0; }
  .ed-epic .ed-campaign-head .sub { color: #d0c8b5; font-size: 13px; }
  .ed-senda-track { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
  .ed-epic .ed-campaign-card { position: relative; display: flex; flex-direction: column; overflow: hidden; pointer-events: auto; cursor: pointer; text-align: left; font: inherit; color: inherit; min-height: 0; padding: 0 0 14px; border: 1px solid rgba(232,195,106,.22); border-radius: 8px; background: linear-gradient(180deg, rgba(14,17,22,.92), rgba(8,10,14,.9)); transition: transform .2s, border-color .2s, box-shadow .2s; }
  .ed-epic .ed-campaign-card:hover:not([disabled]) { transform: translateY(-3px); border-color: rgba(232,195,106,.6); }
  .ed-epic .ed-campaign-card.selected { border-color: var(--campaign-accent, var(--gold)); box-shadow: 0 0 0 1px var(--campaign-accent, var(--gold)), 0 18px 50px rgba(0,0,0,.55), 0 0 30px rgba(232,195,106,.16); }
  .ed-epic .ed-campaign-card .art { height: clamp(96px, 16vh, 170px); margin-bottom: 10px; filter: sepia(.12) saturate(1.08) contrast(1.06); transition: filter .25s; }
  .ed-epic .ed-campaign-card:hover:not([disabled]) .art, .ed-epic .ed-campaign-card.selected .art { filter: sepia(0) saturate(1.15) contrast(1.08) brightness(1.06); }
  .ed-epic .ed-campaign-card .badge { position: absolute; right: 10px; top: 10px; padding: 3px 8px; border-radius: 10px; font-size: 10px; letter-spacing: .8px; text-transform: uppercase; background: rgba(6,8,11,.78); color: var(--gold); border: 1px solid rgba(232,195,106,.35); }
  .ed-epic .ed-campaign-card .era, .ed-epic .ed-campaign-card h3, .ed-epic .ed-campaign-card p, .ed-epic .ed-campaign-card .card-meta { padding: 0 16px; }
  .ed-epic .ed-campaign-card h3 { font-size: clamp(17px, 1.6vw, 22px); margin: 6px 0 4px; }
  .ed-epic .ed-campaign-card p { margin: 0 0 8px; }
  .ed-epic .ed-campaign-card .card-meta { display: block; margin-top: auto; color: var(--gold-dim); }
  .ed-epic .ed-campaign-card.locked { cursor: not-allowed; }
  .ed-epic .ed-campaign-card.locked .art { filter: grayscale(1) brightness(.45); }
  .ed-epic .ed-campaign-card.locked h3, .ed-epic .ed-campaign-card.locked p, .ed-epic .ed-campaign-card.locked .era, .ed-epic .ed-campaign-card.locked .numeral { opacity: .5; }
  .ed-epic .ed-campaign-card.locked .badge { color: var(--text-dim); border-color: rgba(255,255,255,.15); }
  .ed-epic .ed-campaign-card.done .badge { background: var(--gold); color: #14161a; }
  .ed-epic .ed-campaign-card::after { content: ''; position: absolute; inset: auto 0 0; height: 3px; background: var(--campaign-accent, var(--gold)); opacity: .9; }
  .ed-epic .ed-campaign-card .era { color: var(--campaign-accent, var(--gold-dim)); font-size: 10px; letter-spacing: 2px; text-transform: uppercase; }
  .ed-epic .ed-campaign-card h3 { color: #f0dfb7; }
  .ed-epic .ed-campaign-card p { color: var(--text-dim); font-size: 12px; line-height: 1.5; }
  .ed-epic .ed-campaign-card .card-meta { font-size: 10.5px; letter-spacing: .3px; line-height: 1.45; }

  .ed-finale { position: relative; z-index: 1; box-sizing: border-box; width: min(1180px, 94vw); max-height: 96vh; overflow: auto; padding: clamp(14px, 3vh, 34px); text-align: center; animation: ed-epic-rise .9s ease-out both; }
  .ed-finale h2 { margin: 6px 0; color: #f3e5bb; font-size: clamp(32px, 4.4vw, 54px); text-shadow: 0 4px 24px rgba(0,0,0,.8); }
  .ed-finale .sub { margin: 0 0 22px; color: #d8d0bd; font-size: 15px; }
  .ed-finale-path { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-bottom: 24px; text-align: left; }
  .ed-finale-path section { padding: 14px; border: 1px solid rgba(232,195,106,.22); border-top: 3px solid var(--campaign-accent, var(--gold)); border-radius: 8px; background: rgba(10,13,18,.86); }
  .ed-finale-path h3 { margin: 0; color: #f0dfb7; font-size: 18px; }
  .ed-finale-path .era { margin: 3px 0 10px; color: var(--gold-dim); font-size: 11px; letter-spacing: 1px; }
  .ed-finale-mission { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 0 6px; box-sizing: border-box; width: 100%; padding: 7px 6px; border: 0; border-radius: 4px; background: none; color: #cfc2a3; font: inherit; font-size: 13px; text-align: left; }
  .ed-finale-mission b { font-weight: 600; }
  .ed-finale-mission small { grid-column: 2; color: var(--text-dim); font-size: 11px; }
  .ed-finale-mission.done span { color: var(--gold); }
  button.ed-finale-mission { cursor: pointer; pointer-events: auto; }
  button.ed-finale-mission:hover, button.ed-finale-mission:focus-visible { background: rgba(232,195,106,.14); color: #f3e5bb; }

  .ed-senda-detail { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(16px, 2.4vw, 34px); padding: clamp(16px, 2.4vw, 28px); border: 1px solid rgba(232,195,106,.24); border-top: 3px solid var(--campaign-accent, var(--gold)); border-radius: 8px; background: linear-gradient(180deg, rgba(12,15,20,.92), rgba(8,10,14,.88)); backdrop-filter: blur(6px); animation: ed-epic-rise .5s ease-out both; }
  .ed-senda-detail .era { color: var(--campaign-accent, var(--gold)); font-size: 11px; letter-spacing: 2.4px; text-transform: uppercase; }
  .ed-senda-detail h3 { margin: 6px 0 10px; color: #f3e5bb; font-size: clamp(24px, 2.4vw, 32px); }
  .ed-senda-detail .story p { margin: 0 0 16px; color: #d4ccb9; font-size: 13.5px; line-height: 1.7; }
  .ed-senda-missions { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; position: relative; }
  .ed-senda-mission .thumb { width: 112px; height: 63px; border-radius: 4px; background: radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--campaign-accent, #c99a55) 30%, transparent), rgba(6,8,11,.9)) center / cover; border: 1px solid rgba(232,195,106,.28); box-shadow: inset 0 0 18px rgba(0,0,0,.55); filter: sepia(.18) saturate(1.05) contrast(1.05); }
  .ed-senda-mission.planned .thumb, .ed-senda-mission.locked .thumb { filter: grayscale(1) brightness(.55); }
  .ed-epic-bg--in { animation: ed-epic-fade .9s ease-out both, ed-epic-drift 48s ease-in-out infinite alternate; }
  @keyframes ed-epic-fade { from { opacity: 0; } to { opacity: 1; } }
  .ed-senda-mission { display: grid; grid-template-columns: 34px 112px minmax(0, 1fr) auto; align-items: center; gap: 14px; padding: 10px 12px; border-radius: 6px; background: rgba(232,195,106,.04); border: 1px solid rgba(232,195,106,.12); }
  .ed-senda-mission .node { width: 34px; height: 34px; display: grid; place-items: center; border-radius: 50%; font-family: Georgia, serif; font-weight: 700; border: 1px solid var(--gold); color: var(--gold); font-size: 14px; }
  .ed-senda-mission.done .node { background: var(--gold); color: #14161a; }
  .ed-senda-mission.locked { opacity: .55; }
  .ed-senda-mission.locked .node { border-color: rgba(255,255,255,.2); font-size: 12px; }
  .ed-senda-mission .label { color: var(--gold-dim); font-size: 10px; letter-spacing: 1.4px; text-transform: uppercase; }
  .ed-senda-mission b { display: block; color: #f0dfb7; font-family: Georgia, serif; font-size: 16px; margin: 2px 0; }
  .ed-senda-mission p { margin: 0; color: var(--text-dim); font-size: 12px; line-height: 1.5; }
  .ed-senda-mission.planned { background: transparent; border-style: dashed; border-color: rgba(232,195,106,.18); }
  .ed-senda-mission.planned .node { border-style: dashed; border-color: rgba(232,195,106,.35); color: var(--gold-dim); }
  .ed-senda-mission.planned b { color: #cfc2a3; }
  .ed-senda-mission.planned em { font-style: normal; color: var(--gold); }
  .ed-senda-mission .planned-tag { white-space: nowrap; padding: 4px 10px; border-radius: 999px; border: 1px dashed rgba(232,195,106,.35); color: var(--gold-dim); font-size: 10px; letter-spacing: 1.2px; text-transform: uppercase; }
  .ed-senda-mission .ed-primary, .ed-senda-mission .ed-ghostbtn { white-space: nowrap; padding: 8px 16px; font-size: 13px; }
  @media (max-width: 900px) {
    .ed-senda-track { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .ed-senda-detail { grid-template-columns: 1fr; }
    .ed-senda-mission { grid-template-columns: 34px 72px minmax(0, 1fr) auto; gap: 10px; }
    .ed-senda-mission .thumb { width: 72px; height: 41px; }
  }
`;
