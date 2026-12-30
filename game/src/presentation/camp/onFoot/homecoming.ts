import type { Room } from "../../battle/room/room";
import { Carrying } from "./carrying";
import type { Goings } from "./goings";
import type { Comers, Homecomer } from "./home/comers";
import { isAtWork, isHome, isWithBearers } from "./home/comers";
import type { PlaceKind, RestingPlace } from "./home/restingPlace";
import { RightOfWay, roomsBy } from "./home/rightOfWay";
import type { StretcherWays } from "./home/stretcherWays";
import { carriedOf } from "./home/stretcherWays";
import type { Brought, Hands } from "./home/trips";
import { BEARERS, tripsOf } from "./home/trips";
import { bedRoom } from "./inTheWay";
import type { Stance } from "./performer";
import type { Bearer, Bearers, Litter, Steps } from "./stretcher";
import { liesIn } from "./stretcher";

/** What carrying somebody home needs of the camp and of the other pieces of it. */
interface Needs {
  readonly goings: Goings;
  readonly comers: Comers;
  readonly ways: StretcherWays;
  /** Every kind of place somebody may be brought to. */
  readonly places: readonly PlaceKind[];
  /** How somebody walks with the moves of a bearer; null while they haven't all of them at hand, and for one who has no such moves. */
  stepsOf(id: string, bearer: Bearer): Steps | null;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  hasReady(id: string, moves: readonly string[]): boolean;
  /** Whether anybody has still to come home on their own feet, whom nobody sees yet: the stretchers let them all by first. */
  isAnybodyToCome(): boolean;
}

/**
 * Those who fell, brought home from the gate of Hell on stretchers, each to where they belong. All of that goes on by itself:
 * nobody waits for it. It knows no place by name: what there is to a bed or a grave, and who helps there, each kind of
 * place says (`home/restingPlace.ts`). Who is brought by whom (`tripsOf`), which way (`StretcherWays`) and who goes
 * before whom (`RightOfWay`) are pieces of their own too.
 */
export class Homecoming {
  private readonly needs: Needs;
  private readonly rightOfWay: RightOfWay;

  constructor(needs: Needs) {
    this.needs = needs;
    this.rightOfWay = new RightOfWay(needs.comers, needs.ways, needs.goings, () => needs.isAnybodyToCome());
  }

  /**
   * Has these brought home, those bound for a bed first, each by two of these `hands`, and says who is, in the order
   * they set off. Whoever is to be fetched lies at the gate of Hell from now on, and those whose bearers stand ready there
   * go before those who have yet to come out of it. Nobody goes back for another one, as that would take too long: where
   * there are more than can be carried at once, the first of them are where they belong already.
   */
  bring(brought: readonly Brought[], hands: Hands): readonly string[] {
    const { comers, ways, places } = this.needs;
    const free = ways.nextToLie;
    const placeOf = new Map(brought.map((each) => [each, this.placeFor(each)]));
    const trips = tripsOf(brought, hands, (one, other) => placeOf.get(one)?.kind === placeOf.get(other)?.kind);
    const fetched = trips.filter(({ isFetched }) => isFetched);
    const coming = trips.map((trip): Homecomer => ({ brought: trip.brought, place: placeOf.get(trip.brought) as RestingPlace, bearers: trip.bearers, lies: trip.isFetched ? free + fetched.indexOf(trip) : null, isSentFor: trip.isExpected, carrying: null, doing: "waits" }));
    comers.add(...coming);
    for (const comer of coming) this.expect(comer);
    for (const place of places) place.moreAreBrought();
    this.tellPlaces();
    return coming.map(({ brought: { id } }) => id);
  }

  private placeFor(brought: Brought): RestingPlace {
    const place = this.needs.places.map((kind) => kind.placeOf(brought)).find((one) => one !== null);
    if (!place) throw new Error(`There is no place to bring ${brought.id} to`);
    return place;
  }

  /** Has whoever is to be fetched lie at the gate of Hell, and their bearers stand there if they are ready; those who come out of it aren't seen before they do. */
  private expect(comer: Homecomer): void {
    const { brought, bearers, lies, isSentFor } = comer;
    const { goings, ways } = this.needs;
    const start = ways.startFor(comer);
    this.lend(brought.id);
    for (const bearer of BEARERS) {
      if (lies === null) this.lend(bearers[bearer]);
      else if (isSentFor) goings.waitAt(bearers[bearer], { ...start[bearer], doing: "stand" });
    }
    for (const room of this.roomsOf(comer)) goings.standsInTheWay(room);
  }

  /** Goes on only with those who are still to be brought to the same place, by two who still can. The rest are where they belong from now on, with nothing more to be seen of how they get there. */
  keepOnly(isStillBrought: (brought: Brought) => boolean, canCarry: (id: string) => boolean): void {
    const { comers, places } = this.needs;
    const goesOn = ({ brought, bearers, doing }: Homecomer) => doing === "over" || (isStillBrought(brought) && (doing === "left" || BEARERS.every((bearer) => canCarry(bearers[bearer]))));
    const { all } = comers;
    if (all.every(goesOn)) return;
    // Called off first: they go on from where they carried somebody, which nobody knows any more once these are off the list.
    for (const comer of all) if (!goesOn(comer)) this.callOff(comer);
    comers.keepOnly(goesOn);
    for (const place of places) place.fewerAreBrought();
    this.tellPlaces();
  }

  /** Has it all be over at once: everybody is where they belong. */
  end(): void {
    const { goings, comers, places } = this.needs;
    if (comers.all.length === 0 && !this.isGoingOn) return;
    for (const { brought, bearers } of comers.all) for (const id of [brought.id, bearers.front, bearers.rear]) goings.putInPlace(id);
    comers.keepOnly(() => false);
    for (const place of places) place.end();
  }

  /** Lets so many seconds pass. */
  pass(seconds: number): void {
    const { comers, places } = this.needs;
    this.rightOfWay.pass(seconds);
    for (const [index, comer] of comers.all.entries()) comers.replace(index, this.goneOn(comer, index, seconds));
    comers.keepOnly(({ doing, place }) => doing !== "over" || place.keepsStretcher);
    this.tellPlaces();
    for (const place of places) place.pass(seconds);
  }

  /** How somebody is who is carried or carries, or lies at the gate of Hell until they are fetched; null for anybody else, for whoever hasn't come out of the gate yet, and for whoever is where they belong, once they are no longer seen on the stretcher there. */
  stanceOf(id: string): Stance | null {
    const { comers: { all }, ways } = this.needs;
    const waits = all.find(({ brought }) => brought.id === id);
    const lies = waits && ways.waitingOf(waits)?.lies;
    if (lies) return lies;
    const isAtIt = (comer: Homecomer) => isWithBearers(comer) || (comer.brought.id === id && comer.doing === "left" && comer.place.showsStretcher);
    return all.filter(isAtIt).map(({ carrying }) => carrying?.stanceOf(id) ?? null).find((stance) => stance !== null) ?? null;
  }

  /** The stretchers seen in the camp, those among them that somebody was laid down on for good. */
  get litters(): readonly Litter[] {
    return this.needs.comers.all.flatMap((comer) => this.needs.ways.waitingOf(comer)?.litter ?? (comer.carrying && (comer.doing === "carried" || comer.place.showsStretcher) ? [comer.carrying.litter] : []));
  }

  /** The room of the stretchers that stand somewhere for a while, or are going to, with their bearers, and of what is left standing where they are brought. */
  get rooms(): readonly Room[] {
    const { comers, places } = this.needs;
    return [...comers.all.flatMap((comer) => this.roomsOf(comer)), ...places.flatMap(({ rooms }) => rooms)];
  }

  private roomsOf(comer: Homecomer): readonly Room[] {
    const waits = this.needs.ways.waitingOf(comer);
    if (waits) return [bedRoom(waits.litter.at)];
    return comer.carrying && isWithBearers(comer) ? roomsBy(comer.carrying) : [];
  }

  /** Whether anything is still going on. */
  get isGoingOn(): boolean {
    const { comers, places } = this.needs;
    return places.some(({ isGoingOn }) => isGoingOn) || comers.all.some(({ doing }) => doing !== "over");
  }

  /** Whether somebody is on their way home, or about to be, or isn't in their place yet. */
  isCarried(id: string): boolean {
    return this.needs.comers.all.some((comer) => comer.brought.id === id && !isHome(comer));
  }

  /** Whether somebody carries now, or is about to. */
  isBusy(id: string): boolean {
    return this.needs.comers.isBusy(id);
  }

  private tellPlaces(): void {
    for (const place of this.needs.places) place.see(this.needs.comers.all);
  }

  private goneOn(comer: Homecomer, index: number, seconds: number): Homecomer {
    switch (comer.doing) {
      case "waits":
        return this.setOff(comer, index);
      case "carried":
        return this.carried(comer, index, seconds);
      case "attended":
        return this.attended(comer, seconds);
      case "left":
        return comer.place.isDone ? { ...comer, doing: "over" } : comer;
      case "over":
        return comer;
    }
  }

  /**
   * Whoever is fetched is taken up as soon as their bearers stand there, and the others come out of the gate of Hell once it
   * is their turn; both need their moves at hand. Nobody is seen to be brought by bearers whose moves can't be had.
   */
  private setOff(comer: Homecomer, index: number): Homecomer {
    const { brought, place, bearers, lies, isSentFor } = comer;
    const { goings, ways } = this.needs;
    const start = ways.startFor(comer);
    // All are asked for at once, so that nobody waits for one after another.
    const isReady = [this.needs.hasReady(brought.id, liesIn(place.isForTheDead)), ...BEARERS.map((bearer) => this.needs.hasReady(bearers[bearer], ways.movesFor(comer, bearer)))].every(Boolean);
    if (lies !== null && !isSentFor) {
      for (const bearer of BEARERS) goings.send(bearers[bearer], { ...start[bearer], doing: "stand" });
      return { ...comer, isSentFor: true };
    }
    const areThere = lies === null ? this.rightOfWay.mayComeOut(comer, index) : BEARERS.every((bearer) => goings.isInPlace(bearers[bearer]));
    if (!isReady || !areThere) return comer;
    const steps = { front: this.needs.stepsOf(bearers.front, "front"), rear: this.needs.stepsOf(bearers.rear, "rear") };
    if (!steps.front || !steps.rear) {
      this.callOff(comer);
      return { ...comer, doing: "over" };
    }
    for (const bearer of BEARERS) this.lend(bearers[bearer]);
    const carrying = new Carrying(carriedOf(comer), bearers, ways.routeOf(comer, index), { front: steps.front, rear: steps.rear });
    this.rightOfWay.clearTheWay(carrying);
    return { ...comer, carrying, doing: "carried" };
  }

  private carried(comer: Homecomer, index: number, seconds: number): Homecomer {
    const { place, carrying } = comer;
    if (!carrying) return comer;
    this.rightOfWay.lookOut(comer, carrying, index);
    const [stayed, wasAtIt, wasDown] = [carrying.isWhereItStays, carrying.isAtIt, carrying.isDown];
    if (carrying.isHolding && place.attend(seconds)) carrying.letSetDown();
    carrying.pass(seconds);
    // They stand there for a while now: whoever was to come by later, as if they were gone by then, goes round them.
    if (carrying.isAtIt && !wasAtIt) this.rightOfWay.clearTheWay(carrying);
    if (carrying.isWhereItStays && !stayed) place.hasCome();
    if (carrying.isDown && !wasDown) place.isSetDown();
    return carrying.isOver ? this.attended({ ...comer, doing: "attended" }, 0) : comer;
  }

  /** The bearers stand by for as long as they are to, and go back to where they belong. */
  private attended(comer: Homecomer, seconds: number): Homecomer {
    if (!comer.place.attend(seconds)) return comer;
    comer.place.isLeft();
    this.letGo(comer.bearers);
    return { ...comer, doing: comer.place.isDone ? "over" : "left" };
  }

  private lend(id: string): void {
    this.needs.goings.lend(id, () => this.stanceOf(id));
  }

  /** Has somebody be where they were to be brought. */
  private callOff(comer: Homecomer): void {
    if (isAtWork(comer)) this.letGo(comer.bearers);
    this.needs.goings.putInPlace(comer.brought.id);
  }

  private letGo(bearers: Bearers<string>): void {
    for (const bearer of BEARERS) {
      this.needs.goings.giveBack(bearers[bearer]);
      this.needs.goings.send(bearers[bearer], null);
    }
  }
}
