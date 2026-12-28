import { beforeEach, describe, expect, it } from "vitest";
import { FighterCrowd } from "../../../../src/presentation/battle/crowd/fighterCrowd";
import type { FighterFigure } from "../../../../src/presentation/battle/fighterFigure";
import { CampBand } from "../../../../src/presentation/camp/people/campBand";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import type { Vector3 } from "../../../../src/presentation/space/vector3";
import { shownFighter } from "../../support/battleShown";
import { HAND, ROWS, WrittenPicture } from "../../support/writtenPicture";

const ARMED: FighterFigure = { body: "woman", show: ["body"], tints: {}, held: [{ model: "ladle", bone: "socket_hand_r", fit: null }] };

let picture: WrittenPicture;
beforeEach(() => {
  picture = new WrittenPicture();
});

const partsShown = () => picture.shown.map(({ part }) => part).toSorted();
const placeOf = (part: string): Vector3 => picture.shown.find((each) => each.part === part)!.at;

describe("people drawn by whatever draws them, here by nothing at all", () => {
  it("fight: each in their place, in the move that goes with what they do, with their weapon in hand", async () => {
    const crowd = new FighterCrowd(picture);
    const draw = (time: number, at = { x: 2, z: 3 }) => crowd.draw([shownFighter("a", "south", { at }), shownFighter("b", "north", { at: { x: 5, z: 5 }, activity: "walking" })], ({ id }) => (id === "a" ? ARMED : { ...ARMED, held: [] }), time);
    draw(0);
    expect(picture.shown).toEqual([]);
    await crowd.settled();
    draw(0.1);
    expect(partsShown()).toEqual(["ladle", "woman", "woman"]);
    expect([placeOf("woman").x, placeOf("woman").z]).toEqual([2, 3]);
    expect(placeOf("ladle").y).toBeCloseTo(HAND.y);
    const [stands, walks] = picture.shown.filter(({ part }) => part === "woman").map(({ row }) => Math.floor(row / ROWS));
    expect(stands).not.toBe(walks);
    draw(0.2, { x: 4, z: 3 });
    expect([placeOf("woman").x, placeOf("ladle").x]).toEqual([4, 4]);
  });

  it("stand about in camp, with a shadow under each", async () => {
    const band = new CampBand(picture);
    band.show([{ id: "a", figure: { ...ARMED, campClips: null }, pose: POSES.stand, turn: 0, x: 1, z: 2, height: 0.5 }]);
    await expect.poll(() => {
      band.update(0.01);
      return band.loading;
    }).toBe(false);
    band.update(0.01);
    expect(partsShown()).toEqual(["foot spot", "ladle", "woman"]);
    const { x, y, z } = placeOf("woman");
    expect([x, y, z]).toEqual([1, 0.5, 2]);
    band.show([]);
    band.update(0.01);
    expect(picture.shown).toEqual([]);
  });
});
