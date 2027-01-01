import type { WarbandType } from "../../domain/model/warband";
import { findRecruit } from "../../domain/model/warband";
import { rollBetween } from "../../domain/ports/randomSource";
import type { BandStart } from "../../domain/rules/bandStart";

/** The experience a fighter of an experienced band has: enough for one level more, or for both there are. */
const LEAST_EXPERIENCE = 12;
const MOST_EXPERIENCE = 32;

/** The band as its type says, every starting fighter, new to the trade and in camp already. */
export const READY_BAND: BandStart = {
  id: "ready",
  name: "Straight to camp",
  note: "The gate of Hell is taken already, and the band stands before it.",
  fightsFirst: false,
  campStands: false,
  roster: (type) => type.startingRoster,
  extraFunds: () => 0,
  experience: () => 0,
};

/** The same band before it has a camp: it begins with the fight for the gate of Hell. */
export const GATE_FIRST: BandStart = {
  ...READY_BAND,
  id: "gate",
  name: "Fight for the gate",
  note: "The band begins with the fight for the gate of Hell.",
  fightsFirst: true,
};

/** Whoever leads the band and nobody else, with the gold the others would have cost, so everyone is recruited in play. */
export const LEADER_ONLY: BandStart = {
  id: "leader",
  name: "Leader only",
  note: "Nobody but the leader, and the price of the rest in gold to recruit with.",
  fightsFirst: false,
  campStands: false,
  roster: leadersOf,
  extraFunds: (type) => type.startingRoster.filter((starter) => !leadersOf(type).includes(starter)).reduce((sum, { recruitId }) => sum + (findRecruit(type, recruitId)?.cost ?? 0), 0),
  experience: () => 0,
};

/** The ready band after many missions, each fighter a level or two up. */
export const EXPERIENCED_BAND: BandStart = {
  ...READY_BAND,
  id: "experienced",
  name: "Experienced band",
  note: "The starting fighters a level or two up in a camp with everybody in it, as after many missions.",
  campStands: true,
  experience: (random) => rollBetween(random, LEAST_EXPERIENCE, MOST_EXPERIENCE),
};

/** The ready band in a camp where everything may be built from the first day, to see any of it at once. */
export const GROWN_CAMP: BandStart = {
  ...READY_BAND,
  id: "grown",
  name: "Grown camp",
  note: "Everybody is in the camp already, and all of it may be built.",
  campStands: true,
};

/** Those any player has once they have a game already: whoever has fought for the gate may go straight to camp. */
export const LATER_STARTS: readonly BandStart[] = [GATE_FIRST, READY_BAND];

/** Every way a band may set out, the usual one first. */
export const BAND_STARTS: readonly BandStart[] = [GATE_FIRST, READY_BAND, GROWN_CAMP, LEADER_ONLY, EXPERIENCED_BAND];

/** The starting fighters who lead the band; in one without a leader, the first of them. */
function leadersOf(type: WarbandType): WarbandType["startingRoster"] {
  const leaders = type.startingRoster.filter(({ recruitId }) => findRecruit(type, recruitId)?.leads);
  return leaders.length > 0 ? leaders : type.startingRoster.slice(0, 1);
}
