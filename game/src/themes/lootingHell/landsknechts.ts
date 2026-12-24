import type { WarbandType } from "../../domain/model/warband";
import { withEconomy } from "./economy";
import { warbandOf } from "./figures";
import landsknechts from "./content/warbands/landsknechts.json";

/** A 16th-century mercenary company: disciplined, with halberds and early firearms. Its numbers are data, edited in the admin tool; its wages and start come from the economy file. */
export const LANDSKNECHTS: WarbandType = withEconomy(warbandOf(landsknechts));
