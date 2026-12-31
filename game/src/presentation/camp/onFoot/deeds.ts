import type { Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import type { Goings } from "./goings";
import type { Stance } from "./performer";

/** Something done on the spot. */
export interface Deed {
  /** In seconds. */
  readonly takes: number;
  /** How whoever does it is so many seconds into it, and once it is done. */
  readonly at: (seconds: number) => Omit<Stance, keyof Standing>;
  readonly ends: Pose;
  /** What comes of it from so many seconds into it on, the soonest first; told where they stand. */
  readonly turns: readonly { readonly after: number; readonly so: (stands: Standing) => void }[];
}

/** Whoever does a deed, where they stand, for how long they have been at it, and how much of what comes of it has. */
interface Doing {
  readonly id: string;
  readonly stands: Standing;
  readonly deed: Deed;
  readonly since: number;
  readonly turned: number;
}

/** Has somebody do one deed after another where they stand; between them they are their own master. */
export class Deeds {
  private readonly goings: Pick<Goings, "stanceOf" | "lend" | "giveBack">;
  private doing: Doing | null = null;

  constructor(goings: Pick<Goings, "stanceOf" | "lend" | "giveBack">) {
    this.goings = goings;
  }

  /** Whether one is being done now. */
  get isGoingOn(): boolean {
    return this.doing !== null;
  }

  /** Has somebody begin one, right where they are; nothing comes of it where they can't be seen. */
  begin(id: string, deed: Deed): void {
    const stance = this.goings.stanceOf(id);
    if (!stance) return;
    const { x, z, turn } = stance;
    const stands = { x, z, turn };
    this.doing = { id, stands, deed, since: 0, turned: 0 };
    this.goings.lend(id, () => ({ ...stands, ...(this.doing ? deed.at(Math.min(this.doing.since, deed.takes)) : { pose: deed.ends }) }));
    this.pass(0);
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    const { doing } = this;
    if (!doing) return;
    const { id, stands, deed } = doing;
    const since = doing.since + seconds;
    const due = deed.turns.filter(({ after }) => since >= after).length;
    this.doing = { ...doing, since, turned: due };
    for (const { so } of deed.turns.slice(doing.turned, due)) so(stands);
    if (since < deed.takes) return;
    this.doing = null;
    this.goings.giveBack(id, true);
  }

  /** Has whoever does one leave off, as it is no longer wanted. */
  drop(): void {
    const { doing } = this;
    this.doing = null;
    if (doing) this.goings.giveBack(doing.id, true);
  }

  /** Has it be over at once, with whoever did it seen to by others. */
  forget(): void {
    this.doing = null;
  }
}
