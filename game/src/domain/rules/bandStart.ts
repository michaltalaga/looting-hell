import type { StartingFighter, WarbandType } from "../model/warband";
import type { RandomSource } from "../ports/randomSource";

/** How a new band sets out: with whom, with how much gold, and with how much behind them. */
export interface BandStart {
  readonly id: string;
  readonly name: string;
  /** What it means, in a line. */
  readonly note: string;
  /** Whether it has to fight for the place of its camp first: the theme's opening fight, with all of them. Otherwise it is in camp from the beginning. */
  readonly fightsFirst: boolean;
  /** Whether its camp has grown already, with everybody in it who would turn up in time; otherwise it grows from its first day, if it does. */
  readonly campStands: boolean;
  /** Those of the type's starting fighters who set out. */
  roster(type: WarbandType): readonly StartingFighter[];
  /** The gold on top of what a band of this type starts with. */
  extraFunds(type: WarbandType): number;
  /** The experience one of its fighters has by now. */
  experience(random: RandomSource): number;
}
