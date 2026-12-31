import type { Room } from "../../../../battle/room/room";
import type { Standing } from "../../../road/ground";
import type { Clock } from "../../going/clock";
import type { Goings } from "../../goings";
import { Performer } from "../../performer";
import type { GaitOf, GateStop } from "./gateStop";

/** What is on at the gate: who still has to be told where to stand, who is there or on their way, and since when all of them are; and when it is over, once it has begun. */
interface Stopping {
  readonly stop: GateStop;
  readonly toPlace: readonly string[];
  readonly there: readonly string[];
  readonly since: number | null;
  readonly over: number | null;
}

/** Nobody waits longer than this for somebody who doesn't come, in seconds. */
const PATIENCE = 45;

interface Needs {
  readonly goings: Goings;
  readonly clock: Clock;
  readonly gaitOf: GaitOf;
  /** Whether somebody is still of those who come home, and isn't needed elsewhere. */
  readonly isWithThem: (id: string) => boolean;
}

/** The band stops at the gate of Hell for one thing after another, all of them standing round it, until nothing keeps them there any more. */
export class AtTheGate {
  private readonly needs: Needs;
  private stops: readonly GateStop[] = [];
  private who: readonly string[] = [];
  /** All whom they come to there, by their ids. */
  private hosts: readonly string[] = [];
  private stopping: Stopping | null = null;
  /** What is over, but for its hosts, who go once whoever stepped up to them does. */
  private over: readonly GateStop[] = [];
  /** Those who are held as they do their part. */
  private readonly performers = new Map<string, Performer>();

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** These are to stop there for all of this; those they come to are there at once. */
  begin(stops: readonly GateStop[], who: readonly string[]): void {
    this.stops = stops;
    this.who = who;
    this.hosts = stops.flatMap(({ hosts }) => hosts.map(({ id }) => id));
    for (const { hosts } of stops) for (const { id, at: { x, z, turn }, doing = "stand" } of hosts) this.needs.goings.waitAt(id, { x, z, turn, doing });
    this.next();
  }

  /** Whether anything keeps them there. */
  get isGoingOn(): boolean {
    return this.stopping !== null;
  }

  /** Whether all of them know where to stand; one more is told now if not. */
  areSent(): boolean {
    const { stopping } = this;
    const [next, ...others] = stopping?.toPlace ?? [];
    if (!stopping || next === undefined) return true;
    const place = this.placeFor(next, stopping.stop);
    if (place === "not yet") return false;
    const { goings, gaitOf } = this.needs;
    // Whoever has no room there looks on from where they are, or come to by themselves.
    if (place) goings.send(next, { ...place, doing: "stand", goes: gaitOf(next) });
    this.stopping = { ...stopping, toPlace: others, there: place ? [...stopping.there, next] : stopping.there };
    return false;
  }

  /** Goes on with it, once they have come in. */
  pass(): void {
    this.seeHostsOff();
    if (!this.stopping || !this.areSent()) return;
    const { clock: { now }, goings, isWithThem } = this.needs;
    const { stop, there, over } = this.stopping;
    if (over !== null) {
      if (now >= over) this.leave(stop);
      return;
    }
    const since = this.stopping.since ?? now;
    if (now - since <= PATIENCE && !there.every((id) => !isWithThem(id) || goings.isInPlace(id))) {
      this.stopping = { ...this.stopping, since };
      return;
    }
    const isThere = (id: string) => goings.isInPlace(id);
    const { caller, hosts } = stop;
    const canBegin = hosts.every(({ id }) => isThere(id)) && (!caller || isThere(caller.id));
    this.stopping = { ...this.stopping, over: canBegin ? stop.play({ now, performerOf: (id) => (this.performers.has(id) || isThere(id) ? this.performerOf(id) : null) }) : now };
  }

  /** All of it is over at once. */
  end(): void {
    for (const id of new Set([...this.performers.keys(), ...this.hosts])) this.needs.goings.putInPlace(id);
    this.performers.clear();
    this.stopping = null;
    this.stops = this.over = this.hosts = [];
  }

  private leave(stop: GateStop): void {
    for (const id of this.performers.keys()) this.needs.goings.giveBack(id, true);
    this.performers.clear();
    this.over = [...this.over, stop];
    this.next();
  }

  /** Those who stand right before each other can't both turn round: whoever stepped up goes first. */
  private seeHostsOff(): void {
    const isStillBefore = ({ caller }: GateStop) => caller !== null && this.needs.goings.isInPlace(caller.id);
    const free = this.over.filter((stop) => !isStillBefore(stop));
    if (free.length === 0) return;
    this.over = this.over.filter((stop) => !free.includes(stop));
    for (const stop of free) stop.leave();
  }

  private next(): void {
    const [stop, ...others] = this.stops;
    this.stops = others;
    const caller = stop?.caller?.id;
    // Whoever steps up has the first pick of places.
    const who = this.who.toSorted((one, other) => Number(other === caller) - Number(one === caller));
    this.stopping = stop ? { stop, toPlace: who, there: [], since: null, over: null } : null;
  }

  private placeFor(id: string, { hosts, caller, round }: GateStop): Standing | "not yet" | null {
    const { goings, gaitOf } = this.needs;
    const rooms = hosts.map((host) => goings.roomDoing(host.id, host.shows, host.at));
    if (!rooms.every((room): room is Room => room !== "not yet")) return "not yet";
    const isCaller = caller?.id === id;
    return goings.firstClearFor(id, isCaller ? caller.places : round(goings.passageFor(this.who)), [gaitOf(id).stands, ...(isCaller ? caller.shows : [])], rooms);
  }

  private performerOf(id: string): Performer {
    const { goings, clock } = this.needs;
    const known = this.performers.get(id);
    if (known) return known;
    const stance = goings.stanceOf(id) ?? { x: 0, z: 0, turn: 0, pose: this.needs.gaitOf(id).stands };
    const performer = new Performer(stance, clock.now);
    this.performers.set(id, performer);
    goings.lend(id, () => performer.at(clock.now));
    return performer;
  }
}
