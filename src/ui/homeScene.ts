import { publicAsset } from '../util/publicAsset';

/**
 * The scenes behind the home, shared by the landing (`src/main.ts`) and the main menu. It stays free of game
 * imports: the landing loads it before the player asks for the game bundle. Captures by `scripts/capture_home.mjs`.
 */

/** One scene per campaign, in series order; the names are the campaign ids. */
export const HOME_AGES = ['preinca', 'inca', 'virreinato', 'independencia', 'republica'] as const;
export type HomeAge = (typeof HOME_AGES)[number];

const SECONDS_PER_AGE = 9;

export interface HomeScenes {
  show(age: HomeAge): void;
  /** Hold the current scene while the player is looking at an age of their own choice. */
  hold(held: boolean): void;
}

export function isHomeAge(value: string | undefined): value is HomeAge {
  return (HOME_AGES as readonly (string | undefined)[]).includes(value);
}

function picture(age: HomeAge): HTMLPictureElement {
  const el = document.createElement('picture');
  const phone = document.createElement('source');
  phone.media = '(max-width: 700px)';
  phone.srcset = publicAsset(`media/home/${age}-phone.webp`);
  const img = document.createElement('img');
  img.alt = '';
  img.src = publicAsset(`media/home/${age}.webp`);
  el.append(phone, img);
  return el;
}

/**
 * Cycle the ages behind `home`, marking the matching `[data-age]` entry of its timeline. `home.dataset.age` holds
 * the current one, so the menu can open on the scene the landing was showing. Reduced motion stops the cycle, not
 * the player's own choice. It ends when `home` leaves the page.
 */
export function mountHomeScenes(home: HTMLElement, first: HomeAge): HomeScenes {
  const layer = home.querySelector('.home-scene') as HTMLElement;
  let held = false;
  let wanted = first;

  const mark = (age: HomeAge): void => {
    home.dataset.age = age;
    for (const item of home.querySelectorAll<HTMLElement>('[data-age]')) {
      item.classList.toggle('current', item.dataset.age === age);
    }
  };
  if (!layer.querySelector('img')) layer.append(picture(first));
  mark(first);

  const show = (age: HomeAge): void => {
    if (age === wanted) return;
    wanted = age;
    const next = picture(age);
    // Decoded first, so a scene never fades in half drawn; a missing file keeps the previous one.
    next
      .querySelector('img')!
      .decode()
      .then(() => {
        if (wanted !== age || !home.isConnected) return;
        const old = [...layer.children];
        next.className = 'in';
        layer.append(next);
        mark(age);
        window.setTimeout(() => old.forEach((el) => el.remove()), 1300);
      })
      .catch(() => undefined);
  };

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const timer = window.setInterval(() => {
      if (!home.isConnected) window.clearInterval(timer);
      else if (!held && !document.hidden) show(HOME_AGES[(HOME_AGES.indexOf(wanted) + 1) % HOME_AGES.length]!);
    }, SECONDS_PER_AGE * 1000);
  }
  return { show, hold: (value) => (held = value) };
}
