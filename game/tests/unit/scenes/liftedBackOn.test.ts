import { expect, it, onTestFinished } from "vitest";
import { movesOf } from "../../../src/presentation/camp/onFoot/carrying/moves";
import { LIFTING_MOVES, liftsBack, TAKES_UP } from "../../../src/presentation/camp/onFoot/mishaps/liftingBack";
import type { Spilled } from "../../../src/presentation/camp/onFoot/settingDown/tipped";
import type { Litter } from "../../../src/presentation/camp/onFoot/stretcher";
import { byBearer, FROM_ITS_MIDDLE, liesIn, lyingOn } from "../../../src/presentation/camp/onFoot/stretcher";
import type { Stance } from "../../../src/presentation/camp/onFoot/performer";
import { goesOf, standing } from "../../../src/presentation/camp/onFoot/walking";
import { walkerOf } from "../../../src/presentation/camp/people/bandWalker";
import { castAs } from "../../../src/presentation/camp/people/cast";
import type { CampFigure } from "../../../src/presentation/camp/road/campLook";
import { besideOf } from "../../../src/presentation/camp/road/ground";
import { fighter } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { sceneOfModels } from "../support/sceneOfModels";
import type { Solid } from "../support/solids";
import { DrawnBand, shared } from "../support/solids";
import { PLAYED_WARBANDS } from "../support/warbands";

/** Where the stretcher stands from which somebody fell, how far beside it they lie, in metres, and how closely it is looked at, in seconds. */
const MIDDLE = { x: 0, z: 0, turn: 0 };
const BESIDE_IT = 0.78;
const LOOK_EVERY = 0.2;
/** So many cubes two may share: a brush, as in the camp's other scenes. */
const BRUSH = 6;

/**
 * Anybody of the band may have to lift anybody else back onto a stretcher, and the camp's own scenes see but a few of them
 * at it. So everybody comes to each end of whoever lies there, on either side, up to the moment they lay hands on them.
 */
it.each(PLAYED_WARBANDS)("nobody of $id walks into whoever fell off a stretcher", { timeout: 300_000 }, async ({ id: warbandId, recruits }) => {
  const models = sceneOfModels(onTestFinished);
  const { stage, look } = campStageOf(warbandId, models);
  const drawnBand = new DrawnBand(models.library);
  const people = new Map<string, CampFigure>(recruits.map(({ id }) => [id, look.figureOf(fighter(id, { recruitId: id }))!]));
  const figureOf = (id: string) => people.get(id) ?? null;
  const moves = [...LIFTING_MOVES, ...liesIn(true), ...movesOf("front").all, ...movesOf("rear").all];
  await expect
    .poll(
      async () => {
        await arrived(models.library);
        const ready = [...people.values()].map((figure) => stage.band.hasReady(figure, moves));
        stage.band.update(0, true);
        return ready.every(Boolean);
      },
      { interval: 1 },
    )
    .toBe(true);
  await drawnBand.load([]);
  const drawn = (cast: readonly { readonly id: string; readonly stance: Stance; readonly flows: boolean }[], litters: readonly Litter[]): readonly Solid[] => {
    stage.band.show(
      cast.map(({ id, stance, flows }) => ({ id, figure: figureOf(id)!, ...castAs(stance, () => 0), flows })),
      litters.map((litter) => ({ ...litter, model: look.models.stretcher, rope: look.models.rope, height: 0, fallenHeight: 0 })),
    );
    stage.band.update(LOOK_EVERY, true);
    return drawnBand.now({ poses: stage.band.poses }, () => []).map(({ body }) => body);
  };
  const places = byBearer((bearer) => besideOf(MIDDLE, { x: 0, out: bearer === "front" ? FROM_ITS_MIDDLE.front : -FROM_ITS_MIDDLE.rear, turn: 0 }));
  const walker = walkerOf(stage.band, figureOf);
  const ids = recruits.map(({ id }) => id);
  const inThem = new Set<string>();

  for (const side of [1, -1]) {
    const lying: Spilled = { slid: 0, loose: 1, turnedOver: 0, aside: BESIDE_IT * side, sunk: 0, from: MIDDLE };
    const fallen = ids.map((id) => {
      const carried = { id, isDead: true };
      const litter: Litter = { front: "", rear: "", carries: id, held: 0, at: MIDDLE, sunk: 0, roped: 0, tips: { leans: 0, turnedOver: 0, rider: lying } };
      return { id, body: drawn([{ id, stance: lyingOn(MIDDLE, carried, 0, false), flows: false }], [litter])[0]! };
    });
    for (const [index, front] of ids.entries()) {
      const two = { front, rear: ids[(index + 1) % ids.length]! };
      const deed = liftsBack({ places, goes: byBearer((bearer) => goesOf(walker, two[bearer])) }, lying);
      drawn([{ id: two.front, stance: standing(places.front), flows: false }, { id: two.rear, stance: standing(places.rear), flows: false }], []);
      for (let seconds = 0; seconds < deed.lasts; seconds += LOOK_EVERY) {
        const { stances } = deed.at(seconds);
        if (stances.front.pose.clip === TAKES_UP.clip) break;
        const bodies = drawn([{ id: two.front, stance: stances.front, flows: true }, { id: two.rear, stance: stances.rear, flows: true }], []);
        for (const [at, bearer] of (["front", "rear"] as const).entries()) {
          for (const { id, body } of fallen) if (shared(bodies[at]!, body) >= BRUSH) inThem.add(`${two[bearer]}, the ${bearer} one, in ${id} on side ${side}`);
        }
      }
    }
  }
  expect([...inThem]).toEqual([]);
});
