import { expect, it, onTestFinished } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { RecordingDesk } from "../../../src/presentation/battle/babylon/moves/recordingDesk";
import { movesHome } from "../../../src/presentation/camp/onFoot/home/movesHome";
import { KeptMoves } from "../../../src/presentation/figures/moves/keptMoves";
import { building, fighter } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { readModel } from "../support/publicFiles";
import { sceneCamp } from "../support/sceneCamp";
import { sceneOfModels } from "../support/sceneOfModels";
import { PLAYED_WARBANDS } from "../support/warbands";

/** Nobody looks at an empty road for longer than this before the first of them comes, in seconds. */
const SOON = 2.5;
const PICTURE = 1 / 60;
const ASPECT = 1;
const WENT = ["f0", "f1", "f2", "f3", "f4", "f5", "f6"] as const;
const DIED = ["d0", "d1"] as const;

/** Records moves as the threads beside the page do. Once the camp `opens`, no move of these bodies comes any more that wasn't asked for before. */
function recordedBeside() {
  const desk = new RecordingDesk(readModel);
  onTestFinished(() => desk.dispose());
  let isDone: Promise<unknown> = Promise.resolve();
  let tooLate: ReadonlySet<string> = new Set();
  const moves = new KeptMoves({
    record: ({ asked }) => {
      if (tooLate.has(asked.model)) return new Promise(() => undefined);
      const recorded = desk.record(asked);
      isDone = Promise.allSettled([isDone, recorded]);
      return recorded;
    },
  });
  return { moves, done: () => isDone, opens: (bodies: Iterable<string>) => void (tooLate = new Set(bodies)) };
}

it.each(PLAYED_WARBANDS)("the first of $id come out of Hell at once after a battle with two dead, though villagers are about to go on their rounds, and wait for no move that wasn't worked out before", { timeout: 200_000 }, async ({ id: warbandId, recruits }) => {
  const models = sceneOfModels(onTestFinished);
  const { moves, done, opens } = recordedBeside();
  const { stage, improvements, look } = campStageOf(warbandId, models, { still: () => false, seen: {}, figures: FIGURE_SETS.pixel, moves });
  const likeness = (index: number) => ({ recruitId: recruits[index % recruits.length]!.id, lastingInjuries: [] });
  const fought = (ids: readonly string[], dead: boolean) => ids.map((fighterId, index) => ({ ...likeness(index), fighterId, dead, recovering: false }));
  const ahead = movesHome(look, { cards: [...fought(WENT, false), ...fought(DIED, true)], brought: null, drolleries: [] });
  for (const each of ahead) moves.ahead(each);
  await done();

  const model = sceneCamp({
    buildings: improvements.map(({ id }) => building(id, 1)),
    band: WENT.map((id, index) => fighter(id, likeness(index))),
    dead: DIED.map((id, index) => fighter(id, likeness(index))),
    lastBattle: { id: "b1", team: [...WENT, ...DIED], relic: null, haul: null },
  });
  /** Whatever has to be read or recorded is there by the next picture, so that no machine is too slow for this. */
  const pass = async (seconds: number, seen: boolean) => {
    await arrived(models.library);
    await done();
    stage.update(seconds, ASPECT, seen);
  };
  stage.build(model.buildings);
  stage.settle(model, false);
  stage.bury();
  while (stage.loading) await pass(PICTURE, false);
  await done();
  opens(ahead.map(({ model: body }) => body));

  let waited = 0;
  const isAnybodyHome = () => stage.places.some(({ id }) => (WENT as readonly string[]).includes(id));
  for (; waited < 10 * SOON && !isAnybodyHome(); waited += PICTURE) await pass(PICTURE, true);
  expect(waited).toBeLessThan(SOON);
});
