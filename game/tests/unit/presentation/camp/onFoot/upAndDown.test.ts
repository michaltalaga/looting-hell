import { describe, expect, it } from "vitest";
import type { Act, Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import { besideBed, getsInto, getsOutOf, goesDown, SIDES, standsUp } from "../../../../../src/presentation/camp/onFoot/upAndDown";
import type { Side } from "../../../../../src/presentation/camp/onFoot/upAndDown";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { POSES } from "../../../../../src/presentation/camp/road/poses";

const LOOKS = 60;
/** Farther than anybody gets from one look to the next, in metres and in how high they are. */
const JUMP = 0.05;
const BED = { x: 2, z: 5, turn: 30 };
/** A little off the bed's edge on one side of it. */
const beside = (side: Side) => {
  const edge = besideBed(BED, side);
  return { ...edge, x: edge.x + (edge.x - BED.x) * 0.3, z: edge.z + (edge.z - BED.z) * 0.3 };
};

/** How somebody is all through these acts. */
const through = (acts: readonly Act[]): readonly Stance[] => acts.flatMap(({ lasts, at }) => Array.from({ length: LOOKS + 1 }, (_, look) => at((lasts * look) / LOOKS)));
/** The largest step between two moments, over the ground and up or down. */
const jumps = (stances: readonly Stance[]) => Math.max(...stances.slice(1).map((stance, index) => apart(stance, stances[index]!) + Math.abs(stance.pose.raised - stances[index]!.pose.raised)));

describe("getting up and lying down", () => {
  it.each(SIDES)("gets out of bed to stand beside it, back to it, without a jump (side %i)", (side) => {
    const stances = through(getsOutOf(BED, side, beside(side)));
    expect(jumps(stances)).toBeLessThan(JUMP);
    expect(stances[0]).toMatchObject({ ...BED, pose: { raised: POSES.lie.raised } });
    const last = stances.at(-1)!;
    expect(last).toMatchObject(beside(side));
    expect(last.pose).toMatchObject({ raised: 0, holds: true, over: [{ clip: POSES.stand.clip, share: 1 }] });
    // One step ahead takes them further from the bed.
    const ahead = { x: last.x - Math.sin((last.turn * Math.PI) / 180), z: last.z - Math.cos((last.turn * Math.PI) / 180) };
    expect(apart(ahead, BED)).toBeGreaterThan(apart(last, BED));
  });

  it("gets into bed from where their walk ended, a little off", () => {
    const from = { ...besideBed(BED, 1), x: besideBed(BED, 1).x + 0.1 };
    const stances = through(getsInto(BED, 1, from));
    expect(stances[0]).toMatchObject({ x: from.x, z: from.z });
    expect(jumps(stances)).toBeLessThan(JUMP);
    expect(stances.at(-1)).toMatchObject({ x: BED.x, z: BED.z, pose: { raised: POSES.lie.raised } });
  });

  it("puts down what they hold on the way to a seat, and takes it up again on the way from it", () => {
    const seat: Stance = { x: 1, z: 1, turn: 90, pose: POSES.sit };
    const down = through([goesDown({ x: 1.1, z: 1, turn: 80 }, seat)]);
    const up = through([standsUp(seat, { x: 0.9, z: 1.2, turn: 90 })]);
    expect([down[0]!, down.at(-1)!, up[0]!, up.at(-1)!].map(({ pose }) => pose.holds)).toEqual([true, false, false, true]);
    for (const stances of [down, up]) expect(jumps(stances)).toBeLessThan(JUMP);
    expect(up.at(-1)).toMatchObject({ x: 0.9, z: 1.2, turn: 90 });
    expect(down.at(-1)).toMatchObject({ x: 1, z: 1, turn: 90, pose: { clip: "sit", over: [{ share: 0 }] } });
  });
});
