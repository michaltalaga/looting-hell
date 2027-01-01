import { describe, expect, it } from "vitest";
import { Carrying } from "../../../../../src/presentation/camp/onFoot/carrying";
import type { Route } from "../../../../../src/presentation/camp/onFoot/carrying";
import { movesOf } from "../../../../../src/presentation/camp/onFoot/carrying/moves";
import type { Stance } from "../../../../../src/presentation/camp/onFoot/performer";
import { RoundedWay } from "../../../../../src/presentation/camp/onFoot/roundedWay";
import { BY_ROPES } from "../../../../../src/presentation/camp/onFoot/settingDown/byRopes";
import { ON_THE_GROUND } from "../../../../../src/presentation/camp/onFoot/settingDown/onTheGround";
import { APART, LIES, waitingOn } from "../../../../../src/presentation/camp/onFoot/stretcher";
import { apart } from "../../../../../src/presentation/camp/onFoot/wayRound";
import { turnedBetween, turnToward } from "../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../src/presentation/camp/road/poses";
import { glidesOn } from "../../../support/glides";
import { repeatUntil } from "../../../support/repeatUntil";

const LOOK = 0.05;
/** Farther than anybody gets from one look to the next, in metres. */
const JUMP = 0.12;
/** The one behind gets no further than this in a fifth of a second round a bend as sharp as there are any, in metres. */
const MOST_IN_A_FIFTH = 0.5;
/** Whoever looks further beside the line they walk than this, as a sine, walks sideways. */
const SIDEWAYS = 0.35;
const STEPS = { front: { stride: 1.4, settles: 0.2, goes: glidesOn }, rear: { stride: 1.2, settles: 0.6, goes: glidesOn } };
const WAY = new RoundedWay([{ x: 0, z: 20 }, { x: 0, z: 0 }, { x: 8, z: 0 }], 2);
const route = (more: Partial<Route> = {}): Route => ({ way: WAY, from: APART, waitsAt: null, aside: 0, setDown: ON_THE_GROUND, takesUp: false, levelFrom: 0, ...more });
const carry = (isDead: boolean, more?: Partial<Route>) => new Carrying({ id: "c", isDead }, { front: "f", rear: "r" }, route(more), STEPS);

interface Look {
  readonly front: Stance;
  readonly rear: Stance;
  readonly carried: Stance;
  readonly litter: Carrying["litter"];
  readonly isDown: boolean;
}
function watch(carrying: Carrying, seconds = 60): readonly Look[] {
  return Array.from({ length: seconds / LOOK }, () => {
    carrying.pass(LOOK);
    return { front: carrying.stanceOf("f")!, rear: carrying.stanceOf("r")!, carried: carrying.stanceOf("c")!, litter: carrying.litter, isDown: carrying.isDown };
  });
}
const jumps = (places: readonly { readonly x: number; readonly z: number }[]) => Math.max(...places.slice(1).map((place, index) => apart(place, places[index]!)));

describe("two who carry somebody on a stretcher", () => {
  it("go one after the other at one pace, the stretcher between them and whoever they carry on it, and nobody jumps", () => {
    const looks = watch(carry(false));
    for (const { front, rear, carried, litter } of looks) {
      expect(apart(front, rear)).toBeCloseTo(APART, 1);
      expect(Math.abs(apart(litter.at, front) + apart(litter.at, rear) - APART)).toBeLessThan(0.02);
      expect(apart(carried, litter.at)).toBeCloseTo(LIES.aside);
    }
    for (const who of ["front", "rear", "carried"] as const) expect(jumps(looks.map((look) => look[who]))).toBeLessThan(JUMP);
  });

  it("go so slowly round a sharp bend that the one behind walks round it too, and isn't there at once", () => {
    // As before a bed that they pass before they come to its foot.
    const SHARP = new RoundedWay([{ x: 0, z: 12 }, { x: 0, z: 0 }, { x: 2, z: 7 }], 1.8);
    const FIFTH = 0.2 / LOOK;
    const behind = watch(carry(false, { way: SHARP })).map(({ rear }) => rear);
    const goes = behind.slice(FIFTH).map((at, before) => apart(at, behind[before]!));
    expect(Math.max(...goes)).toBeLessThan(MOST_IN_A_FIFTH);
  });

  it("take steps as long as their legs are, and have both feet under them where they stop", () => {
    const { walking } = movesOf("front");
    const walked = watch(carry(false)).map(({ front }) => front.pose).filter(({ clip }) => clip === walking);
    const rounds = walked.slice(1).reduce((sum, { at }, index) => sum + ((at! - walked[index]!.at! + 1.5) % 1) - 0.5, 0);
    expect((WAY.long - APART) / rounds).toBeGreaterThan(STEPS.front.stride * 0.95);
    expect((WAY.long - APART) / rounds).toBeLessThan(STEPS.front.stride * 1.05);
    expect((((walked.at(-1)!.at! - STEPS.front.settles) * 2) % 1 + 1.5) % 1 - 0.5).toBeCloseTo(0, 1);
  });

  it("swing round a bend that doubles back at a walk, whoever is behind looking where they go and taking a step for every bit of the long way that is for them", () => {
    const way = new RoundedWay([{ x: 0, z: 10 }, { x: 0, z: 0 }, { x: 0.5, z: 0 }, { x: 0.5, z: 10 }], 2);
    const { walking } = movesOf("rear");
    const rears = watch(carry(false, { way })).map(({ rear }) => rear).filter(({ pose }) => pose.clip === walking);
    expect(jumps(rears)).toBeLessThan(JUMP);
    const [first, last] = [rears[0]!, rears.at(-1)!];
    expect(apart(first, last)).toBeLessThan(way.long / 4);
    const gone = rears.slice(1).reduce((sum, at, index) => sum + apart(at, rears[index]!), 0);
    expect(gone).toBeGreaterThan(way.long - APART);
    // Forward or back, they look along the line they walk, but for a step as they turn from one to the other.
    const sideways = rears.slice(1).filter((at, index) => Math.abs(Math.sin((turnedBetween(turnToward(rears[index]!, at), at.turn) * Math.PI) / 180)) > SIDEWAYS);
    expect(sideways.length * jumps(rears)).toBeLessThan(STEPS.rear.stride);
    const steps = rears.slice(1).map(({ pose }, index) => ((pose.at! - rears[index]!.pose.at! + 1.5) % 1) - 0.5);
    expect(gone / steps.reduce((sum, step) => sum + Math.abs(step), 0)).toBeCloseTo(STEPS.rear.stride, 1);
  });

  it("say ahead where they will be, up to where they wait and then to where they are done", () => {
    const LOOKS = 10;
    const carrying = carry(true, { waitsAt: 14, aside: 0.9, setDown: BY_ROPES });
    const soFar = carrying.ahead();
    const [front, rear] = [soFar[0]!, soFar.at(-1)!].map((track) => track.at(-1)!);
    watch(carrying, 40);
    expect(apart(carrying.stanceOf("f")!, front!)).toBeLessThan(0.05);
    expect(apart(carrying.stanceOf("r")!, rear!)).toBeLessThan(0.05);
    carrying.letThrough();
    const [ahead] = carrying.ahead();
    const walked = watch(carrying, ahead!.length / LOOKS).filter((_, look) => look % (1 / LOOK / LOOKS) === 0).map(({ front: at }) => at);
    carrying.pass(1 / LOOKS);
    expect(carrying.isOver).toBe(true);
    expect(Math.max(...walked.map((at, look) => apart(at, ahead![look]!)))).toBeLessThan(0.95);
    expect(apart(walked.at(-1)!, ahead!.at(-1)!)).toBeLessThan(0.05);
  });

  it("set the wounded down at the way's end, whoever is hurt lying still there while the two get up", () => {
    const carrying = carry(false);
    const looks = watch(carrying);
    const last = looks.at(-1)!;
    expect(carrying.isOver).toBe(true);
    expect(last.litter).toMatchObject({ carries: null, held: 0, sunk: 0 });
    expect(last.front.x).toBeCloseTo(8, 1);
    expect(last.carried.pose.clip).toBe("lie");
    // Their hands are at their sides, with nothing in them yet.
    for (const { pose } of [last.front, last.rear]) expect(pose).toMatchObject({ clip: POSES.stand.clip, holds: false });
    const down = looks.filter(({ isDown }) => isDown);
    expect(jumps(down.map(({ carried }) => carried))).toBe(0);
    const heights = looks.map(({ carried }) => carried.pose.raised);
    expect(heights[0]).toBeGreaterThan(heights.at(-1)! + 0.3);
  });

  it("take it up from the ground where somebody lies there, and stand with it until they are told to go", () => {
    const carrying = carry(true, { takesUp: true });
    const { lies, litter } = waitingOn({ id: "c", isDead: true }, { front: "f", rear: "r" }, { front: carrying.stanceOf("f")!, rear: carrying.stanceOf("r")! });
    expect([carrying.stanceOf("c"), carrying.litter]).toEqual([lies, litter]);
    const looks = watch(carrying, 6);
    for (const who of ["front", "rear", "carried"] as const) expect(jumps(looks.map((look) => look[who]))).toBe(0);
    const held = looks.map((look) => look.litter.held);
    expect([held[0], held.at(-1), held.toSorted((one, other) => one - other)]).toEqual([0, 1, held]);
    // They are bent right down when it leaves the ground.
    const { lowering, standing } = movesOf("front");
    expect(looks[held.findIndex((share) => share > 0)]!.front.pose).toMatchObject({ clip: lowering });
    expect(looks[held.findIndex((share) => share > 0)]!.front.pose.at).toBeGreaterThan(0.8);
    expect([looks.at(-1)!.front.pose.clip, carrying.isStopped, carrying.gone]).toEqual([standing, true, 0]);
    carrying.goAt(1);
    watch(carrying);
    expect(carrying.isOver).toBe(true);
  });

  it("wait where they are to until they are let through", () => {
    const carrying = carry(true, { waitsAt: 10 });
    const waiting = watch(carrying, 30).at(-1)!;
    expect(carrying.gone).toBeCloseTo(10 - APART, 1);
    expect(waiting.front.pose.clip).toBe(movesOf("front").standing);
    carrying.letThrough();
    watch(carrying);
    expect(carrying.isOver).toBe(true);
  });

  it("stop within a step for whoever crosses their way, and then go on", () => {
    const carrying = carry(false);
    watch(carrying, 5);
    expect(carrying.stands).toEqual([]);
    carrying.giveWay();
    const [willStand] = carrying.stands;
    // Whoever comes behind them goes by where they stop, not by how they would go on.
    const [stops, goesOn] = [carrying.ahead(40)[0]!.at(-1)!, carrying.ahead(40, { yields: false })[0]!.at(-1)!];
    const looks = watch(carrying, 4);
    const stood = looks.at(-1)!;
    expect(apart(looks[0]!.front, stood.front)).toBeLessThan(1);
    expect(jumps(looks.slice(looks.length / 2).map(({ front }) => front))).toBe(0);
    expect(stood.front.pose.clip).toBe(movesOf("front").standing);
    expect(carrying.stands).toMatchObject([{ to: { x: stood.front.x, z: stood.front.z } }]);
    expect(apart(willStand!.to, stood.front)).toBeLessThan(0.05);
    expect(apart(stops, stood.front)).toBeLessThan(0.05);
    expect(apart(goesOn, stood.front)).toBeGreaterThan(2);
    carrying.goAt(1);
    watch(carrying);
    expect(carrying.isOver).toBe(true);
  });

  it("go slower behind somebody, and as fast as usual again after that, both by and by, as they say ahead", () => {
    const carrying = carry(false);
    const speeds = (looks: readonly Look[]) => looks.slice(1).map(({ front }, index) => apart(front, looks[index]!.front) / LOOK);
    const usual = speeds(watch(carrying, 5)).at(-1)!;
    const wouldBeAt = carrying.ahead(40, { pace: 0.5 })[0]!.at(-1)!;
    carrying.goAt(0.5);
    const slower = watch(carrying, 3.9);
    expect(apart(slower.at(-1)!.front, wouldBeAt)).toBeLessThan(0.1);
    expect([carrying.pace, carrying.isYielding, carrying.stands]).toEqual([0.5, false, []]);
    expect(speeds(slower).at(-1)! / usual).toBeCloseTo(0.5, 1);
    carrying.goAt(1);
    const quicker = watch(carrying, 3);
    expect(speeds(quicker).at(-1)! / usual).toBeCloseTo(1, 1);
    const all = speeds([...slower, ...quicker]);
    expect(Math.max(...all.slice(1).map((speed, index) => Math.abs(speed - all[index]!)))).toBeLessThan(0.15);
    expect(slower.every(({ front }) => front.pose.clip === movesOf("front").walking)).toBe(true);
  });

  it("say where they stop for somebody and where they wait after that, so that nobody goes round the one through the other", () => {
    const carrying = carry(true, { waitsAt: 10 });
    const at = (along: number) => expect.objectContaining({ x: expect.closeTo(carrying.soFar!.way.at(along).x, 1), z: expect.closeTo(carrying.soFar!.way.at(along).z, 1) });
    watch(carrying, 3);
    expect(carrying.stands).toMatchObject([{ to: at(10) }]);
    carrying.giveWay();
    watch(carrying, 3);
    expect(carrying.stands).toMatchObject([{ to: at(carrying.soFar!.along) }, { to: at(10) }]);
    carrying.goAt(1);
    watch(carrying, 30);
    carrying.giveWay();
    expect(carrying.stands).toMatchObject([{ to: at(10) }]);
  });

  it("go on by another way from where they have stopped, without a jump, and wait on that where they are to", () => {
    const carrying = carry(true, { waitsAt: 22 });
    watch(carrying, 5);
    expect(carrying.isStopped).toBe(false);
    carrying.giveWay();
    watch(carrying, 3);
    expect(carrying.isStopped).toBe(true);
    const { way, along } = carrying.soFar!;
    const other = way.turnedOff(along, [{ x: 0, z: 4 }, { x: -9, z: 4 }], 2);
    const stood = carrying.stanceOf("f")!;
    carrying.turnTo(route({ way: other, waitsAt: along + 6 }));
    expect(apart(carrying.stanceOf("f")!, stood)).toBeLessThan(0.01);
    carrying.goAt(1);
    const looks = watch(carrying, 30);
    expect(jumps([stood, ...looks.map(({ front }) => front)])).toBeLessThan(JUMP);
    expect(apart(looks.at(-1)!.front, other.at(along + 6))).toBeLessThan(0.05);
    carrying.letThrough();
    expect(apart(watch(carrying).at(-1)!.front, { x: -9, z: 4 })).toBeLessThan(0.05);
    expect(carrying.soFar).toBeNull();
  });

  it("step aside over a grave and let the dead down into it", () => {
    const carrying = carry(true, { aside: 0.9, setDown: BY_ROPES });
    repeatUntil(() => carrying.isThere, () => carrying.pass(LOOK));
    // Whoever comes to stand by them finds out where they are going to be.
    const [willStand] = carrying.stands;
    const looks = watch(carrying);
    const last = looks.at(-1)!;
    expect(apart(willStand!.to, last.front)).toBeLessThan(0.01);
    expect(apart(willStand!.from, last.rear)).toBeLessThan(0.01);
    // Facing right, their left is away from the viewer.
    expect(last.front.z).toBeCloseTo(0.9, 1);
    expect(last.litter.carries).toBe("c");
    expect(last.litter.sunk).toBeGreaterThan(0.5);
    expect(looks.find(({ litter }) => litter.sunk > 0)!.litter.held).toBe(0);
    expect(jumps(looks.map(({ front }) => front))).toBeLessThan(JUMP);
  });
});
