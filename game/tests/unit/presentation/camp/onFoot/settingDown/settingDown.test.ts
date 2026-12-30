import { describe, expect, it } from "vitest";
import type { Two } from "../../../../../../src/presentation/camp/onFoot/carrying/deed";
import { BY_ROPES } from "../../../../../../src/presentation/camp/onFoot/settingDown/byRopes";
import { ON_THE_GROUND } from "../../../../../../src/presentation/camp/onFoot/settingDown/onTheGround";
import type { SettingDown } from "../../../../../../src/presentation/camp/onFoot/settingDown/settingDown";
import { TIPPED } from "../../../../../../src/presentation/camp/onFoot/settingDown/tipped";
import { FROM_ITS_MIDDLE, middleOf } from "../../../../../../src/presentation/camp/onFoot/stretcher";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import { turnedBetween, turnToward } from "../../../../../../src/presentation/camp/road/ground";
import { glidesOn } from "../../../../support/glides";

const LOOK = 0.05;
/** Farther than anybody gets from one look to the next, in metres. */
const JUMP = 0.12;
const WAYS = Object.entries({ BY_ROPES, ON_THE_GROUND, TIPPED });
/** Two who have come from +z. */
const TWO: Two = { places: { front: { x: 0, z: 0, turn: 0 }, rear: { x: 0, z: FROM_ITS_MIDDLE.front + FROM_ITS_MIDDLE.rear, turn: 0 } }, goes: { front: glidesOn, rear: glidesOn } };

function watch(setDown: SettingDown) {
  const deed = setDown.doneBy(TWO);
  return { deed, looks: Array.from({ length: Math.ceil(deed.lasts / LOOK) + 1 }, (_, index) => deed.at(Math.min(deed.lasts, index * LOOK))) };
}

describe.each(WAYS)("a stretcher set down %s", (_, setDown) => {
  const { deed, looks } = watch(setDown);

  it("begins in the bearers' hands, and is out of them at the end, both on their feet where they said they would come to", () => {
    expect([looks[0]!.held, looks.at(-1)!.held]).toEqual([1, 0]);
    expect(looks[0]!.over ?? 0).toBe(0);
    expect(looks.at(-1)!.over ?? 0).toBeCloseTo(setDown.over);
  });

  it("has whoever lay on it where they are to lie by the time it says so, and never move again", () => {
    expect(deed.isDownAfter).toBeLessThanOrEqual(deed.lasts);
    const down = [deed.isDownAfter, (deed.isDownAfter + deed.lasts) / 2, deed.lasts].map((seconds) => deed.at(seconds).tips?.rider);
    expect(down).toEqual([down[0], down[0], down[0]]);
  });

  it("has nobody jump", () => {
    for (const bearer of ["front", "rear"] as const) {
      const steps = looks.map(({ stances }) => stances[bearer]);
      expect(apart(steps[0]!, TWO.places[bearer])).toBeLessThan(0.01);
      expect(Math.max(...steps.slice(1).map((step, index) => apart(step, steps[index]!)))).toBeLessThan(JUMP);
    }
  });
});

describe("the dead who are tipped into their grave", () => {
  const { deed, looks } = watch(TIPPED);

  it("are put down first, whereupon the one in front turns round to them, and both lift them face to face", () => {
    const standing = looks.findIndex(({ held }) => held === 0);
    const lifted = looks.findIndex(({ held }, index) => index > standing && held === 1);
    expect(standing).toBeGreaterThan(0);
    expect(lifted).toBeGreaterThan(standing);
    const { front, rear } = looks[lifted]!.stances;
    const middle = middleOf(TWO.places);
    for (const each of [front, rear]) expect(Math.abs(turnedBetween(each.turn, turnToward(each, middle)))).toBeLessThan(5);
    // Until then the front one had their back to them.
    expect(Math.abs(turnedBetween(looks[standing]!.stances.front.turn, front.turn))).toBeGreaterThan(170);
  });

  it("wait for their blessing over the grave, before they begin to slide", () => {
    expect(deed.waitsAfter).not.toBeNull();
    const waiting = deed.at(deed.waitsAfter!);
    expect(waiting.held).toBe(1);
    expect(waiting.over).toBeCloseTo(TIPPED.over);
    expect(waiting.tips?.rider.slid ?? 0).toBe(0);
  });

  it("slide off to the left, and have the stretcher thrown in after them", () => {
    const loose = looks.map(({ tips }) => tips?.rider.loose ?? 0);
    expect([loose[0], loose.at(-1), loose]).toEqual([0, 1, loose.toSorted((one, other) => one - other)]);
    expect(looks.at(-1)!.tips!.rider.aside).toBeGreaterThan(0);
    // The stretcher leaves their hands only once whoever lay on it is down there.
    const begins = deed.waitsAfter! / LOOK;
    expect(looks.filter(({ held, tips }, index) => index > begins && held < 1 && tips!.rider.loose < 1)).toEqual([]);
    expect(looks.at(-1)!.held).toBe(0);
    // Neither lies in the other's place: the stretcher ends on top of them.
    expect(looks.at(-1)!.sunk!).toBeLessThan(looks.at(-1)!.tips!.rider.sunk);
  });
});
