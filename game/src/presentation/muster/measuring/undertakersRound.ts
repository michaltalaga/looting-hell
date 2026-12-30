import type { Room } from "../../battle/room/room";
import { Deeds } from "../../camp/onFoot/deeds";
import type { Goings } from "../../camp/onFoot/goings";
import type { GroundPoint, Standing } from "../../camp/road/ground";
import { besideOf } from "../../camp/road/ground";
import type { DeathList } from "./deathList";
import type { MeasuringMoment } from "./measuringMoment";
import { crossingOut, measuring, WITH_HIS_STICK, writingDown } from "./measuringMoves";

/** Where he stands to measure somebody, in metres: to the right of them and behind, turned as they are, so that he hides nobody, and clear of what they have on their backs. His ledger is over their head there, and still is so far off that spot. */
const STANDS = { aside: 0.3, behind: 0.9, give: 0.12, step: 0.02 } as const;
/** He sets off once nobody has been on their way for so long, in seconds: whoever is picked never has to wait for him. */
const CALM = 0.5;
/** Once he has them all he stays where he is for so long, in seconds, then goes back to where he waited: behind those who go there is hardly anything of him to point at. */
const LINGERS = 2;

/** Somebody who goes, and where they stand who do. */
export interface Going {
  readonly id: string;
  readonly place: Standing;
}

/** What he needs of the place where a team is picked. */
export interface MusterGround {
  readonly goings: Pick<Goings, "firstClear" | "giveBack" | "isInPlace" | "isOnTheMove" | "isToBeSent" | "lend" | "send" | "stanceOf" | "waitAt">;
  /** The room of all who are there or may yet step forward, where they stand then: he stands in the place of none of them. */
  readonly kept: () => readonly Room[];
  /** How high somebody's crown is now over the ground where he stands, in metres; null while they can't be seen. */
  readonly crownOf: (id: string, from: GroundPoint) => number | null;
  readonly hear: (moment: MeasuringMoment) => void;
}

/**
 * The Undertaker goes along the line of those who go, stands behind one after another, measures them and writes them down. Whoever
 * stays after all he crosses out, wherever he is. Nobody waits for him: he takes his time once everybody stands, and goes back to
 * where he waited once he has them all.
 */
export class UndertakersRound {
  private readonly id: string;
  private readonly list: DeathList;
  private readonly ground: MusterGround;
  private readonly deeds: Deeds;
  /** Whom he is on his way to, or measures now. */
  private toMeasure: string | null = null;
  private calmFor = 0;
  /** For how long he has stood with nothing to do, in seconds. */
  private idleFor = 0;
  private home: Standing | null = null;
  private isAtHome = false;

  constructor(id: string, list: DeathList, ground: MusterGround) {
    this.id = id;
    this.list = list;
    this.ground = ground;
    this.deeds = new Deeds(ground.goings);
  }

  /** Has him wait there from now on, whatever he was at. */
  waitAt(home: Standing): void {
    this.deeds.drop();
    this.toMeasure = null;
    this.home = home;
    this.isAtHome = true;
    this.ground.goings.waitAt(this.id, { ...home, doing: "stand", goes: WITH_HIS_STICK });
  }

  /** Lets so many seconds pass, while these go. */
  pass(seconds: number, going: readonly Going[]): void {
    const { goings } = this.ground;
    this.calmFor = going.some(({ id }) => goings.isToBeSent(id) || goings.isOnTheMove(id)) ? 0 : this.calmFor + seconds;
    if (this.toMeasure !== null && !going.some(({ id }) => id === this.toMeasure)) this.leavesOff();
    this.deeds.pass(seconds);
    const isIdle = !this.deeds.isGoingOn && goings.isInPlace(this.id);
    this.idleFor = isIdle ? this.idleFor + seconds : 0;
    if (isIdle) this.next(going);
  }

  /** What he does next, who stands somewhere with nothing in hand but his stick and his ledger. */
  private next(going: readonly Going[]): void {
    const { deeds, id, list, toMeasure } = this;
    const ids = going.map((each) => each.id);
    const wrong = list.toCorrect(ids);
    if (wrong) deeds.begin(id, wrong.by === "writing" ? this.writing(wrong.id) : crossingOut(this.quill, () => list.crossOut(wrong.id)));
    else if (toMeasure !== null) this.measures(toMeasure);
    else if (this.calmFor >= CALM) this.goesToNext(going);
  }

  /** Whoever is nearest of those he has yet to measure; one he can't stand behind he measures by eye. */
  private goesToNext(going: readonly Going[]): void {
    const { goings, kept } = this.ground;
    const from = goings.stanceOf(this.id);
    if (!from) return;
    const left = this.list.toMeasure(going.map(({ id }) => id));
    const [next] = going.filter(({ id }) => left.includes(id)).toSorted((one, other) => Math.abs(one.place.x - from.x) - Math.abs(other.place.x - from.x));
    if (!next) {
      this.goesHome();
      return;
    }
    const place = goings.firstClear(this.id, PLACES.map((beside) => besideOf(next.place, beside)), WITH_HIS_STICK.stands, undefined, kept());
    if (place === "not yet") return;
    if (!place) {
      this.list.measures(next.id);
      return;
    }
    this.toMeasure = next.id;
    this.isAtHome = false;
    goings.send(this.id, { ...place, doing: "stand", goes: WITH_HIS_STICK });
  }

  private goesHome(): void {
    if (!this.home || this.isAtHome || this.idleFor < LINGERS) return;
    this.isAtHome = true;
    this.ground.goings.send(this.id, { ...this.home, doing: "stand", goes: WITH_HIS_STICK });
  }

  private measures(who: string): void {
    const { deeds, ground: { crownOf, goings, hear }, id, list } = this;
    const stands = goings.stanceOf(id);
    const crown = stands && crownOf(who, stands);
    if (!stands || crown === null) return;
    deeds.begin(
      id,
      measuring(() => crownOf(who, stands) ?? crown, () => hear("stick"), () => {
        list.measures(who);
        this.toMeasure = null;
      }),
    );
  }

  private writing(who: string) {
    return writingDown(this.quill, () => this.list.write(who));
  }

  /** Has him leave off, as whoever he was about to measure stays after all or all are on their way: his ledger is off their head at once, and he goes no further than where he is bound. */
  leavesOff(): void {
    this.toMeasure = null;
    this.deeds.drop();
  }

  private readonly quill = (): void => this.ground.hear("quill");
}

/** Where he may stand to measure somebody, as seen from them, the best first. */
const PLACES = offsets().flatMap((aside) => offsets().map((behind) => ({ aside, behind })))
  .toSorted((one, other) => Math.hypot(one.aside, one.behind) - Math.hypot(other.aside, other.behind))
  .filter(({ aside, behind }) => Math.hypot(aside, behind) <= STANDS.give)
  .map(({ aside, behind }) => ({ x: -STANDS.aside - aside, out: -STANDS.behind - behind, turn: 0 }));

function offsets(): readonly number[] {
  const steps = Math.round(STANDS.give / STANDS.step);
  return Array.from({ length: 2 * steps + 1 }, (_, index) => (index - steps) * STANDS.step);
}
