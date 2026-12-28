import type { BattleReportSource } from "../../src/domain/ports/battleReportSource.ts";
import type { RepeatableRandom } from "../../src/domain/ports/randomSource.ts";
import type { World, WorldWith } from "../play/world.ts";
import type { BattleMemory } from "./battleMemory.ts";
import { nameOf } from "./nameOf.ts";

/**
 * The same game, whose battles are fought once and remembered. No battle knows what anything costs, so with other prices the same
 * fights teach the player, and until what was bought makes a difference a campaign goes the same way too: a third to a half of all
 * the fighting, and all of it where nothing was changed. What comes of a study is the same to the last digit.
 */
export function remembering(worldWith: WorldWith, memory: BattleMemory): WorldWith {
  return (changes) => {
    const world = worldWith(changes);
    const field = nameOf(world.foughtWith);
    return { ...world, battles: (random) => remembered(world, memory, field, random) };
  };
}

function remembered(world: World, memory: BattleMemory, field: Promise<string>, random: RepeatableRandom): BattleReportSource {
  const battles = world.battles(random);
  return {
    async fight(roster, encounter) {
      // Whom the engine then finds to fight isn't in the name.
      if (!encounter) return battles.fight(roster);
      const name = await nameOf([await field, random.position, roster, encounter]);
      const known = await memory.recall(name);
      if (known) {
        random.position = known.dice;
        return known.report;
      }
      // How it went blow by blow is a hundred times as long as what came of it, and nobody here looks at it.
      const { course: _, ...report } = await battles.fight(roster, encounter);
      await memory.keep(name, { report, dice: random.position });
      return report;
    },
  };
}
