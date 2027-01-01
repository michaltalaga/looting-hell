import type { GroundPoint, Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import { roundsOf, steppedAside } from "./carrying/aside";
import { bentBy, heldWhile } from "./carrying/bending";
import { CountedSteps } from "./carrying/countedSteps";
import type { Held, Progress } from "./carrying/course";
import { Course, isTakenUp } from "./carrying/course";
import type { DeedSoFar } from "./carrying/deed";
import { movesOf } from "./carrying/moves";
import type { Mishap, MishapSoFar } from "./mishaps/mishap";
import type { Stance } from "./performer";
import type { RoundedWay } from "./roundedWay";
import type { SettingDown } from "./settingDown/settingDown";
import type { Bearer, Bearers, Carried, Litter, Steps } from "./stretcher";
import { APART, aside, byBearer, fallenOff, lyingOn, middleOf } from "./stretcher";
import type { Track } from "./takingTurns";
import { LOOKS } from "./takingTurns";
import { standing } from "./walking";

/** Where a stretcher goes. */
export interface Route {
  /** The way of the bearer in front. */
  readonly way: RoundedWay;
  /** How far along it they set off. */
  readonly from: number;
  /** How far along it they wait until they are let through; null where nobody has to. */
  readonly waitsAt: number | null;
  /** How far up the road the level ground of the camp ends, in metres: nobody is laid down on the slope above it. */
  readonly levelFrom: number;
  /** How far they step aside from the way's end, in metres: more than 0 to their own left, less to their right. */
  readonly aside: number;
  /** How the stretcher is set down there. */
  readonly setDown: SettingDown;
  /** What goes wrong on the way; nothing when left out. */
  readonly mishap?: Mishap | undefined;
  /** Whether it stands on the ground at first, and they take it up from there, or else have it in their hands already. */
  readonly takesUp: boolean;
}

/** How far along which way a stretcher has come already. */
export type Gone = Pick<Route, "way"> & { readonly along: number };

/** Where a stretcher stands for a while: from the bearer behind to the one in front. */
export interface Stands {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
}

/** Whoever keeps clear of a stretcher does so of its bearers and of these places, as shares of the way from the one in front to the one behind. */
const BETWEEN_THEM = [0.2, 0.4, 0.6, 0.8] as const;

/**
 * One stretcher, from where its bearers take it up or set off with it until it stands on the ground, or has gone down into
 * a grave, and they are on their feet again. The two are held apart by it, so they go one way at one pace, whoever they
 * are; it draws nothing. What they do when is their `Course`, what they do with it where they stand for a while a `Deed`, how it is set down a
 * `SettingDown`, and what goes wrong on the way a `Mishap`.
 */
export class Carrying {
  readonly carried: Carried;
  readonly bearers: Bearers<string>;
  private readonly walks: Bearers<Steps>;
  private course: Course;
  private steps: Bearers<CountedSteps>;
  private progress: Progress;
  private held: Held;
  /** Whether something went wrong on a way they have turned off since. */
  private wentWrong = false;

  constructor(carried: Carried, bearers: Bearers<string>, route: Route, steps: Bearers<Steps>) {
    this.carried = carried;
    this.bearers = bearers;
    this.walks = steps;
    this.course = new Course(route, steps);
    this.progress = this.course.begins;
    this.held = { yields: route.takesUp, pace: 1, waitsAt: route.waitsAt, waitsThere: true };
    this.steps = byBearer((bearer) => CountedSteps.from(this.goneBy(bearer, route.from), steps[bearer], this.stopsOf(bearer)));
  }

  /** Whether there is a place on the way where they are to wait until they are let through. */
  get isHeldUp(): boolean {
    return this.held.waitsAt !== null;
  }

  /** Lets them go on past where they were to wait. */
  letThrough(): void {
    this.held = { ...this.held, waitsAt: null };
  }

  /** How far along their way they have come; null once they are there. */
  get soFar(): Gone | null {
    return this.isThere ? null : { way: this.route.way, along: this.progress.along };
  }

  /** Whether they stand still on their way. */
  get isStopped(): boolean {
    return this.progress.doing === "walk" && this.progress.speed === 0;
  }

  /** Has them go on by another way, which is the same up to where they are, but not while something has gone wrong on this one. How they set it down stays as it was, and nothing goes wrong on the new way unless something was to on this. Says whether they do. */
  turnTo(route: Route): boolean {
    const { course, progress, isHeldUp } = this;
    const { mishap, setDown, aside: steps, from, takesUp } = course.route;
    const trouble = this.isToGoWrong ? mishap : undefined;
    if (route.way === course.route.way || progress.along >= (trouble?.begins ?? Infinity)) return false;
    const waitsAt = isHeldUp && route.waitsAt !== null ? Math.max(progress.along, route.waitsAt) : null;
    const turned = { ...route, from, takesUp, setDown, aside: steps, waitsAt, mishap: trouble && route.mishap };
    this.wentWrong ||= mishap !== undefined && !trouble;
    this.course = new Course(turned, this.walks);
    this.steps = byBearer((bearer) => this.steps[bearer].turnedAt(this.goneBy(bearer, progress.along), this.stopsOf(bearer)));
    if (isHeldUp) this.held = { ...this.held, waitsAt };
    return true;
  }

  /** Whether something has yet to go wrong on their way, or to be put right. */
  get isToGoWrong(): boolean {
    return this.course.isToGoWrong(this.progress);
  }

  /** Whether something goes wrong with them, be it still to come or put right by now. */
  get goesWrong(): boolean {
    return this.wentWrong || this.route.mishap !== undefined;
  }

  /** Whether they can't stop now for anybody. */
  get isInTheAir(): boolean {
    const { inTheAir } = this.route.mishap ?? {};
    const { along, seenTo } = this.progress;
    return inTheAir !== undefined && seenTo === 0 && along >= inTheAir.from && along <= inTheAir.to;
  }

  /** Whether they stop where they are, or have stopped, for whoever crosses their way. Those who take the stretcher up stand there with it until they are told to go on. */
  get isYielding(): boolean {
    return this.held.yields;
  }

  /** Has them stop where they are. */
  giveWay(): void {
    this.held = { ...this.held, yields: true };
  }

  /** The share of their usual pace that they go at, or are to go on at. */
  get pace(): number {
    return this.held.pace;
  }

  /** Has them go on, or go on again, at such a share of their usual pace. */
  goAt(pace: number): void {
    this.held = { ...this.held, yields: false, pace };
  }

  /** Where they stand, or are going to, for a while. Those who stop for somebody stand where they stop, and then where they are to wait. None while they go by, but for where they are to see to somebody they lose. */
  get stands(): readonly Stands[] {
    if (this.isThere) return this.standsAtTheEnd;
    const stops = this.course.standsAt(this.progress, this.held).map((at) => ({ from: this.onTheWay("rear", at), to: this.onTheWay("front", at) }));
    return [...stops, ...(this.isToGoWrong && this.route.mishap ? [this.route.mishap.beside] : [])];
  }

  /** Where whoever they carry comes to lie on the ground on their way, or lies there now; null where nobody does, or no longer. */
  get loses(): Standing | null {
    return (this.isToGoWrong && this.route.mishap?.lies) || null;
  }

  /** How far they have come, in metres. */
  get gone(): number {
    return this.progress.along - this.route.from;
  }

  /** Whether they have come to the end of the way. */
  get isThere(): boolean {
    return this.course.isThere(this.progress);
  }

  /** Whether they stand somewhere for a while now, where others have to go round them: at the end of the way, or to see to what has gone wrong on it. */
  get isAtIt(): boolean {
    return this.isThere || this.progress.doing === "see to it";
  }

  /** Whether the stretcher is where it is to stay, so that others may come up to it. */
  get isWhereItStays(): boolean {
    return this.course.isWhereItStays(this.progress);
  }

  /** Whether whoever they carried lies where they were to be brought, in the grave or on the ground. */
  get isDown(): boolean {
    return this.course.isDown(this.progress);
  }

  /** Whether they stand there until they are told to go on with what they do with it. */
  get isHolding(): boolean {
    return this.course.isWaitingThere(this.progress, this.held);
  }

  /** Has them go on with it. */
  letSetDown(): void {
    this.held = { ...this.held, waitsThere: false };
  }

  /** Whether the bearers have nothing more to do. */
  get isOver(): boolean {
    return this.course.isOver(this.progress);
  }

  /** Where the bearers and what is between them will be, for so many looks: at most from now until they are done, or have to wait. Those who stop for somebody stay where they stop, unless it is asked how it would be if they were held `otherwise`. */
  ahead(looks = Infinity, otherwise: Partial<Held> = {}): readonly Track[] {
    const { course } = this;
    const held: Held = { ...this.held, ...otherwise };
    const foreseen: Progress[] = [];
    for (let next: Progress | null = this.progress; next && foreseen.length < looks; next = course.foreseen(next, 1 / LOOKS, held)) foreseen.push(next);
    const taken = foreseen.map((then) => this.takenAt(then));
    return Array.from({ length: BETWEEN_THEM.length + 2 }, (_, index) => taken.map((places) => places[index] as GroundPoint));
  }

  pass(seconds: number): void {
    this.progress = this.course.later(this.progress, seconds, this.held);
  }

  /** How one of the two is held, or whoever they carry; null for anybody else. */
  stanceOf(id: string): Stance | null {
    if (id === this.carried.id) return (this.deed ?? this.trouble).isLost && this.loses ? fallenOff(this.loses, this.carried) : lyingOn(this.middle, this.carried, this.hold, this.isDown);
    const bearer = (["front", "rear"] as const).find((each) => this.bearers[each] === id);
    return bearer ? this.stanceAt(bearer) : null;
  }

  get litter(): Litter {
    const { sunk = 0, roped = 0, tips } = this.deed ?? { tips: this.trouble.tips };
    return { ...this.bearers, carries: this.isDown && !this.route.setDown.isForGood ? null : this.carried.id, held: this.hold, at: this.middle, sunk, roped, ...(tips && { tips }) };
  }

  private get route(): Route {
    return this.course.route;
  }

  /** What there is to be seen of what goes wrong as they walk. */
  private get trouble(): MishapSoFar {
    const { doing, along, seenTo } = this.progress;
    return (doing === "walk" && this.route.mishap?.asTheyWalk(seenTo, along)) || {};
  }

  /** What they do with the stretcher where they stand; null while they carry it, or take it up. */
  private get deed(): DeedSoFar | null {
    return this.deedAt(this.progress);
  }

  private deedAt(progress: Progress): DeedSoFar | null {
    const deed = this.course.deedAt(progress);
    return deed?.at(progress.doing === "stand" ? deed.lasts : progress.since) ?? null;
  }

  /** How firmly they have hold of it. */
  private get hold(): number {
    const { doing } = this.progress;
    if (isTakenUp(doing)) return doing === "bend" ? 0 : heldWhile(this.bent);
    return this.deed?.held ?? 1;
  }

  /** How far down the two are bent to a stretcher that they take up, from 0, upright, to 1. */
  private get bent(): number {
    const share = this.progress.since / this.course.lastsOf(this.progress);
    return this.progress.doing === "bend" ? share : 1 - share;
  }

  private get middle(): Standing {
    const middle = middleOf(byBearer((bearer) => this.placeOf(bearer)));
    return { ...middle, ...aside(middle, this.deed?.over ?? 0) };
  }

  /** Where they stand with it at the end of the way, and where they then carry it over to, if anywhere. */
  private get standsAtTheEnd(): readonly Stands[] {
    const { aside: steps, setDown: { over }, way } = this.route;
    const lefts = over === 0 || this.isWhereItStays ? [steps + over] : [steps, steps + over];
    return lefts.map((left) => ({ from: aside(this.onTheWay("rear", way.long), left), to: aside(this.onTheWay("front", way.long), left) }));
  }

  /** Where the two and what is between them are then. */
  private takenAt(then: Progress): readonly GroundPoint[] {
    const deed = this.deedAt(then);
    const left = this.course.stepped(then) + (deed?.over ?? 0);
    const [front, ...between] = [0, ...BETWEEN_THEM].map((share) => aside(this.route.way.trailing(then.along, share * APART), left));
    return [deed?.stances.front ?? (front as GroundPoint), ...between, deed?.stances.rear ?? aside(this.onTheWay("rear", then.along), left)];
  }

  private placeOf(bearer: Bearer): Standing {
    const at = this.onTheWay(bearer, this.progress.along);
    return { ...at, ...aside(at, this.course.stepped(this.progress)) };
  }

  private onTheWay(bearer: Bearer, along: number): Standing {
    return bearer === "front" ? this.route.way.at(along) : this.course.trail.at(along);
  }

  /** How far one of the two has come once the one in front is so far along the way. */
  private goneBy(bearer: Bearer, along: number): number {
    return bearer === "front" ? along : this.course.trail.goneAt(along);
  }

  /** How far one of the two has come wherever they stop, whatever else may stop them. */
  private stopsOf(bearer: Bearer): readonly number[] {
    const { mishap, waitsAt, way } = this.route;
    return [...(mishap?.stops.map(({ along }) => along) ?? []), ...(waitsAt === null ? [] : [waitsAt]), way.long].map((stop) => this.goneBy(bearer, stop));
  }

  private stanceAt(bearer: Bearer): Stance {
    const does = this.deed?.stances[bearer];
    if (does) return this.progress.doing === "stand" ? standing(does, { ...POSES.stand, holds: false }) : does;
    return standing(this.placeOf(bearer), this.poseOf(bearer));
  }

  /** How one of them is held who takes it up or carries it. */
  private poseOf(bearer: Bearer): Pose {
    const { standing: stands, walking, aside: stepping } = movesOf(bearer);
    const { doing, speed, along } = this.progress;
    if (isTakenUp(doing)) return bentBy(this.bent)[bearer];
    if (doing === "aside") return steppedAside(stepping, this.course.stepped(this.progress));
    if (doing !== "walk" || speed === 0) return { clip: stands, holds: false, raised: 0 };
    const steps = roundsOf(walking, this.steps[bearer].at(this.goneBy(bearer, along)));
    const { laidOver } = this.trouble;
    return { ...steps, ...(laidOver && { over: laidOver[bearer].map((other) => ({ ...other, at: steps.at ?? 0 })) }) };
  }
}
