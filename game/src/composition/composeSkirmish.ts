import { battlefieldProblems } from "../application/battle/battlefieldCheck";
import type { BattleSessionEvent } from "../application/battle/battleSession";
import { Skirmish } from "../application/battle/skirmish";
import type { SkirmishView } from "../application/battle/skirmishView";
import type { Theme } from "../domain/model/theme";
import type { RandomSource } from "../domain/ports/randomSource";
import { SimpleEventBus } from "../infrastructure/events/simpleEventBus";
import { FreeSpace } from "../rules/battle/freeSpace";
import { RealTimeFlow } from "../rules/battle/realTimeFlow";
import { SimpleAi } from "../rules/battle/simpleAi";
import { StandardBattleRules } from "../rules/battle/standardBattleRules";
import { chase } from "../rules/battle/steps/chase";
import { declareWinner } from "../rules/battle/steps/declareWinner";
import { keepApart } from "../rules/battle/steps/keepApart";
import { strike } from "../rules/battle/steps/strike";
import { walk } from "../rules/battle/steps/walk";
import { LayoutBoardGenerator } from "../rules/battlefield/layoutBoardGenerator";
import { CAVE_LAYOUT, OPEN_LAYOUT, STREET_LAYOUT } from "../rules/battlefield/layouts";
import { clusters, edges, rows, scatter } from "../rules/battlefield/placements";
import { standardRuleset } from "../rules/standard/standardRuleset";
import { LOOTING_HELL } from "../themes/lootingHell/lootingHellTheme";

/** The board layouts terrain types may name. */
const LAYOUTS = { open: OPEN_LAYOUT, street: STREET_LAYOUT, cave: CAVE_LAYOUT };
/** The ways of placing props terrain types may name. */
const PLACEMENTS = { scatter, rows, edges, clusters };
/** What happens, in order, each time a real-time battle moves on. */
const REAL_TIME_STEPS = [chase, walk, keepApart, strike, declareWinner];

/** What only the host can give a skirmish: where its panels go, and where randomness comes from. */
export interface SkirmishHost {
  readonly view: SkirmishView;
  /** The battle's dice. */
  readonly random: RandomSource;
  /** Dice for making a board from its seed. */
  readonly randomFor: (seed: number) => RandomSource;
  /** Defaults to the looting Hell theme. */
  readonly theme?: Theme;
}

/**
 * The skirmish's composition root: the one place that picks the space, the flow and its steps,
 * the rules, the board's layouts and placements, and who plays the computer.
 */
export function composeSkirmish(host: SkirmishHost): Skirmish {
  const theme = host.theme ?? LOOTING_HELL;
  const battlefield = theme.battlefield;
  if (!battlefield || battlefield.terrains.length === 0) throw new Error(`Theme "${theme.id}" has no terrain types`);
  const problems = battlefieldProblems(battlefield, new Set(Object.keys(LAYOUTS)), new Set(Object.keys(PLACEMENTS)));
  if (problems.length > 0) throw new Error(`Theme "${theme.id}" has a broken battlefield:\n${problems.join("\n")}`);
  return new Skirmish({
    content: { ...battlefield, warbandTypes: theme.warbandTypes, stats: standardRuleset().stats, parts: theme.parts ?? [] },
    generator: new LayoutBoardGenerator(LAYOUTS, PLACEMENTS),
    spaceFor: (board) => new FreeSpace(board),
    flow: new RealTimeFlow(REAL_TIME_STEPS),
    rules: new StandardBattleRules(),
    bus: new SimpleEventBus<BattleSessionEvent>(),
    random: host.random,
    randomFor: host.randomFor,
    computer: () => new SimpleAi(),
    view: host.view,
  });
}
