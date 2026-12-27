import type { City, CityNeedId, CityNeedWords } from '../campaign/City';
import type { HomePlaceNeed } from '../campaign/CityHomes';
import { WEAK_BOND } from '../campaign/CityProvinces';
import type { Mission } from '../campaign/Mission';
import { escapeHtml } from '../util/escapeHtml';
import type { BuildingKind } from '../core/types';
import { t } from '../i18n';

const NEED_ICON: Record<CityNeedId, string> = { water: '💧', food: '🌽', sea: '🐟', valley: '🌱', household: '🏺' };

/** The mission's own words for a need, or the shared ones. */
function needWords(city: City, id: CityNeedId): CityNeedWords {
  return (
    city.def.words?.[id] ?? {
      icon: NEED_ICON[id],
      label: t(`city.need.${id}`),
      advice: t(`city.advice.${id}`),
    }
  );
}

function homesAdvice(city: City, need: HomePlaceNeed, count: number): string {
  // Where the canal is a drain, the dwellings drink from the rivers.
  if (need === 'water' && city.homes.def.waterReach === undefined) return t('city.advice.homes.river', { count });
  if (need !== 'water' && city.homes.provider(need) === 'unbuilt')
    return t(need === 'fire' ? 'city.advice.homes.noFire' : 'city.advice.homes.noWorkshop', { count });
  return t(`city.advice.homes.${need}`, { count });
}
/** Below this share a need reads as failing, not as merely tight. */
const NEED_FAILING = 0.5;
/** Seconds the arrival countdown is rounded to, so the line does not change on every refresh. */
const ARRIVAL_STEP = 5;

export const CITY_PANEL_CSS = `
  #ed-city { position: absolute; top: 56px; left: var(--bar-gap); width: 256px; padding: 9px 12px 8px; border: 1px solid rgba(232,195,106,.55); border-radius: 3px; pointer-events: auto; color: #eae2cc; font-size: 12px;
    background: linear-gradient(180deg, rgba(33,26,16,.95), rgba(10,9,7,.96)); box-shadow: 0 10px 30px rgba(0,0,0,.55); }
  #ui-root.menu-open #ed-city, #ui-root:has(> .ed-overlay:not(.hidden)) #ed-city { display: none; }
  #ed-city h4 { display: flex; justify-content: space-between; margin: 0 0 6px; font: 700 12px Georgia, serif; letter-spacing: 2px; text-transform: uppercase; color: var(--gold); }
  #ed-city h4 span:last-child { font-size: 11px; letter-spacing: .5px; text-transform: none; color: #cdbf9c; }
  #ed-city .mood { display: flex; align-items: center; gap: 8px; }
  #ed-city .bar { flex: 1; height: 7px; border-radius: 4px; background: rgba(255,255,255,.12); overflow: hidden; }
  #ed-city .bar i { display: block; height: 100%; background: var(--green); }
  #ed-city.tight .bar i { background: var(--gold); }
  #ed-city.bad .bar i { background: var(--red); }
  #ed-city .row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px; margin-top: 6px; }
  #ed-city .row span { white-space: nowrap; }
  #ed-city .need { font-size: .92em; }
  #ed-city .need.ok b { color: var(--green); }
  #ed-city .need.tight b { color: var(--gold); }
  #ed-city .need.bad { color: var(--red); font-weight: 700; }
  #ed-city .goods { border-top: 1px solid rgba(232,195,106,.2); padding-top: 6px; }
  #ed-city .advice { margin-top: 6px; line-height: 1.35; color: #cdbf9c; }
  #ui-root:has(#ed-city.show) #ed-alerts { top: var(--city-bottom, 326px); }
  @media (min-width: 1700px) { #ed-city { top: 66px; width: 310px; font-size: 14px; } }
`;

/** Clear space between the panel and the alerts under it (px). */
const ALERTS_GAP = 8;

/** Below this bond a centre is worth the player's attention. */
const BOND_TIGHT = 50;

/** What the most distant centre is waiting for, or null while they are all close enough. */
function bondsAdvice(city: City, names: Record<string, string>): string | null {
  const provinces = city.provinces;
  const far = provinces?.states().sort((a, b) => a.bond - b.bond)[0];
  if (!provinces || !far) return null;
  if (!provinces.seated()) return t('city.advice.bondSeat');
  if (provinces.caravans() === 0) return t('city.advice.bondCaravan');
  if (far.bond >= BOND_TIGHT || far.coming > 0 || !far.short) return null;
  return t('city.advice.bondGoods', { name: far.def.name, good: (names[far.short] ?? far.short).toLowerCase() });
}

/** The provincial centres and how close each one is; a llama marks those with goods on the way. */
function bondsRow(city: City): string {
  const states = city.provinces?.states() ?? [];
  if (!states.length) return '';
  const icon = (good: string) => city.def.workshops.find((w) => w.good === good)?.icon ?? '';
  const rows = states.map(({ def, bond, coming, asks, pressing }) => {
    const wants = pressing
      ? ` ${Object.entries(asks)
          .map(([good, n]) => `${icon(good)}${n}`)
          .join(' ')}`
      : '';
    const state = bond >= BOND_TIGHT ? 'ok' : bond >= WEAK_BOND ? 'tight' : 'bad';
    return `<span class="need ${state}">${escapeHtml(def.name)}${wants}${coming ? ' 🦙' : ''} <b>${Math.round(bond)}</b></span>`;
  });
  return `<div class="row goods bonds" title="${t('city.bonds.tip')}">${rows.join('')}</div>`;
}

/** What the player should do now: the worst need first, then room, then who is on the way. */
function advice(
  city: City,
  food: number,
  names: Record<string, string>,
  buildingName: (kind: BuildingKind) => string,
): string {
  const ruin = city.hardship?.ruinIn() ?? null;
  const seconds = (left: number) => Math.ceil(left / ARRIVAL_STEP) * ARRIVAL_STEP;
  if (ruin !== null) return t('city.advice.ruin', { seconds: seconds(ruin) });
  const hardship = city.hardship?.countdown();
  if (hardship?.need === 'water' && hardship.left > 0 && city.flooded()) return t('city.advice.waterFlood');
  if (hardship) {
    const need = hardship.need === 'water' ? 'water' : 'food';
    if (hardship.left <= 0) return t(`city.advice.leaving.${need}`);
    return t(`city.advice.leavingIn.${need}`, { seconds: seconds(hardship.left) });
  }
  if (city.closed()) return city.def.closure!.advice;
  const worst = [...city.needs].sort((a, b) => a.met - b.met)[0];
  if (worst && worst.met < 1) {
    if (worst.id === 'water' && city.dry()) return t('city.advice.waterDry');
    if (worst.id === 'water' && worst.met === 0 && city.flooded()) return t('city.advice.waterFlood');
    if (worst.id === 'water' && worst.met > 0) return t('city.advice.waterShared');
    const words = needWords(city, worst.id);
    const shop = worst.id === 'household' ? city.missingHouseholdShop() : null;
    if (shop) return t('city.advice.householdShop', { need: words.label.toLowerCase(), building: buildingName(shop) });
    return words.advice;
  }
  const guests = city.visitors();
  if (guests && guests.phase !== 'staying') {
    const short = Object.entries(guests.goods).find(([good, n]) => city.stockOf(good) < n);
    if (short)
      return t('city.advice.guestsGoods', {
        people: guests.people,
        count: short[1],
        good: names[short[0]] ?? short[0],
      });
    if (food < guests.food) return t('city.advice.guestsFood', { people: guests.people, food: guests.food });
  }
  const bonds = bondsAdvice(city, names);
  if (bonds) return bonds;
  if (city.crowded()) return t('city.advice.crowded');
  const held = city.homes.heldBack();
  if (held?.need === 'water') return homesAdvice(city, 'water', held.count);
  const soon = city.arrivalIn();
  if (soon !== null) return t('city.advice.arrival', { seconds: Math.ceil(soon / ARRIVAL_STEP) * ARRIVAL_STEP });
  if (held) return homesAdvice(city, held.need, held.count);
  return t('city.advice.content');
}

/** The visitors: who comes, when, what receiving them takes and how well known the centre is. */
function visitorsRow(city: City, food: number): string {
  const guests = city.visitors();
  const def = city.def.visitors;
  if (!guests || !def) return '';
  const icon = (good: string) => city.def.workshops.find((w) => w.good === good)?.icon ?? '';
  const mark = (ok: boolean, text: string) => `<span class="need ${ok ? 'ok' : 'tight'}"><b>${text}</b></span>`;
  const takes =
    guests.phase === 'staying'
      ? ''
      : mark(food >= guests.food, `🌽 ${guests.food}`) +
        Object.entries(guests.goods)
          .map(([good, n]) => mark(city.stockOf(good) >= n, `${icon(good)} ${n}`))
          .join('');
  const seconds = Math.ceil(guests.left / ARRIVAL_STEP) * ARRIVAL_STEP;
  return (
    `<div class="row goods guests" title="${t('city.guests.tip')}"><span>${def.icon} ${t(`city.guests.${guests.phase}`, { people: guests.people, seconds })}</span>` +
    `${takes}<span>${t('city.guests.renown', { renown: guests.renown })}</span></div>`
  );
}

/** The living city at a glance: its families, how they live, what they lack and what the workshops hold. */
export class CityPanel {
  private readonly el = document.createElement('div');
  private shown = '';

  constructor(private readonly root: HTMLElement) {
    this.el.id = 'ed-city';
    this.el.style.display = 'none';
    root.appendChild(this.el);
  }

  refresh(mission: Mission | null, food: number, hidden: boolean, buildingName: (kind: BuildingKind) => string): void {
    const city = mission?.city;
    const show = !!city?.active && !hidden;
    this.el.style.display = show ? '' : 'none';
    this.el.classList.toggle('show', show);
    if (!city || !show) return;
    const mood = Math.round(city.wellbeing);
    const needs = city.needs
      .map(({ id, met }) => {
        const state = met >= 1 ? 'ok' : met >= NEED_FAILING ? 'tight' : 'bad';
        const words = needWords(city, id);
        return `<span class="need ${state}">${words.icon} ${escapeHtml(words.label)} <b>${met >= 1 ? '✓' : `${Math.round(met * 100)}%`}</b></span>`;
      })
      .join('');
    const census = city.homes.census();
    const homes = city.homes.def.levels
      .map((level, i) => `<span title="${escapeHtml(level.name)}">${level.icon} ${census[i]}</span>`)
      .join('');
    const empty = city.homes.empty();
    const vacant = empty ? `<span class="need bad" title="${t('city.homes.empty')}">🚪 <b>${empty}</b></span>` : '';
    const goods = city.def.workshops
      .map((w) => {
        const name = escapeHtml(mission?.def.goodNames?.[w.good] ?? w.good);
        return `<span title="${name}">${w.icon} ${city.stockOf(w.good)}/${w.cap}</span>`;
      })
      .join('');
    const html =
      `<h4><span>${t('city.title')}</span><span>${t('city.families', { count: city.families() })}</span></h4>` +
      `<div class="mood" title="${t('city.moodTip')}"><span>${t('city.mood')}</span><div class="bar"><i style="width:${mood}%"></i></div><b>${mood}</b></div>` +
      `<div class="row">${needs}</div><div class="row goods homes" title="${t('city.homesTip')}">${homes}${vacant}</div><div class="row goods">${goods}</div>${bondsRow(city)}${visitorsRow(city, food)}<div class="advice">${advice(city, food, mission.def.goodNames ?? {}, buildingName)}</div>`;
    if (html === this.shown) return;
    this.shown = html;
    this.el.classList.toggle('bad', mood < 40);
    this.el.classList.toggle('tight', mood >= 40 && mood < 60);
    this.el.innerHTML = html;
    // The alerts stack under the panel, whose height depends on what this city has to tell.
    if (this.el.offsetHeight > 0)
      this.root.style.setProperty('--city-bottom', `${this.el.offsetTop + this.el.offsetHeight + ALERTS_GAP}px`);
  }
}
