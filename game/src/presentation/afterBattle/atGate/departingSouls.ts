import type { CampShow, Vapour } from "../../camp/campEngine";

/** A soul begins to leave this long after the last breath begins, and is gone this long after that, in seconds. */
const LEAVES = { after: 0.6, takes: 4 } as const;

/** Souls on their way out of the dead: what is left of somebody steams off the body as it goes limp, thread by thread, until it is dry. It is seen of the latest one alone. */
export class DepartingSouls {
  private readonly show: Pick<CampShow, "vapour">;
  private on: { readonly body: () => Vapour["off"]; readonly since: number } | null = null;

  constructor(show: Pick<CampShow, "vapour">) {
    this.show = show;
  }

  /** Somebody breathes their last now. `body`: from where to where it lies. */
  leave(body: () => Vapour["off"], now: number): void {
    this.on = { body, since: now + LEAVES.after };
  }

  clear(): void {
    this.on = null;
  }

  update(now: number): void {
    const { on } = this;
    const share = on ? (now - on.since) / LEAVES.takes : 0;
    if (share >= 1) this.on = null;
    this.show.vapour(on && share > 0 && share < 1 ? { off: on.body(), share } : null);
  }
}
