export interface DialogueLine {
  name: string;
  text: string;
  /** Shortest time on screen (s); a long line stays for as long as it takes to read. */
  duration: number;
  portrait?: string;
  /** Whether events have overtaken the line: it is not worth saying any more. */
  stale?: () => boolean;
}

/** Comfortable reading speed while playing (characters per second) and the time to notice the line. */
const READING_RATE = 17;
const NOTICE_SECONDS = 2;
/** What is left of the line on screen when a later event has something to say. */
const HURRIED_SECONDS = 3;

export function dialogueSeconds(line: DialogueLine): number {
  return Math.max(line.duration, NOTICE_SECONDS + line.text.length / READING_RATE);
}

/** The lines a mission speaks, one at a time: two in the same moment are read in order, never one over the other. */
export class DialogueQueue {
  private lines: DialogueLine[] = [];
  private left = 0;
  /** Time the line on screen has been up: 0 while the lines of one moment are still arriving. */
  private shown = 0;
  /** Lines spoken in the present moment, before the clock moved on. */
  private fresh = 0;

  get current(): DialogueLine | undefined {
    return this.lines[0];
  }

  /** Lines waiting behind the one on screen. */
  get waiting(): number {
    return Math.max(0, this.lines.length - 1);
  }

  /** An `urgent` line (a quake, a raid) takes the screen at once: whatever was being told is old news. */
  push(line: DialogueLine, urgent = false): void {
    if (this.lines.some((other) => other.text === line.text && other.name === line.name)) return;
    if (urgent) {
      this.lines = [line];
      this.fresh = 1;
      this.start();
      return;
    }
    this.lines.push(line);
    this.fresh++;
    if (this.lines.length === 1) this.start();
    else if (this.shown > 0) this.left = Math.min(this.left, HURRIED_SECONDS);
  }

  /** Drop the line on screen and move to the next one. */
  next(): void {
    this.lines.shift();
    while (this.lines[0]?.stale?.()) this.lines.shift();
    this.start();
  }

  /** The match is over: keep only the line spoken as it ended. False when it ended without a word. */
  keepClosing(): boolean {
    if (!this.fresh || !this.lines.length) return false;
    this.lines.splice(0, this.lines.length - 1);
    this.start();
    return true;
  }

  /** A new act opens: what was said before this moment belongs to the act that ended. */
  startAct(): void {
    const stale = this.lines.length - Math.min(this.fresh, this.lines.length);
    if (!stale) return;
    this.lines.splice(0, stale);
    this.start();
  }

  /** Advance the reading time; true when the line on screen changed. */
  update(dt: number): boolean {
    this.fresh = 0;
    if (!this.lines.length) return false;
    this.shown += dt;
    this.left -= dt;
    if (this.lines[0]!.stale?.()) this.left = Math.min(this.left, HURRIED_SECONDS);
    if (this.left > 0) return false;
    this.next();
    return true;
  }

  private start(): void {
    this.shown = 0;
    this.left = this.lines[0] ? dialogueSeconds(this.lines[0]) : 0;
  }
}
