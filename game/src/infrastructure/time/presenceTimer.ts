import type { Clock } from "../../domain/ports/clock";
import type { PlayTimer } from "../../domain/ports/playTimer";

const MS = 1000;
/** The longest a player looks on without touching anything, such as at the enemy's turn or a long text. After more they are taken to have left the game open. */
const LONGEST_LOOK = 3 * 60 * MS;
/** What shows that the player is there. */
const TOUCHES = ["pointermove", "pointerdown", "keydown", "wheel"] as const;

/** Counts the time the page is in sight and its player is there. */
export class PresenceTimer implements PlayTimer {
  private readonly page: Document;
  private readonly clock: Clock;
  /** Milliseconds played that nobody has asked for yet, and until when they are counted; null while the page is out of sight. */
  private counted = 0;
  private until: number | null;

  constructor(page: Document, clock: Clock) {
    this.page = page;
    this.clock = clock;
    this.until = page.hidden ? null : clock.now();
    for (const touch of TOUCHES) page.addEventListener(touch, () => this.count(), { capture: true, passive: true });
    page.addEventListener("visibilitychange", () => this.count());
  }

  take(): number {
    this.count();
    const seconds = Math.floor(this.counted / MS);
    this.counted -= seconds * MS;
    return seconds;
  }

  private count(): void {
    const now = this.clock.now();
    // The clock may have been set back meanwhile.
    if (this.until !== null) this.counted += Math.max(0, Math.min(now - this.until, LONGEST_LOOK));
    this.until = this.page.hidden ? null : now;
  }
}
