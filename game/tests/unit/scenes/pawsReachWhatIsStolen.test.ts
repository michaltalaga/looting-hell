import { expect, it, onTestFinished } from "vitest";
import { isRearedUp } from "../../../src/presentation/camp/onFoot/postures/onItsHindLegs";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import { inThrees } from "../../../src/presentation/space/box";
import { spotIn } from "../../../src/presentation/space/matrix";
import { Vector3 } from "../../../src/presentation/space/vector3";
import { buildingsAt, fighter, quietCamp } from "../presentation/camp/campFixtures";
import { campStageOf } from "../support/campStages";
import { NearFaces } from "../support/nearFaces";
import { sceneOfModels } from "../support/sceneOfModels";
import { findsRobbedAt, strayFind } from "../support/strayFinds";
import { playedWarband } from "../support/warbands";

const STRAY = "stray";
/** Its first place while there is something to be had. */
const AFTER_IT = 0;
const FOREPAWS = ["forepaw_L", "forepaw_R"] as const;
/** A paw is the skin this near to its joint, of which one point in so many is looked at. */
const PAW = 0.14;
const ONE_IN = 4;
/** What a paw may be on is this near to its joint, in metres. */
const REACH = 0.4;
/** It is on something whose face is this near to its skin, in metres. */
const TOUCHES = 0.07;

it.each([1, 2, 3])("the stray is up with both its forepaws on whatever it steals from, at level %i", async (level) => {
  const setUp = sceneOfModels(onTestFinished);
  const { stage, improvements, whereabouts, cast, shown, drawn } = campStageOf(playedWarband(0).id, setUp);
  const buildings = buildingsAt(improvements, level);
  // What there is first lies by its den already, so it goes for the other.
  const [first, ...others] = [strayFind("hell-horn"), ...findsRobbedAt(level), strayFind("table-goose")];
  const beside: string[] = [];
  stage.build(buildings);
  for (const find of others) {
    const camp = quietCamp({ buildings, band: [fighter("leader", { leader: true })], finds: [first!, find] });
    stage.settle(camp, false);
    whereabouts.rounds.set(STRAY, AFTER_IT);
    stage.settle(camp, false);
    await drawn();
    const pose = stage.band.poses.find(({ id }) => id === STRAY)!;
    expect(isRearedUp(cast().find(({ id }) => id === STRAY)!.pose), find.id).toBe(true);
    const skin = inThrees(bodyPointsOf(pose.body, pose.figure.show).as(pose.body.rows.read(pose.row))).map((point) => spotIn(point, pose.placement));
    const things = [...shown().values()].flat();
    const away = FOREPAWS.map((paw) => {
      const joint = stage.band.jointOf(STRAY, paw) as Vector3;
      const near = new NearFaces(things, joint, REACH);
      return Math.min(...skin.filter((point) => Vector3.Distance(point, joint) < PAW).filter((_, nth) => nth % ONE_IN === 0).map((point) => near.awayFrom(point)));
    });
    if (Math.max(...away) > TOUCHES) beside.push(`${find.id}: ${away.map((one) => one.toFixed(2)).join(" and ")} m off`);
  }
  expect(beside).toEqual([]);
});
