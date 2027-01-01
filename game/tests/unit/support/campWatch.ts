import type { AbstractMesh } from "@babylonjs/core";
import { expect } from "vitest";
import type { HeldPart } from "../../../src/presentation/battle/fighterFigure";
import type { Borne } from "../../../src/presentation/camp/onFoot/bearing";
import { borneAs } from "../../../src/presentation/camp/onFoot/bearing";
import { SETS_DOWN } from "../../../src/presentation/camp/onFoot/home/settingDownThere";
import { isRearedUp } from "../../../src/presentation/camp/onFoot/postures/onItsHindLegs";
import type { Litter } from "../../../src/presentation/camp/onFoot/stretcher";
import { BED_MOVES, isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";
import type { CastMember } from "../../../src/presentation/camp/people/cast";
import type { CampFigure, CampLook } from "../../../src/presentation/camp/road/campLook";
import { isScenery } from "../../../src/presentation/camp/road/gathering";
import { inHands } from "../../../src/presentation/camp/road/campLook";
import { CEMETERY_GATE, MARKERS } from "../../../src/presentation/camp/road/cemetery";
import type { Pose } from "../../../src/presentation/camp/road/poses";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { groundUnderfoot } from "../../../src/presentation/camp/road/roadLand";
import type { RoadPlan } from "../../../src/presentation/camp/road/roadPlan";
import { turnOf } from "../../../src/presentation/camp/road/thing";
import type { CampStage } from "../../../src/presentation/camp/stage/campStage";
import { Matrix } from "../../../src/presentation/space/matrix";
import { FIND_MODELS } from "../../../src/themes/lootingHell/camp";
import { butForHandsAndFeet, onLadder } from "./aloft";
import { handsIn, TOOL_AT_WORK, Workplaces } from "./atWork";
import type { Present } from "./overlaps";
import { Overlaps, present } from "./overlaps";
import { Slides } from "./slides";
import type { DrawnBand, Solid } from "./solids";
import { solidOf, surfaceOf } from "./solids";
import { StretcherBearers } from "./stretcherBearers";
import type { ThingsThere } from "./thingsThere";
import { Treads } from "./treads";

/** Nobody further off than this touches somebody who moves, in metres. */
const NEAR = 2;
/** What is seen of somebody who gets out of a bed or into it. */
const RISING: ReadonlySet<string> = new Set(BED_MOVES);
/** The bridge's deck is trodden on, and the edge of a grave's mound: only what stands higher over the ground there than this is in anybody's way, in metres. */
const SOLES = 0.12;
const STREWN = "camp/dogs-den";
const TRODDEN_ON = ["bridge", ...MARKERS.map((marker) => `cemetery ${marker}`)];

/** Whoever is in the cemetery, or this near to its gate, in metres, is watched whatever they do. */
const BY_THE_GATE = 4;

/** So many more small cubes than a brush whoever sets down something as large as a cauldron shares with it, as their arms are still round it. */
const ARMS = 30;
/** So many more small cubes than a brush a dog's jaws share with what they have just let go of, as it lies down to it. */
const JAWS = 4;

/** The move they show, or are about to; whoever looks after the wounded does so until they stand. */
const clipOf = ({ pose }: CastMember) => (pose.clip === POSES.tend.clip ? pose.clip : (pose.over?.[0]?.clip ?? pose.clip));
const isOnTheirFeet = ({ pose }: CastMember) => !isLow(pose) && !isLying(pose) && !isRearedUp(pose) && !RISING.has(clipOf({ pose } as CastMember));
const isTending = (one: string, other: string) => [one, other].some((who) => who.endsWith(`(${POSES.tend.clip})`)) && [one, other].some((who) => !who.endsWith("(walk)"));

/** Whether somebody sets down what somebody here keeps, or wants to build with, and this is such a thing. */
const isSettingDown = (one: CastMember, thing: string) => SETS_DOWN.includes(clipOf(one)) && thing.startsWith("stowed ");

/** A camp, and what stands there now. */
export interface Watched {
  readonly stage: CampStage;
  readonly things: () => ThingsThere;
}

/** Watches everybody who goes about a camp, or does something there for a while, as they are drawn: whether they are in anybody or anything, or tread into an open grave, and whether they walk on their feet. */
export class CampWatch {
  readonly overlaps = new Overlaps();
  readonly slides = new Slides();
  readonly treads = new Treads();
  private readonly stage: CampStage;
  private readonly thingsThere: () => ThingsThere;
  private readonly plan: RoadPlan;
  private readonly inHand: DrawnBand;
  private readonly trodden: ReadonlySet<string>;
  private readonly borne: Borne;
  private readonly workplaces = new Workplaces();
  private readonly bearers = new StretcherBearers();
  private things: readonly Present[] = [];
  /** What each thing is, by what it is drawn of: working that out takes a while, and most of them stay. */
  private readonly solids = new WeakMap<AbstractMesh, Solid>();

  constructor({ stage, things }: Watched, plan: RoadPlan, look: Pick<CampLook, "markers" | "models" | "lootModel" | "gathering">, inHand: DrawnBand) {
    this.borne = borneAs(look);
    this.stage = stage;
    this.thingsThere = things;
    this.plan = plan;
    this.inHand = inHand;
    this.trodden = new Set([...TRODDEN_ON, ...look.gathering.scenery.flatMap((spot, index) => (isScenery(spot) && spot.model === STREWN ? [`scenery ${index}`] : []))]);
  }

  /** Takes in how everybody looks who will be seen, and what stands there now, but for what `isLeftOut` by its name. */
  async takeIn(figures: readonly CampFigure[], isLeftOut: (name: string) => boolean = () => false): Promise<void> {
    const { inMouth, ...borne } = this.borne;
    const bitten = figures.flatMap((figure) => Object.keys(FIND_MODELS).flatMap((kind) => inMouth(kind, figure) ?? []));
    await this.inHand.load([...figures.flatMap(({ held, tools = {} }) => [...held, ...Object.values(tools).flat()]), ...Object.values(borne), ...bitten]);
    const things = this.thingsThere();
    this.things = this.stage.models.names.filter((name) => !isLeftOut(name)).map((name) => ({ name, body: this.solidThing(name, things.get(name) ?? []) }));
  }

  /** Looks at these now, and at whoever is near them; those who carry somebody, or have just set them down, touch them. */
  look(when: string, cast: readonly CastMember[], of: Iterable<string>, litters: readonly Litter[] = []): void {
    this.bearers.see(cast, litters);
    const areBearers = (one: string, other: string) => litters.some(({ front, rear }) => [front, rear].includes(one) && [front, rear].includes(other));
    const movers = new Set([...of].filter((id) => !litters.some(({ carries }) => carries === id)));
    this.slides.look(when, this.stage.band, cast);
    for (const one of cast) this.workplaces.see(one, clipOf(one));
    this.treads.look(when, this.thingsThere(), cast.filter(({ id }) => movers.has(id)));
    const near = this.stage.band.poses.flatMap((pose) => {
      const one = cast.find(({ id }) => id === pose.id);
      return one && cast.some((mover) => movers.has(mover.id) && Math.hypot(mover.x - one.x, mover.z - one.z) < NEAR) ? [{ one, pose }] : [];
    });
    const drawn = this.inHand.now({ poses: near.map(({ pose }) => pose) }, ({ id }) => this.inHandsOf(cast.find((one) => one.id === id)!));
    const people = near.map(({ one }, index) => ({ one, ...present(`${one.id} ${one.figure.body.split("/").at(-1)} (${clipOf(one)})`, drawn[index]!) }));
    const standing = this.things.filter(({ name }) => this.stage.models.isShown(name));
    const left = cast.flatMap((one) => this.leftBy(one));
    for (const mover of people.filter(({ one }) => movers.has(one.id))) {
      const [x, z] = [mover.one.x.toFixed(1), mover.one.z.toFixed(1)];
      const isLookedAt = (other: string) => other !== mover.one.id && !(movers.has(other) && other < mover.one.id) && !areBearers(other, mover.one.id) && !this.bearers.mayTouch(other, mover.one.id);
      for (const other of people) if (isLookedAt(other.one.id)) this.overlaps.look(`${when} at ${x}, ${z}`, [mover, other], [], isTending);
      // Whoever gets up from something, or goes down on it, touches it, and so does whoever leaves something there or takes it up again.
      const isAtIt = mover.one.left && clipOf(mover.one) === mover.one.left.clip;
      const work = this.workplaces.workOf(mover.one);
      const { held, ...bare } = mover;
      // Nor is what somebody leans against a ladder clear of it.
      const looked = held && !(work && TOOL_AT_WORK.has(work)) && !mover.one.loft ? mover : bare;
      if (isOnTheirFeet(mover.one)) this.overlaps.look(`${when} at ${x}, ${z}`, [butForHandsAndFeet(looked, mover.one, this.stage.band)], [...standing, ...(isAtIt ? [] : left)], (_, other) => handsIn(work) + onLadder(clipOf(mover.one)) + (this.isLyingDownTo(mover.one, other) ? JAWS : 0) + (isSettingDown(mover.one, other) ? ARMS : 0));
    }
  }

  /** Looks at whoever is on their way now, and at whoever is in the cemetery or by its gate, whatever they do there. */
  lookAtWhoeverIsBusy(when: string, cast: readonly CastMember[], litters: readonly Litter[]): void {
    const { places, walkers } = this.stage;
    const onTheirWay = new Set(walkers.map(({ id }) => id));
    this.look(when, cast, places.filter(({ id, ground }) => ground.x < CEMETERY_GATE.x + BY_THE_GATE || onTheirWay.has(id)).map(({ id }) => id), litters);
  }

  /** Nobody was in anybody or anything, trod into a grave or slid over the ground, though all of them together went at least so far, in metres. */
  expectNothingAmiss(goneFar: number): void {
    expect(this.overlaps.all).toEqual([]);
    expect(this.treads.all).toEqual([]);
    expect(this.slides.all).toEqual([]);
    expect(this.slides.metres).toBeGreaterThan(goneFar);
  }

  /** What somebody has in their hands: nothing they have put down or left somewhere, nor what they are just setting up, or down where it is to stand. What is on its way there is looked at where it is drawn, and so is what both arms are round, as it hangs from neither hand. */
  private inHandsOf({ figure, pose, left, setUp, setIn }: CastMember): readonly HeldPart[] | "as drawn" {
    if (setIn) return setIn.share < 1 ? "as drawn" : [];
    if (pose.bears === "peel") return setUp?.share ? [] : "as drawn";
    const held = left ? [] : inHands(figure, pose);
    if (held.some(({ fitted }) => fitted === "hugged")) return "as drawn";
    return [...held, ...(pose.bears && !setUp?.share ? [this.borne[pose.bears]] : []), ...(setUp?.share ? [] : this.inMouthOf(figure, pose))];
  }

  /** Whether a dog is lying down to this thing, the last that it brought. */
  private isLyingDownTo({ pose }: CastMember, thing: string): boolean {
    return pose.clip === POSES.gnaw.clip && thing === this.stage.residents.thieving.names.at(-1);
  }

  private inMouthOf(figure: CampFigure, { inMouth }: Pose): readonly HeldPart[] {
    const bitten = inMouth === undefined ? null : this.borne.inMouth(inMouth, figure);
    return bitten ? [bitten] : [];
  }

  /** What somebody left standing somewhere, such as a spade: it is there as it was in their hand then. */
  private leftBy({ id, figure, left }: CastMember): readonly Present[] {
    const move = left && this.stage.band.moveOf(figure, left.clip);
    if (!move) return [];
    const { body, rows } = move;
    const row = Math.round(rows.start + left.at * (rows.end - rows.start));
    return [{ name: `what ${id} left`, body: this.inHand.inHands(figure.held, { body, row, placement: Matrix.RotationY(turnOf(left.turn)).multiply(Matrix.Translation(left.x, left.height, left.z)) }) }];
  }

  private solidThing(name: string, meshes: readonly AbstractMesh[]): Solid {
    const [first] = meshes;
    const solid = (first && this.solids.get(first)) ?? this.solidOfAll(name, meshes);
    if (first) this.solids.set(first, solid);
    return solid;
  }

  private solidOfAll(name: string, meshes: readonly AbstractMesh[]): Solid {
    const surface = surfaceOf(meshes);
    if (!this.trodden.has(name)) return solidOf(surface);
    const isInTheWay = (at: number) => surface[at + 1]! > groundUnderfoot(this.plan, { x: surface[at]!, z: surface[at + 2]! }) + SOLES;
    return solidOf(surface.filter((_, at) => isInTheWay(at - (at % 3))));
  }
}
