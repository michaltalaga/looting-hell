import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import type { CastMember } from "../../../src/presentation/camp/babylon/campBand";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { BED_MOVES, isLow, isLying } from "../../../src/presentation/camp/onFoot/upAndDown";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { deckAt } from "../../../src/presentation/camp/road/roadPlan";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import type { Present } from "../support/overlaps";
import { Overlaps, present } from "../support/overlaps";
import { Slides } from "../support/slides";
import type { Solid } from "../support/solids";
import { DrawnBand, solidOf, surfaceOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
const BAND = 12;
const HURT = 3;
/** How often everybody is looked at, in seconds, and how long they are given to get to their places, at most. */
const LOOK = 0.2;
const LONG = 120;
/** Whoever is this near to where they are bound, and moves no more, is there, in metres. */
const THERE = 0.5;
/** Nobody further off than this touches somebody who walks, in metres. */
const NEAR = 2;
/** What is seen of somebody who gets out of a bed or into it. */
const RISING: ReadonlySet<string> = new Set(BED_MOVES);
/** The bridge's deck is trodden on: only what stands higher over it than this is in anybody's way, in metres. */
const SOLES = 0.12;
const ASPECT = 1;
/** All of them together go at least so far, in metres. */
const GO_FAR = 50;

let scene: Scene;
let library: ModelLibrary;
beforeEach(() => {
  scene = new Scene(new NullEngine());
  library = new ModelLibrary(scene, readModel);
});
afterEach(() => {
  vi.restoreAllMocks();
  scene.getEngine().dispose();
});

/** The move they show, or are about to; whoever looks after the wounded does so until they stand. */
const clipOf = ({ pose }: CastMember) => (pose.clip === POSES.tend.clip ? pose.clip : (pose.over?.[0]?.clip ?? pose.clip));
const isOnTheirFeet = ({ pose }: CastMember) => !isLow(pose) && !isLying(pose);
const isTending = (one: string, other: string) => [one, other].some((who) => who.endsWith("(tend)")) && [one, other].some((who) => !who.endsWith("(walk)"));

describe("nobody who goes somewhere in the camp goes through anybody or anything, or slides over the ground", () => {
  it.each(LOOTING_HELL.warbandTypes)("$id, as some are hurt, buildings go up whose keepers come in, and the hurt get well", { timeout: 200_000 }, async ({ id: warbandId, recruits }) => {
    const shown = vi.spyOn(CampBand.prototype, "show");
    const cast = () => shown.mock.lastCall![0];
    const { stage, plan, improvements } = campStageOf(warbandId, scene, library, false);
    const inHand = new DrawnBand(library);
    const [overlaps, slides] = [new Overlaps(), new Slides()];
    const campWith = (hurt: number, level: number): CampSceneModel => ({
      buildings: improvements.map(({ id }) => building(id, level)),
      band: Array.from({ length: BAND }, (_, index) => fighter(`f${index}`, { recruitId: recruits[index % recruits.length]!.id, leader: index === 0, recovering: index > 0 && index <= hurt })),
      dead: [],
      missions: [],
      selected: null,
    });
    const solidThing = (name: string): Solid => {
      const surface = surfaceOf(stage.models.meshesOf(name) ?? []);
      if (name !== "bridge") return solidOf(surface);
      const isInTheWay = (at: number) => surface[at + 1]! > (deckAt(plan, { x: surface[at]!, z: surface[at + 2]! }) ?? 0) + SOLES;
      return solidOf(surface.filter((_, at) => isInTheWay(at - (at % 3))));
    };
    const lookAt = (when: string, movers: ReadonlySet<string>, things: readonly Present[]): void => {
      const near = cast().flatMap((one, index) => (cast().some((mover) => movers.has(mover.id) && Math.hypot(mover.x - one.x, mover.z - one.z) < NEAR) ? [{ one, pose: stage.band.poses[index]! }] : []));
      const drawn = inHand.now({ poses: near.map(({ pose }) => pose) });
      const people = near.map(({ one }, index) => ({ one, ...present(`${one.id} ${one.figure.body.split("/").at(-1)} (${clipOf(one)})`, drawn[index]!, one.pose.holds) }));
      const movings = people.filter(({ one }) => movers.has(one.id));
      for (const mover of movings) {
        const [x, z] = [mover.one.x.toFixed(1), mover.one.z.toFixed(1)];
        for (const other of people) if (other !== mover && !(movers.has(other.one.id) && other.one.id < mover.one.id)) overlaps.look(`${when} at ${x}, ${z}`, [mover, other], [], isTending);
        // Whoever gets up from something, or goes down on it, touches it.
        if (isOnTheirFeet(mover.one) && !RISING.has(clipOf(mover.one))) overlaps.look(`${when} at ${x}, ${z}`, [mover], things);
      }
    };
    /** Has the camp be like that before the player's eyes, and watches everybody until they are where they belong. */
    const goOnTo = async (when: string, model: CampSceneModel, isLookedAt: boolean): Promise<void> => {
      stage.build(model.buildings);
      await expect.poll(() => {
        stage.update(0, ASPECT, true);
        return stage.loading;
      }).toBe(false);
      const bound = stage.settle(model, isLookedAt);
      await expect.poll(() => {
        stage.update(0, ASPECT, true);
        return !stage.loading && stage.band.poses.length === cast().length;
      }).toBe(true);
      await inHand.load(cast().flatMap(({ figure }) => figure.held));
      const things = stage.models.names.map((name) => ({ name, body: solidThing(name) }));
      const isEverybodyThere = () => stage.places.every(({ id, ground }) => Math.hypot(ground.x - bound.get(id)!.x, ground.z - bound.get(id)!.z) < THERE);
      let now = 0;
      for (; now < LONG && !(stage.walkers.length === 0 && isEverybodyThere()); now += LOOK) {
        // Moves they still lack are made ready meanwhile.
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
        stage.update(LOOK, ASPECT, true);
        slides.look(`${when}, after ${now.toFixed(1)} s`, stage.band, cast());
        if (stage.walkers.length > 0) lookAt(`${when}, after ${now.toFixed(1)} s`, new Set(stage.walkers.map(({ id }) => id)), things);
      }
      expect(isEverybodyThere(), when).toBe(true);
    };

    await goOnTo("at first", campWith(0, 0), false);
    await goOnTo("some are hurt", campWith(HURT, 0), true);
    await goOnTo("buildings go up", campWith(HURT, 1), true);
    await goOnTo("all are well", campWith(0, 1), true);
    expect(overlaps.all).toEqual([]);
    expect(slides.all).toEqual([]);
    expect(slides.metres).toBeGreaterThan(GO_FAR);
  });
});
