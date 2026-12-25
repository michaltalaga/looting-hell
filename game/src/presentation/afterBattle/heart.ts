/** The seconds from one beat to the next while it races: at first, how much shorter each is than the one before, and at the least. */
const RACES = { first: 0.8, by: 0.9, least: 0.36 } as const;
/** While it calms down: how much longer each is than the one before, and at the most, after which it isn't heard any more. */
const CALMS = { by: 1.25, most: 1 } as const;
const MS = 1000;

/** How long it is to the next beat after a gap this long; null where no more is heard. */
type Rhythm = (gap: number) => number | null;
const RACING: Rhythm = (gap) => Math.max(RACES.least, gap * RACES.by);
const CALMING: Rhythm = (gap) => (gap * CALMS.by > CALMS.most ? null : gap * CALMS.by);

/** A heart that beats faster and faster while a fate is awaited, and calms down again if it isn't stopped. It keeps the player's own time, however fast all else goes. */
export class Heart {
  private readonly beat: () => void;
  private timer = 0;
  private rhythm = RACING;

  constructor(beat: () => void) {
    this.beat = beat;
  }

  start(): void {
    this.stop();
    this.rhythm = RACING;
    this.beatAndWait(RACES.first);
  }

  /** From its next beat on it beats slower and slower, until it isn't heard any more. */
  calm(): void {
    this.rhythm = CALMING;
  }

  stop(): void {
    window.clearTimeout(this.timer);
  }

  private beatAndWait(gap: number | null): void {
    this.beat();
    if (gap !== null) this.timer = window.setTimeout(() => this.beatAndWait(this.rhythm(gap)), gap * MS);
  }
}
