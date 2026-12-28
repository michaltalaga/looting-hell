import type { Leisure } from "./leisure";

/** A bit of work whose turn hasn't come yet. */
interface Waiting {
  readonly work: () => Promise<void>;
  readonly canWait: () => boolean;
}

/** Has work done one bit at a time: first what somebody waits for, in the order it was asked for, and what can wait only once there is nothing else, each bit in a moment of leisure. */
export class Turns {
  private readonly leisure: Leisure;
  private readonly waiting: Waiting[] = [];
  private isBusy = false;
  private lookNow: () => void = () => undefined;

  constructor(leisure: Leisure) {
    this.leisure = leisure;
  }

  /** `canWait` is asked anew whenever the next is picked. */
  take<Done>(work: () => Promise<Done>, canWait: () => boolean): Promise<Done> {
    return new Promise((resolve, reject) => {
      this.waiting.push({ work: () => work().then(resolve, reject), canWait });
      this.lookAgain();
      if (!this.isBusy) void this.goOn();
    });
  }

  /** What could wait so far may not be able to any more. */
  lookAgain(): void {
    this.lookNow();
  }

  private async goOn(): Promise<void> {
    this.isBusy = true;
    let took = 0;
    while (this.waiting.length > 0) {
      const next = await this.next(took);
      const began = performance.now();
      await next?.work();
      took = performance.now() - began;
    }
    this.isBusy = false;
  }

  private async next(tookMs: number): Promise<Waiting | undefined> {
    let leisure: Promise<boolean> | null = null;
    let isAtLeisure = false;
    for (;;) {
      const pressing = this.waiting.findIndex(({ canWait }) => !canWait());
      if (pressing >= 0 || isAtLeisure) return this.waiting.splice(Math.max(pressing, 0), 1)[0];
      leisure ??= this.leisure(tookMs).then(() => true);
      isAtLeisure = await Promise.race([leisure, new Promise<boolean>((resolve) => (this.lookNow = () => resolve(false)))]);
    }
  }
}
