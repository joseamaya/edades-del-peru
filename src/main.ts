import { publicAsset } from './util/publicAsset';

function showBootLoader(message = 'Cargando Edades del Perú…'): void {
  const loader = document.createElement('div');
  loader.id = 'boot-loader';
  loader.innerHTML = `<div class="boot-mark"></div><p>${message}</p>`;
  document.body.appendChild(loader);
}

function hideBootLoader(): void {
  document.getElementById('boot-loader')?.remove();
}

async function loadGame(): Promise<void> {
  showBootLoader();
  try {
    const { boot } = await import('./boot');
    await boot();
  } catch (error) {
    console.error(error);
    const loader = document.getElementById('boot-loader');
    if (loader) loader.innerHTML = '<p>No se pudo cargar el juego. Recarga la página.</p>';
    return;
  }
  hideBootLoader();
}

function hasDirectEntry(): boolean {
  const params = new URLSearchParams(window.location.search);
  return [
    'play',
    'load',
    'replay',
    'seed',
    'mission',
    'city',
    'scenery',
    'rig',
    'probe',
    'era',
    'period',
    'menu',
    'low',
    'fog',
    'art',
    'aiart',
    'intro',
    'cine',
    'speed',
    'noloop',
    'civ',
    'map',
    'mod',
    'fps',
    'lod',
  ].some((key) => params.has(key));
}

/** The ages behind the landing, in order: the same trailer frames as the main menu's gallery. */
const LANDING_AGES = ['caral', 'moche', 'yahuar', 'tupac', 'junin', 'brena'];
/** Seconds each age stays on the landing before the next fades in. */
const LANDING_AGE_SECONDS = 9;

/**
 * Decorate the static landing in index.html: the ages crossfading under drifting embers, and the gilt
 * button that loads the game bundle. The text and links live in the HTML so crawlers read them without JS.
 */
function prepareLanding(): void {
  const landing = document.getElementById('landing');
  if (!landing) {
    void loadGame();
    return;
  }
  const button = landing.querySelector('button');
  if (!button) {
    landing.remove();
    void loadGame();
    return;
  }
  const cycle = LANDING_AGES.length * LANDING_AGE_SECONDS;
  const fade = (1.6 / cycle) * 100;
  const hold = (LANDING_AGE_SECONDS / cycle) * 100;
  const style = document.createElement('style');
  style.textContent = `
    #landing .age { position: absolute; inset: -4%; background: center 45% / cover no-repeat; opacity: 0;
      animation: landing-age ${cycle}s linear infinite; filter: saturate(1.08) contrast(1.05); }
    #landing .age:first-child { opacity: 1; }
    @keyframes landing-age { 0% { opacity: 0; transform: scale(1.02); } ${fade}% { opacity: 1; }
      ${hold}% { opacity: 1; } ${hold + fade}% { opacity: 0; transform: scale(1.1); } 100% { opacity: 0; transform: scale(1.1); } }
    #landing .embers { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    #landing .embers i { position: absolute; left: var(--x); bottom: -12px; width: var(--s); height: var(--s); border-radius: 50%; opacity: 0;
      background: radial-gradient(circle, #fff1c4 0%, #f3b54a 45%, rgba(230,120,40,0) 72%); box-shadow: 0 0 8px 2px rgba(243,170,70,.55);
      animation: landing-ember var(--t) linear var(--d) infinite; }
    @keyframes landing-ember { 0% { opacity: 0; transform: translate(0, 0) scale(1); } 12% { opacity: .9; } 70% { opacity: .55; }
      100% { opacity: 0; transform: translate(var(--w), -78vh) scale(.4); } }
    @media (prefers-reduced-motion: reduce) {
      #landing .age { animation: none; }
      #landing .age:not(:first-child), #landing .embers { display: none; }
    }
  `;
  document.head.appendChild(style);
  landing.insertAdjacentHTML(
    'afterbegin',
    LANDING_AGES.map(
      (age, i) =>
        `<div class="age" style="background-image:url('${publicAsset(`media/menu/era-${age}.webp`)}');animation-delay:${i * LANDING_AGE_SECONDS - 1.6}s"></div>`,
    ).join(''),
  );
  const embers = Array.from({ length: 22 }, (_, i) => {
    const x = (i * 37) % 100;
    const size = 2 + ((i * 7) % 4);
    const time = 9 + ((i * 5) % 9);
    const delay = -((i * 13) % 17);
    const sway = ((i % 5) - 2) * 18;
    return `<i style="--x:${x}%;--s:${size}px;--t:${time}s;--d:${delay}s;--w:${sway}px"></i>`;
  }).join('');
  const embersHost = landing.querySelector('.embers');
  if (embersHost) embersHost.innerHTML = embers;
  button.addEventListener('click', () => {
    landing.remove();
    style.remove();
    const url = new URL(location.href);
    url.searchParams.set('menu', '1');
    history.replaceState(null, '', url);
    void loadGame();
  });
}

function start(): void {
  if (navigator.webdriver || hasDirectEntry()) {
    document.getElementById('landing')?.remove();
    void loadGame();
    return;
  }
  prepareLanding();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
