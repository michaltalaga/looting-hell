import { shareOf } from "../../../domain/shares";
import type { Room } from "../../battle/room/room";
import type { Goings } from "../../camp/onFoot/goings";
import type { CampBand } from "../../camp/people/campBand";
import type { CampFigure, CampLook, Villager } from "../../camp/road/campLook";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import { SmallTalk } from "../../camp/smallTalk";
import { DeathList } from "./deathList";
import type { MeasuringMoment } from "./measuringMoment";
import { HIS_POSES } from "./measuringMoves";
import type { Going } from "./undertakersRound";
import { UndertakersRound } from "./undertakersRound";
import { UndertakerTag } from "./undertakerTag";

/** The drollery that he is here for, by its id in the content. */
export const MEASURES_THE_LIVING = "undertaker-measures";
/** Who he is among those there, whose fighters have ids of their own. */
export const UNDERTAKER = "the undertaker";

/** How much of the light on him shows where he waits, at the edge of the dark, and beside those who go. */
const LIT = { waiting: 0.45, atWork: 0.95 } as const;

/** What he needs of the scene where a team is picked. */
export interface MusterScene {
  readonly band: Pick<CampBand, "topOf" | "makeReady">;
  readonly goings: Goings;
  readonly kept: () => readonly Room[];
  readonly heightAt: (at: GroundPoint) => number;
  /** What a fighter is called; null for one who has left the band. */
  readonly nameOf: (id: string) => string | null;
  readonly hear: (moment: MeasuringMoment) => void;
  /** Has him say this; `over`: called once he has. */
  readonly say: (words: string, over: () => void) => void;
}

/** The Undertaker as a team is picked for somewhere dangerous: he measures whoever goes, just in case. */
export class Undertaker {
  readonly figure: CampFigure;
  readonly tag: UndertakerTag;
  private readonly round: UndertakersRound;
  private readonly list = new DeathList();
  private readonly talk = new SmallTalk();
  private home: GroundPoint | null = null;

  /** Whoever looks after the graves of this camp; null where nobody does, or they have none of the moves for it. */
  static of(look: CampLook, scene: MusterScene): Undertaker | null {
    const who = look.cemeteryLife.graveside.map(({ villager }) => look.villager(villager)).find((each) => each !== null);
    const figure = who ? look.figureOf({ villagerId: who.id }) : null;
    return who && figure?.campClips ? new Undertaker(who, figure, scene) : null;
  }

  private constructor(who: Villager, figure: CampFigure, { band, goings, kept, heightAt, nameOf, hear, say }: MusterScene) {
    this.figure = figure;
    const { list } = this;
    const crownOf = (id: string, from: GroundPoint) => {
      const top = band.topOf(id);
      return top === null ? null : top - heightAt(from);
    };
    this.round = new UndertakersRound(UNDERTAKER, list, { goings, kept, crownOf, hear });
    const { id, sayings, sayingsMeasuring = sayings } = who;
    const speak = (over: () => void) => say(this.talk.next({ id, sayings: sayingsMeasuring }) ?? "", over);
    this.tag = new UndertakerTag(who, list, { nameOf, speak });
    hear("comes");
    // Nobody who is picked may wait for him to have his moves at hand.
    for (const pose of HIS_POSES) band.makeReady(figure, pose);
  }

  /** Has him wait there, at once, whatever he was at. */
  waitAt(home: Standing): void {
    this.home = home;
    this.round.waitAt(home);
  }

  /** How much of the light somebody shows who is him and stands there: he comes into it with his first steps. */
  litAt(at: GroundPoint): number {
    const { home } = this;
    return home ? LIT.waiting + (LIT.atWork - LIT.waiting) * shareOf(Math.hypot(at.x - home.x, at.z - home.z), 0, 1) : LIT.waiting;
  }

  /** Has him know all about those who go without a step, where nothing is to move. */
  knows(going: readonly Going[]): void {
    this.list.bringUpToDate(going.map(({ id }) => id));
  }

  /** Has him do no more than look after them, as they are on their way. */
  looksAfterThem(): void {
    this.round.leavesOff();
  }

  /** Lets so many seconds pass, while these go. */
  pass(seconds: number, going: readonly Going[]): void {
    this.round.pass(seconds, going);
  }
}
