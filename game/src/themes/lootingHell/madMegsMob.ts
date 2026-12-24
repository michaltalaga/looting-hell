import type { WarbandType } from "../../domain/model/warband";
import { withEconomy } from "./economy";
import { warbandOf } from "./figures";
import madMegsMob from "./content/warbands/mad-megs-mob.json";

/** Bruegel's Dulle Griet and her mob: fearless, grasping, and good at starting riots. Its numbers are data, edited in the admin tool; its wages and start come from the economy file. */
export const MAD_MEGS_MOB: WarbandType = withEconomy(warbandOf(madMegsMob));
