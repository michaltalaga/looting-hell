import type { Standing } from "../../road/ground";
import type { Goings } from "../goings";
import { LADEN, STROLL } from "../rooms";
import { isInAfter, MEASURED_IN, settingInAt, SETTINGS, wayInto } from "./relicWindow";
import type { RelicWindow, WayIn, WindowFor } from "./relicWindow";

/** Whoever brings a relic waits for those who are to look on for so long at most, once they stand before its window, in seconds. */
const WAITS = 20;

/** A relic on its way home: who brings it, which it is, where it goes, and how whoever brings it sets it in there from where they stand. */
interface UnderWay extends WayIn {
  readonly id: string;
  readonly window: RelicWindow;
  readonly doing: "comes" | "sets";
  /** For how long they have been waiting there, or setting it in, in seconds. */
  readonly since: number;
}

const isSameWindow = (one: RelicWindow, other: RelicWindow): boolean => one.x === other.x && one.z === other.z && one.height === other.height;

/** A relic brought home in somebody's arms, and set in its window before everybody's eyes. */
export class RelicOnItsWay {
  /** The moves that setting off with it takes; those of setting it in may be made ready on the way. */
  static readonly moves: readonly string[] = [...MEASURED_IN, LADEN.walk, STROLL.stands.clip, STROLL.walk];
  private readonly goings: Goings;
  private readonly hasReady: (id: string, moves: readonly string[]) => boolean;
  private underWay: UnderWay | null = null;

  constructor({ goings, hasReady }: { readonly goings: Goings; readonly hasReady: (id: string, moves: readonly string[]) => boolean }) {
    this.goings = goings;
    this.hasReady = hasReady;
  }

  /** Whether somebody still has it in their arms, or has only just let go of it. */
  get isGoingOn(): boolean {
    return this.underWay !== null;
  }

  /** Whether it has yet to come to stand in its window. */
  get isOut(): boolean {
    const { underWay } = this;
    return underWay !== null && !(underWay.doing === "sets" && isInAfter(underWay.setting, underWay.since));
  }

  /** Where whoever brings it stands to set it in; null while nobody brings any. */
  get stands(): Standing | null {
    return this.underWay?.stands ?? null;
  }

  /** The window it is brought to; null while nobody brings any. */
  get window(): RelicWindow | null {
    return this.underWay?.window ?? null;
  }

  /** Has somebody bring a relic to this window; says whether there is a place to stand before it, or "not yet" while that isn't known. */
  bring(id: string, window: RelicWindow): boolean | "not yet" {
    const wayIn = wayInto(window, (places, { pose, but }) => this.goings.firstClear(id, places, pose, but));
    if (!wayIn) return false;
    if (wayIn === "not yet") return wayIn;
    this.underWay = { ...wayIn, id, window, doing: "comes", since: 0 };
    this.goings.send(id, { ...wayIn.stands, doing: "stand", goes: LADEN });
    return true;
  }

  /** Lets so many seconds pass. `window`: where its window is now, as that may be built on, or torn down, meanwhile; `areLookingOn`: whether all who are to see it are there. */
  pass(seconds: number, window: WindowFor, areLookingOn: boolean): void {
    const { goings, underWay } = this;
    if (!underWay) return;
    if (goings.ownPlaceOf(underWay.id) === null) this.underWay = null;
    else if (underWay.doing === "sets") this.setIn(underWay, seconds);
    else if (window === "not yet") return;
    else if (!window) this.leaveIt(underWay.id);
    else if (!isSameWindow(window, underWay.window)) this.bringElsewhere(underWay.id, window);
    else if (this.hasReady(underWay.id, SETTINGS) && goings.isInPlace(underWay.id)) this.wait(underWay, seconds, areLookingOn);
  }

  /** Has it be in its window at once, and whoever brought it where they belong. */
  end(): void {
    if (this.underWay) this.goings.putInPlace(this.underWay.id);
    this.underWay = null;
  }

  /** The window has gone to another place meanwhile, and they go there; if nobody can stand before it, they have nothing more to do with it. */
  private bringElsewhere(id: string, window: RelicWindow): void {
    if (this.bring(id, window) === false) this.leaveIt(id);
  }

  /** They have nothing more to do with it: they go where they belong. */
  private leaveIt(id: string): void {
    this.goings.send(id, null);
    this.underWay = null;
  }

  private wait(underWay: UnderWay, seconds: number, areLookingOn: boolean): void {
    const since = underWay.since + seconds;
    this.underWay = { ...underWay, since };
    if (!areLookingOn && since < WAITS) return;
    const { id, window, setting } = underWay;
    const { x, z, turn } = this.goings.stanceOf(id) ?? underWay.stands;
    this.underWay = { ...underWay, doing: "sets", since: 0 };
    this.goings.lend(id, () => ({ x, z, turn, ...settingInAt(setting, window, this.underWay?.since ?? setting.takes) }));
  }

  private setIn(underWay: UnderWay, seconds: number): void {
    const { id, setting } = underWay;
    const since = underWay.since + seconds;
    this.underWay = { ...underWay, since };
    if (since < setting.takes) return;
    this.goings.giveBack(id, true);
    this.leaveIt(id);
  }
}
