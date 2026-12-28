import { missionsOffered, raidsOffered, upkeepBill, wagesDue } from "../../src/application/queries.ts";
import { billTotal } from "../../src/domain/rules/ruleset.ts";
import { expects } from "./practice.ts";
import type { Seat } from "./seat.ts";
import { priceOf, strengthOf } from "./worthOfFighters.ts";

/** Who goes on which mission, and what the band may expect of it. */
export interface Plan {
  readonly missionId: string;
  readonly fighterIds: readonly string[];
  /** How likely they are to win it, as far as the player knows. */
  readonly winning: number;
  /** The gold expected to be left of it once everybody is paid and the fallen are made up for, by the player's own weighing. */
  readonly worth: number;
  /** What is due to everybody at home and away once it is over. */
  readonly bill: number;
}

/** What it is worth to a band to have nobody to send: so little that anything that changes it is better. */
const STUCK = -10_000;

/** What the next mission is worth to the band at best. */
export function worthOfNext(seat: Seat): number {
  return bestPlan(seat)?.worth ?? STUCK;
}

/** The mission and the team that promise the most gold; none when nobody can go anywhere. */
export function bestPlan({ context, state, practice, style }: Seat): Plan | null {
  const ids = state.warband.fighters.map(({ id }) => id);
  const pay = (sent: readonly string[]) => new Map(wagesDue(context, state, sent).map(({ fighterId, amount }) => [fighterId, amount]));
  const [away, atHome] = [pay(ids), pay([])];
  const fit = state.warband.fighters
    .filter((fighter) => context.ruleset.muster.isEligible(fighter))
    .map((fighter) => ({
      id: fighter.id,
      strength: strengthOf(context, state, fighter, practice),
      pay: (away.get(fighter.id) ?? 0) - (atHome.get(fighter.id) ?? 0),
      loss: priceOf(context, state, fighter) * practice.fallCost * style.risk,
    }));
  if (fit.length === 0) return null;
  const keep = billTotal(upkeepBill(context, state, []));
  const open = [...missionsOffered(context, state), ...raidsOffered(context, state)].filter((mission) => context.missions.barTo(mission, state.warband, state.home) === null);
  const plans = open.map(({ id: missionId }) => {
    let best: { readonly fighterIds: readonly string[]; readonly winning: number; readonly worth: number } = { fighterIds: [], winning: 0, worth: -Infinity };
    let team = { fighterIds: [] as readonly string[], strength: 0, pay: 0, loss: 0 };
    // One after another, always whoever does the most for the team; then the best of all the teams on the way is taken, as a few too many may be better than too few.
    for (let left = fit; left.length > 0; left = left.filter(({ id }) => !team.fighterIds.includes(id))) {
      const [next] = left
        .map(({ id, strength, pay: due, loss }) => ({ fighterIds: [...team.fighterIds, id], strength: team.strength + strength, pay: team.pay + due, loss: team.loss + loss }))
        .map((larger) => ({ larger, ...promiseOf(larger) }))
        .toSorted((one, other) => other.worth - one.worth);
      if (!next) break;
      team = next.larger;
      if (next.worth > best.worth) best = { fighterIds: team.fighterIds, winning: next.winning, worth: next.worth };
    }
    return { missionId, ...best };

    function promiseOf({ strength, pay: due, loss }: { readonly strength: number; readonly pay: number; readonly loss: number }) {
      const { winning, take, falling } = expects(practice, missionId, strength);
      return { winning, worth: take - keep - due - falling * loss };
    }
  });
  const [best] = plans.toSorted((one, other) => other.worth - one.worth);
  return best ? { ...best, bill: billTotal(upkeepBill(context, state, best.fighterIds)) } : null;
}
