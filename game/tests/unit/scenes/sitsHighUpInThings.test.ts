import { expect, it, onTestFinished } from "vitest";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { Matrix } from "../../../src/presentation/space/matrix";
import { allScenery } from "../../../src/presentation/camp/road/sceneryNow";
import { quietCamp } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand, shared, solidOf, surfaceOf } from "../support/solids";
import { PLAYED_WARBANDS } from "../support/warbands";

/** Let down by this little, whoever sits on something is in it; lifted by so much they touch nothing of it any more, their shirt tails neither. In metres. */
const LET_DOWN = 0.04;
const LIFTED = 0.12;
/** A sleeve may brush against a bar, in so many small cubes; a seat takes more. */
const BRUSH = 6;
/** Somebody moves as they sit, and is looked at so many times, so long apart, in seconds. */
const LOOKS = 5;
const APART = 0.7;

const LOOKS_OF = (["smooth", "pixel"] as const).flatMap((figures) => PLAYED_WARBANDS.map(({ id }) => ({ figures, id })));

it.each(LOOKS_OF)("whoever is high up in a thing, as in a hanging cage, sits right on it: $id, $figures figures", async ({ figures, id: warbandId }) => {
  const setUp = sceneOfModels(onTestFinished);
  const { stage, look, cast, things, drawn } = campStageOf(warbandId, setUp, { figures: FIGURE_SETS[figures] });
  const inHand = new DrawnBand(setUp.library);
  const high = allScenery(look).flatMap(({ during, keepers = [] }) => keepers.filter((keeper) => keeper.high !== undefined).map(({ villager }) => ({ villager, during })));
  expect(high.length).toBeGreaterThan(0);
  for (const { villager, during } of high) {
    stage.settle(quietCamp({ buildings: [], band: [], drolleries: during ? [during] : [] }), true);
    await drawn();
    const thereNow = things();
    const scenery = solidOf(stage.models.names.filter((name) => name.startsWith("scenery")).flatMap((name) => surfaceOf(thereNow.get(name) ?? [])));
    for (let at = 0; at < LOOKS; at += 1) {
      const pose = stage.band.poses[cast().findIndex(({ id }) => id === villager)]!;
      const [lifted, letDown] = [LIFTED, -LET_DOWN].map((up) => shared(inHand.now({ poses: [{ ...pose, placement: pose.placement.multiply(Matrix.Translation(0, up, 0)) }] })[0]!.body, scenery));
      expect({ villager, lifted }).toMatchObject({ lifted: expect.toSatisfy((cubes: number) => cubes < BRUSH) });
      expect({ villager, letDown }).toMatchObject({ letDown: expect.toSatisfy((cubes: number) => cubes >= BRUSH) });
      stage.update(APART, 1, true);
    }
  }
});
