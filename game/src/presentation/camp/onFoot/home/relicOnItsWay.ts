import type { Standing } from "../../road/ground";
import type { Goings } from "../goings";
import type { Gait } from "../rooms";
import { STROLL } from "../rooms";
import { PeelPutBack } from "./peelPutBack";
import { isInAfter, settingInAt, wayInto } from "./relicWindow";
import type { RelicWindow, WayIn, WindowFor } from "./relicWindow";
import { isLifted } from "./settingIn";
import type { Setting } from "./settingIn";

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

/** The moves of going about so. */
const movesOf = ({ stands, walk }: Gait): readonly string[] => [stands.clip, walk];
/** The moves of setting something in, and of all that comes after it. */
const doingSo = (setting: Setting): readonly string[] => [setting.clip, ...(isLifted(setting) ? PeelPutBack.moves : [])];

/** A relic brought home by somebody, in both arms or on the long shovel, and set in its window before everybody's eyes. */
export class RelicOnItsWay {
  /** The moves that whoever brings it needs whichever window it goes to. */
  static readonly moves: readonly string[] = movesOf(STROLL);
  private readonly goings: Goings;
  private readonly putBack: PeelPutBack;
  private readonly hasReady: (id: string, moves: readonly string[]) => boolean;
  private underWay: UnderWay | null = null;

  constructor({ goings, hasReady }: { readonly goings: Goings; readonly hasReady: (id: string, moves: readonly string[]) => boolean }) {
    this.goings = goings;
    this.putBack = new PeelPutBack(goings);
    this.hasReady = hasReady;
  }

  /** Whether somebody still brings it, or has only just let go of it, or of the shovel. */
  get isGoingOn(): boolean {
    return this.underWay !== null || this.putBack.isGoingOn;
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

  /** Has somebody bring a relic to this window, the moves of setting it in being made ready on the way; says whether they can get it in, or "not yet" while that isn't known, or they can't set off. */
  bring(id: string, window: RelicWindow): boolean | "not yet" {
    const wayIn = wayInto(window, (places, pose) => this.goings.firstClear(id, places, pose, "hands"));
    if (!wayIn) return false;
    if (wayIn === "not yet" || !this.hasReady(id, movesOf(wayIn.setting.goes))) return "not yet";
    this.underWay = { ...wayIn, id, window, doing: "comes", since: 0 };
    this.goings.send(id, { ...wayIn.stands, doing: "stand", goes: wayIn.setting.goes });
    return true;
  }

  /** Lets so many seconds pass. `window`: where its window is now, as that may be built on, or torn down, meanwhile; `areLookingOn`: whether all who are to see it are there. */
  pass(seconds: number, window: WindowFor, areLookingOn: boolean): void {
    const { goings, underWay } = this;
    this.putBack.pass(seconds);
    if (!underWay) return;
    if (goings.ownPlaceOf(underWay.id) === null) this.underWay = null;
    else if (underWay.doing === "sets") this.setIn(underWay, seconds);
    else if (window === "not yet") return;
    else if (!window) this.leaveIt(underWay.id);
    else if (!isSameWindow(window, underWay.window)) this.bringElsewhere(underWay.id, window);
    else if (this.hasReady(underWay.id, doingSo(underWay.setting)) && goings.isInPlace(underWay.id)) this.wait(underWay, seconds, areLookingOn);
  }

  /** Has it be in its window at once, and whoever brought it where they belong. */
  end(): void {
    if (this.underWay) this.goings.putInPlace(this.underWay.id);
    this.underWay = null;
    this.putBack.end();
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
    const { id, setting, window: { peel } } = underWay;
    const since = underWay.since + seconds;
    this.underWay = { ...underWay, since };
    if (since < setting.takes) return;
    this.goings.giveBack(id, true);
    if (!isLifted(setting) || !peel) return this.leaveIt(id);
    this.underWay = null;
    this.putBack.begin(id, peel);
  }
}
