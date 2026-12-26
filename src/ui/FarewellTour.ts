import type { FarewellShot } from '../campaign/types';
import { t } from '../i18n';
import { escapeHtml } from '../util/escapeHtml';

/** Share of the glide after which the place is near enough to be told. */
const TOLD_AT = 0.55;
/** Reading speed (characters per second) and the time to notice the words, as in the narrator's lines. */
const READING_RATE = 17;
const NOTICE_SECONDS = 2;

/** Seconds a shot lasts: the glide there, then long enough to read its words. */
export function shotSeconds(shot: FarewellShot): number {
  return shot.seconds * TOLD_AT + NOTICE_SECONDS + (shot.title.length + shot.text.length) / READING_RATE;
}

export const FAREWELL_CSS = `
  .ed-farewell { position: absolute; inset: 0; z-index: 28; pointer-events: none; }
  .ed-farewell::before, .ed-farewell::after { content: ''; position: absolute; left: 0; right: 0; height: 9vh; background: #05070a; animation: farewell-bar .9s ease both; }
  .ed-farewell::before { top: 0; }
  .ed-farewell::after { bottom: 0; }
  .ed-farewell .words { position: absolute; left: 0; right: 0; bottom: 9vh; padding: 46px max(24px, 14vw) 20px; text-align: center; background: linear-gradient(180deg, rgba(3,6,9,0), rgba(3,6,9,.8)); opacity: 0; transition: opacity .6s ease; }
  .ed-farewell .words.told { opacity: 1; }
  .ed-farewell .words b { display: block; color: var(--gold); font: 700 13px Georgia, serif; letter-spacing: 3px; text-transform: uppercase; }
  .ed-farewell .words p { max-width: 720px; margin: 8px auto 0; color: #f4e7c2; font: 19px/1.5 Georgia, 'Times New Roman', serif; text-wrap: balance; text-shadow: 0 2px 10px rgba(0,0,0,.9); }
  .ed-farewell button { position: absolute; z-index: 1; right: 18px; bottom: calc(4.5vh - 21px); }
  /* The words name each place: the names on the ground would run under them. */
  body:has(.ed-farewell) #ed-world-labels { display: none; }
  @keyframes farewell-bar { from { height: 0; } }
  @media (max-height: 480px) {
    .ed-farewell .words { padding: 28px 24px 10px; }
    .ed-farewell .words p { margin-top: 4px; font-size: 15px; line-height: 1.35; }
    .ed-farewell button { bottom: 0; }
  }
  @media (prefers-reduced-motion: reduce) { .ed-farewell::before, .ed-farewell::after { animation: none; } }
`;

/**
 * The mission is won: before the epilogue the camera goes over what the player raised, one place at a time, with
 * the valley alive under it. The button, Escape, Enter or the space bar go straight to the epilogue.
 */
export class FarewellTour {
  private readonly root = document.createElement('div');
  private readonly words: HTMLElement;
  private timers: number[] = [];

  constructor(
    host: HTMLElement,
    private readonly shots: readonly FarewellShot[],
    private readonly fly: (shot: FarewellShot, seconds: number) => void,
    private readonly done: () => void,
  ) {
    this.root.className = 'ed-farewell';
    this.root.innerHTML = `<div class="words" role="status"></div><button type="button" class="ed-ghostbtn">${t('hud.cinematic.skip')}</button>`;
    this.words = this.root.querySelector('.words') as HTMLElement;
    const skip = this.root.querySelector('button') as HTMLButtonElement;
    skip.addEventListener('click', () => this.finish());
    window.addEventListener('keydown', this.onKey, true);
    host.appendChild(this.root);
    skip.focus({ preventScroll: true });
    this.show(0);
  }

  isOpen(): boolean {
    return this.root.isConnected;
  }

  /** Take it off the screen without going on to the epilogue. */
  dispose(): void {
    this.timers.forEach((timer) => window.clearTimeout(timer));
    this.timers = [];
    window.removeEventListener('keydown', this.onKey, true);
    this.root.remove();
  }

  private finish(): void {
    if (!this.isOpen()) return;
    this.dispose();
    this.done();
  }

  private show(index: number): void {
    const shot = this.shots[index];
    if (!shot) return this.finish();
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.words.classList.remove('told');
    this.fly(shot, still ? 0.01 : shot.seconds);
    this.timers = [
      window.setTimeout(
        () => {
          this.words.innerHTML = `<b>${escapeHtml(shot.title)}</b><p>${escapeHtml(shot.text)}</p>`;
          this.words.classList.add('told');
        },
        shot.seconds * TOLD_AT * 1000,
      ),
      window.setTimeout(() => this.show(index + 1), shotSeconds(shot) * 1000),
    ];
  }

  private onKey = (event: KeyboardEvent): void => {
    if (!['Escape', 'Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    this.finish();
  };
}
