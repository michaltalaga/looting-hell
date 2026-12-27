import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { bodyPointsOf } from "../../../src/presentation/battle/babylon/bodyPoints";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { BEARINGS, borneAs } from "../../../src/presentation/camp/onFoot/bearing";
import type { Marker } from "../../../src/presentation/camp/road/cemetery";
import { settle } from "../presentation/camp/campFixtures";
import { Overlaps } from "../support/overlaps";
import { DrawnBand, solidOf } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
/** Everything but the head. */
const BELOW_THE_HEAD = /^(?!head)/;
/** At how many moments of each move they are looked at: every tenth of a second or so. */
const MOMENTS = 40;

it.each(Object.keys(BEARINGS) as Marker[])("keeps the head clear of a %s, borne or set up", { timeout: 60_000 }, async (marker) => {
  const scene = new Scene(new NullEngine());
  const library = new ModelLibrary(scene, (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url)))));
  const look = campLooks().lookFor("mad-megs-mob");
  const borne = borneAs(look.markers);
  const band = new CampBand(scene, library, { fighters: { body: () => undefined, held: () => undefined }, footSpot: null }, borne);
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
