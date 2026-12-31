import { describe, expect, it } from "vitest";
import { roundRoom } from "../../../../../../src/presentation/battle/room/room";
import type { Act, Stance } from "../../../../../../src/presentation/camp/onFoot/performer";
import { AT_ITS_FIND, atItsPaws } from "../../../../../../src/presentation/camp/onFoot/postures/atItsFind";
import { isRearedUp, ON_ITS_HIND_LEGS } from "../../../../../../src/presentation/camp/onFoot/postures/onItsHindLegs";
import type { Around, Posture } from "../../../../../../src/presentation/camp/onFoot/postures/posture";
import { postureOf } from "../../../../../../src/presentation/camp/onFoot/postures/postures";
import { roomThere, STROLL } from "../../../../../../src/presentation/camp/onFoot/rooms";
import { standing } from "../../../../../../src/presentation/camp/onFoot/walking";
import { apart } from "../../../../../../src/presentation/camp/onFoot/wayRound";
import type { Doing } from "../../../../../../src/presentation/camp/road/gathering";
import { besideOf } from "../../../../../../src/presentation/camp/road/ground";
import { POSES } from "../../../../../../src/presentation/camp/road/poses";

const HERE = { x: 2, z: 5, turn: 30 };
const FAR_OFF = { x: 12, z: 5 };
const LOOKS = 40;
const DOG = roundRoom(0.6, 0.8);
/** What it goes about with in its mouth. */
const HAM = "ham";
const around = (inMouth?: string, ...taken: Around["taken"]): Around => ({ room: DOG, walking: DOG, taken, gait: { ...STROLL, stands: { ...STROLL.stands, ...(inMouth !== undefined && { inMouth }) } } });
const doing = (what: Doing): Stance => standing(HERE, POSES[what]);
const through = (acts: readonly Act[]): readonly Stance[] => acts.flatMap(({ lasts, at }) => Array.from({ length: LOOKS + 1 }, (_, look) => at((lasts * look) / LOOKS)));
/** Something so near before it, on all fours, that it can't turn there. */
const counterBefore = (posture: Posture, what: Doing) => roomThere(roundRoom(0.1, 1), besideOf(posture.getsUp(doing(what), FAR_OFF, around())[0]!.by, { x: 0, out: 0.6, turn: 0 }));
const POSTURES: readonly (readonly [string, Posture, Doing])[] = [["lies at what it brought", AT_ITS_FIND, "gnaw"], ["is up on its hind legs", ON_ITS_HIND_LEGS, "steal"]];

describe.each(POSTURES)("a dog that %s", (_, posture, what) => {
  it("is told by what it does", () => {
    expect(postureOf(POSES[what])).toBe(posture);
  });

  it("backs off first as it gets away from there, some steps as long as it is itself, and turns on the spot only as another way, with nothing before it", () => {
    const [likeliest, ...others] = posture.getsUp(doing(what), FAR_OFF, around());
    expect(likeliest!.stepsBack).toBeGreaterThan(0);
    expect(others.some(({ stepsBack }) => stepsBack === undefined)).toBe(true);
    const ups = posture.getsUp(doing(what), FAR_OFF, around(undefined, counterBefore(posture, what)));
    expect(ups.every(({ stepsBack = 0 }) => stepsBack > 0)).toBe(true);
    expect(Math.max(...ups.map(({ stepsBack = 0 }) => stepsBack))).toBeGreaterThan(1);
    for (const { by } of ups) expect(by.turn).toBe(HERE.turn);
  });

  it("may turn as far behind there before it steps up to it", () => {
    const downs = posture.goesDown(doing(what), FAR_OFF, around(undefined, counterBefore(posture, what)));
    const [right] = downs;
    const stepsUp = downs.filter(({ stepsUpTo }) => stepsUpTo);
    expect(Math.max(...stepsUp.map(({ by, stepsUpTo }) => apart(by, stepsUpTo!)))).toBeGreaterThan(1);
    for (const { stepsUpTo } of stepsUp) expect(apart(stepsUpTo!, right!.by)).toBeCloseTo(0);
  });

  it("is so in the end where its place is, from wherever its steps brought it", () => {
    const [{ by, acts }] = posture.goesDown(doing(what), FAR_OFF, around()) as [ReturnType<Posture["goesDown"]>[number]];
    const last = through(acts({ ...by, x: by.x + 0.05 })).at(-1)!;
    expect(apart(last, HERE)).toBeCloseTo(0);
    expect(posture.isShownBy(last.pose)).toBe(true);
  });
});

describe("what a dog has in its mouth", () => {
  it("is there from the moment it lets itself down from where it took it", () => {
    const [{ acts }] = ON_ITS_HIND_LEGS.getsUp(doing("steal"), FAR_OFF, around(HAM)) as [ReturnType<Posture["getsUp"]>[number]];
    const all = through(acts);
    expect(isRearedUp(all[0]!.pose)).toBe(true);
    expect(all.at(-1)!.pose.over?.at(-1)).toMatchObject({ clip: POSES.stand.clip, share: 1 });
    expect(all.every(({ pose: { inMouth } }) => inMouth === HAM)).toBe(true);
  });

  it("is laid down before its paws, and is gone from its mouth once it lies there", () => {
    const [{ by, acts }] = AT_ITS_FIND.goesDown(doing("gnaw"), FAR_OFF, around(HAM)) as [ReturnType<Posture["goesDown"]>[number]];
    const all = through(acts(by));
    const letsGo = all.findIndex(({ setUp }) => setUp);
    expect(letsGo).toBeGreaterThan(0);
    expect(all.slice(0, letsGo).every(({ pose: { inMouth } }) => inMouth === HAM)).toBe(true);
    for (const { setUp } of all) if (setUp) expect(apart(setUp, atItsPaws(HERE))).toBeCloseTo(0);
    expect(Math.max(...all.map(({ setUp }) => setUp?.share ?? 0))).toBe(1);
    const lying = all.findIndex((stance) => stance.pose.inMouth === undefined);
    expect(lying).toBeGreaterThan(letsGo);
    expect(all.slice(lying).every(({ pose: { inMouth } }) => inMouth === undefined)).toBe(true);
  });
});
