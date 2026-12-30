import type { StartingFighter } from "../src/domain/model/warband.ts";

/** Mad Meg's mob as it set out until 30 December 2026: its leader, two of one kind, and one each of three others. The tests play with it, so that who starts a new game may change without them. */
export const BAND_OF_SIX: readonly StartingFighter[] = [
  { recruitId: "leader", name: "Mother Geertruy" },
  { recruitId: "hag", name: "Old Trui" },
  { recruitId: "looter", name: "Kaat the Sack" },
  { recruitId: "brute", name: "Fat Mayken" },
  { recruitId: "rioter", name: "Neel Ladle" },
  { recruitId: "rioter", name: "Lijsbet Two-Pans" },
];
