import { expect, it, onTestFinished } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { BabylonFigures } from "../../../src/presentation/battle/babylon/babylonFigures";
import { BEARINGS, borneAs } from "../../../src/presentation/camp/onFoot/bearing";
import { CampBand } from "../../../src/presentation/camp/people/campBand";
import type { Marker } from "../../../src/presentation/camp/road/cemetery";
import { bodyPointsOf } from "../../../src/presentation/figures/bodyPoints";
import { settle } from "../presentation/camp/campFixtures";
import { Overlaps } from "../support/overlaps";
import { sceneOfModels } from "../support/sceneOfModels";
import { DrawnBand, solidOf } from "../support/solids";

/** Everything but the head. */
const BELOW_THE_HEAD = /^(?!head)/;
/** At how many moments of each move they are looked at: every tenth of a second or so. */
const MOMENTS = 40;

it.each(Object.keys(BEARINGS) as Marker[])("keeps the head clear of a %s, borne or set up", async (marker) => {
  const { scene, library } = sceneOfModels(onTestFinished);
  const look = campLooks().lookFor("mad-megs-mob");
  const borne = borneAs(look.markers);
  const band = new CampBand(new BabylonFigures(scene, library), borne);
  const drawn = new DrawnBand(library);
  await drawn.load([borne[marker]]);
  const { gait, sets } = BEARINGS[marker];
  const figure = look.figureOf({ villagerId: "undertaker" })!;
  const overlaps = new Overlaps();
  for (const clip of [gait.stands.clip, gait.walk, sets.clip]) {
    let thing = solidOf([]);
    for (let moment = 0; moment <= MOMENTS; moment += 1) {
      band.show([{ id: "undertaker", figure, pose: { ...gait.stands, clip, at: moment / MOMENTS }, turn: 0, x: 0, z: 0, height: 0 }]);
      do {
        await settle();
        band.update(0);
      } while (band.loading || band.poses.length === 0);
      const pose = band.poses[0]!;
      const stands = clip === sets.clip && (moment / MOMENTS) * sets.takes > sets.rests[1];
      if (!stands) thing = drawn.inHands([borne[marker]], pose);
      const head = solidOf(bodyPointsOf(pose.body, figure.show, BELOW_THE_HEAD).as(pose.body.rows.read(pose.row)), pose.placement);
      overlaps.look(`${clip} at ${moment / MOMENTS}`, [{ name: "their head", body: head }], [{ name: marker, body: thing }]);
    }
  }
  expect(overlaps.all).toEqual([]);
});
