import { describe, expect, it } from "vitest";
import type { Stop } from "../../../../src/presentation/camp/road/gathering";
import { goesStealing, staysAway } from "../../../../src/presentation/camp/road/goesStealing";
import type { Theft } from "../../../../src/presentation/camp/road/goesStealing";
import { find } from "./campFixtures";

const DOZES: Stop = { x: 1, z: 1, turn: 0, doing: "doze" };
const SNIFFS: Stop = { x: 2, z: 1, turn: 0, doing: "sniff" };
const THIEF = { id: "stray", ...DOZES, round: [SNIFFS] };
const TABLE: Stop = { x: 5, z: 0, turn: 90, doing: "steal" };
const PLACES = [{ x: 0, z: 0, turn: 0 }, { x: 2, z: 0, turn: 0 }];
const theft = (about: Partial<Theft> = {}): Theft => ({ atHome: "gnaw", places: PLACES, next: find("boot"), nextPlace: 0, lying: [], source: TABLE, ...about });

describe("what a thief does", () => {
  it("is to go for a thing, carry it to a free place at home and be at it there, and then what they do anyway", () => {
    const { round, ...first } = goesStealing(THIEF, theft({ nextPlace: 1, lying: [{ find: find("horn"), place: 0 }] }));
    expect(first).toMatchObject({ id: "stray", ...TABLE });
    expect(round!.map(({ doing }) => doing)).toEqual(["gnaw", "gnaw", "doze", "sniff"]);
    expect(round![0]).toMatchObject({ ...PLACES[1], brings: "boot" });
    expect(round![1]).toMatchObject(PLACES[0]!);
    expect(round![1]).not.toHaveProperty("brings");
  });

  it("is what they do anyway where there is nothing to be had, or no way to it", () => {
    for (const nothing of [theft({ next: null, source: null }), theft({ source: null })]) expect(goesStealing(THIEF, nothing)).toEqual(THIEF);
  });
});

describe("whoever has something to do where a thief is to be alone", () => {
  const PRAYS: Stop = { x: 5, z: 1, turn: 0, doing: "pray" };
  const GRAVE = { x: 5, z: 0, turn: 0 };

  it("does only what they do elsewhere, be it the first of what they do or a later one", () => {
    expect(staysAway({ id: "priest", ...PRAYS, round: [SNIFFS, DOZES] }, GRAVE, true)).toEqual({ id: "priest", ...SNIFFS, round: [DOZES] });
    expect(staysAway({ id: "priest", ...DOZES, round: [PRAYS, SNIFFS], whenAsked: [PRAYS] }, GRAVE, true)).toEqual({ id: "priest", ...DOZES, round: [SNIFFS], whenAsked: [PRAYS] });
  });

  it("goes on as ever with nothing to do there, or nothing anywhere else", () => {
    for (const as of [{ id: "smith", ...DOZES, round: [SNIFFS] }, { id: "smith", ...DOZES }, { id: "priest", ...PRAYS }]) expect(staysAway(as, GRAVE, true)).toEqual(as);
  });

  it("goes on right beside a thief who need not be alone, but not where they back off from what they rob", () => {
    const [beside, behind]: readonly Stop[] = [{ ...TABLE, z: TABLE.z + 1.5, doing: "rummage" }, { ...TABLE, x: TABLE.x - 1.5, doing: "talk" }];
    expect(staysAway({ id: "keeper", ...behind!, round: [beside!] }, TABLE, false)).toEqual({ id: "keeper", ...beside!, round: [] });
  });
});
