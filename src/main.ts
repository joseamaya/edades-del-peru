import { mountHomeScenes } from './ui/homeScene';

function showBootLoader(message = 'Cargando Edades del Perú…'): void {
  const loader = document.createElement('div');
  loader.id = 'boot-loader';
  loader.innerHTML = `<div class="boot-mark"></div><p>${message}</p>`;
  document.body.appendChild(loader);
}

function hideBootLoader(): void {
  document.getElementById('boot-loader')?.remove();
}

async function bootGame(): Promise<void> {
  const { boot } = await import('./boot');
  await boot();
}

async function loadGame(): Promise<void> {
  showBootLoader();
  try {
    await bootGame();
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

/**
 * Load the game behind the landing and hand over to the main menu, which is the same screen in another state:
 * the scene and the title stay, the text gives way to the loading line and then to the menu.
 */
async function enterMenu(landing: HTMLElement): Promise<void> {
  landing.classList.add('entering');
  const status = landing.querySelector('.home-loading') as HTMLElement;
  status.innerHTML = '<p>Preparando el juego…</p><i></i>';
  try {
    await bootGame();
  } catch (error) {
    console.error(error);
    status.classList.add('failed');
    status.innerHTML =
      '<p>No se pudo cargar el juego. Revisa tu conexión.</p><button class="home-play" type="button">Reintentar</button>';
    const retry = status.querySelector('button') as HTMLButtonElement;
    retry.addEventListener('click', () => location.reload());
    retry.focus();
    return;
  }
  landing.inert = true;
  landing.setAttribute('aria-hidden', 'true');
  landing.classList.add('leaving');
  window.setTimeout(() => landing.remove(), 450);
}

/** The text and links live in index.html so crawlers read them without JS; this adds the scenes and the button. */
function prepareLanding(landing: HTMLElement): void {
  mountHomeScenes(landing, 'preinca');
  const button = landing.querySelector('#landing-play') as HTMLButtonElement;
  // Pointing at the button is intent enough to start the download; a failure surfaces on the click.
  const warm = (): void => void import('./boot').catch(() => undefined);
  for (const type of ['pointerenter', 'focus', 'touchstart'] as const) {
    button.addEventListener(type, warm, { once: true, passive: true });
  }
  button.addEventListener('click', () => {
    const url = new URL(location.href);
    url.searchParams.set('menu', '1');
    history.replaceState(null, '', url);
    void enterMenu(landing);
  });
}

function start(): void {
  const landing = document.getElementById('landing');
  if (landing && new URLSearchParams(location.search).get('menu') === '1') {
    void enterMenu(landing);
  } else if (!landing || navigator.webdriver || hasDirectEntry()) {
    landing?.remove();
    void loadGame();
  } else {
    prepareLanding(landing);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
