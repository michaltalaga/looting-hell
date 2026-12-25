import type { StartingFighter, WarbandType } from "../model/warband";
import type { RandomSource } from "../ports/randomSource";

/** How a new band sets out: with whom, with how much gold, and with how much behind them. */
export interface BandStart {
  readonly id: string;
  readonly name: string;
  /** What it means, in a line. */
  readonly note: string;
  /** Those of the type's starting fighters who set out. */
  roster(type: WarbandType): readonly StartingFighter[];
  /** The gold on top of what a band of this type starts with. */
  extraFunds(type: WarbandType): number;
  /** The experience one of its fighters has by now. */
  experience(random: RandomSource): number;
}
