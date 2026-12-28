import { beforeEach, describe, expect, it } from "vitest";
import type { CampPictures } from "../../../../../src/presentation/camp/campScene";
import { asOne } from "../../../../../src/presentation/camp/pictures/asOne";
import type { PictureRoom } from "../../../../../src/presentation/ui/piece";
import { LOOK, PICTURES, placeFor, settle, whoIsIn } from "../campFixtures";

/** Has the picture of one of them come. */
let come: Map<string, (picture: string | null) => void>;
/** Whose picture was handed on, in that order. */
let shown: string[];
const slow: CampPictures = { ...PICTURES, fighter: (_look, likeness) => new Promise((resolve) => come.set(whoIsIn(likeness), resolve)) };

/** Asks for somebody's picture for a place, and notes when it is handed on. */
const ask = (pictures: CampPictures, recruitId: string, room: PictureRoom) => void pictures.fighter(LOOK, { recruitId }, false, room).then((picture) => shown.push(`${recruitId}: ${picture}`));
const comes = async (recruitId: string, picture: string | null = `${recruitId}.png`) => {
  come.get(recruitId)?.(picture);
  await settle();
};

beforeEach(() => {
  come = new Map();
  shown = [];
});

describe("the pictures of one card", () => {
  it("come together, once the last of them is there, one that can't be had among them", async () => {
    const card = asOne(slow);
    for (const recruitId of ["rioter", "hag", "ghost"]) ask(card, recruitId, placeFor());
    await comes("hag");
    await comes("ghost", null);
    expect(shown).toEqual([]);
    await comes("rioter");
    expect(shown.toSorted()).toEqual(["ghost: null", "hag: hag.png", "rioter: rioter.png"]);
  });

  it("don't wait for a place that is gone or can't be seen, nor for another card", async () => {
    const card = asOne(slow);
    let isThere = true;
    ask(card, "rioter", placeFor());
    ask(card, "hag", placeFor(() => isThere));
    ask(card, "brute", { ...placeFor(), sizeNow: () => null });
    ask(asOne(slow), "looter", placeFor());
    isThere = false;
    await comes("rioter");
    expect(shown).toEqual(["rioter: rioter.png"]);
  });

  it("come all the same where one fails", async () => {
    let fail: (reason: Error) => void = () => undefined;
    const card = asOne({ ...slow, weapon: () => new Promise((_, reject) => (fail = reject)) });
    ask(card, "rioter", placeFor());
    const weapon = card.weapon(LOOK, "ladle", placeFor());
    await comes("rioter");
    expect(shown).toEqual([]);
    fail(new Error("no such model"));
    await expect(weapon).rejects.toThrow(Error);
    expect(shown).toEqual(["rioter: rioter.png"]);
  });
});
