import { describe, expect, it, onTestFinished } from "vitest";
import { STROLL, WALKS } from "../../../src/presentation/camp/onFoot/rooms";
import type { Pose } from "../../../src/presentation/camp/road/poses";
import { isRearedUp } from "../../../src/presentation/camp/onFoot/postures/onItsHindLegs";
import { isLow } from "../../../src/presentation/camp/onFoot/upAndDown";
import { bandOf, buildingsAt } from "../presentation/camp/campFixtures";
import { TOOL_AT_WORK } from "../support/atWork";
import { PLAYED_CAMPS } from "../support/campPlaces";
import { atEachStop, campStageOf } from "../support/campStages";
import type { Present } from "../support/overlaps";
import { Overlaps, present } from "../support/overlaps";
import { isStowed, sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import type { Solid } from "../support/solids";
import { DrawnBand, shared, solidOf, surfaceOf } from "../support/solids";

/** Enough for somebody at every building's post, some of them hurt. */
const BAND = 24;
const HURT = 2;
/** A building that doesn't go as high stands at its highest. */
const LEVELS = [1, 2, 3];
const ASPECT = 1;

/** Where somebody's place is too near to something, it is luck whether they come and go without a brush: it depends on which foot and arm happen to be ahead. So a whole round of steps is looked at in the very place, of villagers everywhere they go round to and of the band where each of them belongs. */
describe("room to walk up to every place that somebody has", () => {
  it.each(PLAYED_CAMPS)("$id, with its buildings at every level, $where", async ({ id: warbandId, recruits, grown }) => {
    const setUp = sceneOfModels(onTestFinished);
    const { stage, improvements, whereabouts, cast: castNow, things: thingsNow, drawn: everybodyDrawn } = campStageOf(warbandId, setUp, { grown });
    const { band: crowd, models } = stage;
    const drawn = new DrawnBand(setUp.library);
    const band = bandOf(recruits, BAND, HURT);
    /** But for those who lie in a bed: they get up beside it. */
    const isOfTheBand = (id: string) => band.some((one) => one.id === id && !one.recovering);
    const solids = new Map<string, Solid>();
    const thingNamed = (name: string): Present => {
      const body = solids.get(name) ?? solidOf(surfaceOf(thingsNow().get(name) ?? []));
      if (!isStowed(name)) solids.set(name, body);
      return { name, body };
    };
    const overlaps = new Overlaps();
    const tooNear = new Set<string>();
    for (const level of LEVELS) {
      const buildings = buildingsAt(improvements, level);
      stage.build(buildings);
      const settled = async () => {
        stage.settle(sceneCamp({ buildings, band }), false);
        await expect.poll(() => {
          stage.update(0, ASPECT, true);
          return castNow().every(({ figure }) => crowd.hasReady(figure, [STROLL.stands.clip, STROLL.walk]));
        }).toBe(true);
        await everybodyDrawn();
      };
      await settled();
      const things = models.names.map(thingNamed);
      // Everybody goes round at a pace of their own, so whoever turns at one of their places may do so beside anybody at any of theirs.
      const stands: (Present & { readonly stop: number })[] = [];
      const turns: typeof stands = [];
      await atEachStop(whereabouts, settled, async (stop, isLookedAt) => {
        const cast = castNow();
        const loadHeld = () => drawn.load(crowd.poses.flatMap(({ held }) => held.map(({ part }) => part)));
        await loadHeld();
        const others = drawn.now(crowd).map((one, index) => present(cast[index]!.id, one));
        // Whoever strikes or stirs something has to stand over it, whoever goes down there steps back from it first, and so does whoever looks out over a loft's rail (watchmanClimbsTheTower.test.ts).
        const come = cast.filter(({ id, pose, loft }) => (whereabouts.rounds.has(id) || isOfTheBand(id)) && isLookedAt(id) && !TOOL_AT_WORK.has(pose.clip) && !isLow(pose) && !isRearedUp(pose) && !loft);
        stands.push(...others.filter(({ name }) => isLookedAt(name)).map((one) => ({ ...one, stop })));
        const show = (pose: Pose, turned: number) => {
          crowd.show(come.map((one) => ({ ...one, turn: one.turn + turned, pose, flows: false })));
          crowd.update(0);
        };
        // They may have put down there what they take along as they walk.
        show(WALKS[0]!, 0);
        await loadHeld();
        const inPlace = (pose: Pose, turned: number) => {
          show(pose, turned);
          return drawn.now(crowd).map((one, index) => present(come[index]!.id, one));
        };
        const turned = come.map(({ id }) => ({ name: id, stop, body: new Set<number>() }));
        WALKS.forEach((pose, step) => {
          overlaps.look(`level ${level}, place ${stop}`, inPlace(pose, 0), things);
          const turning = inPlace(pose, (step * 360) / WALKS.length);
          overlaps.look(`level ${level}, place ${stop}, turning`, turning.filter(({ name }) => isOfTheBand(name)), things);
          turning.forEach(({ body }, index) => {
            for (const cube of body) turned[index]!.body.add(cube);
          });
        });
        turns.push(...turned.filter(({ name }) => !isOfTheBand(name)));
      });
      // Whoever keeps company with others stands near to them, and turns once they have stepped back. Villagers are kept clear of altogether, as whoever goes on from there turns round right beside them.
      for (const one of turns) {
        for (const other of stands) if (other.name !== one.name && shared(one.body, other.body) > 0) tooNear.add(`${one.name} at place ${one.stop} to ${other.name} at place ${other.stop}, level ${level}`);
      }
    }
    expect(overlaps.all).toEqual([]);
    expect([...tooNear]).toEqual([]);
  });
});
