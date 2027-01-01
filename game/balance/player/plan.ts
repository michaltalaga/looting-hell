import { missionsOffered, raidsOffered, upkeepBill, wagesDue } from "../../src/application/queries.ts";
import type { MissionDefinition } from "../../src/domain/model/mission.ts";
import { billTotal } from "../../src/domain/rules/ruleset.ts";
import { helpsTheCamp } from "./forTheCamp.ts";
import { expects } from "./practice.ts";
import type { Seat } from "./seat.ts";
import { leadsTo } from "./wayDown.ts";
import { priceOf, strengthOf } from "./worthOfFighters.ts";

/** Who goes on which mission, and what the band may expect of it. */
export interface Plan {
  readonly missionId: string;
  readonly fighterIds: readonly string[];
  /** How likely they are to win it, as far as the player knows. */
  readonly winning: number;
  /** The gold expected to be left of it once everybody is paid and the fallen are made up for, by the player's own weighing. */
  readonly worth: number;
  /** The same, and what else winning it is good for: what it leads to, and what the camp waits for from there. */
  readonly promise: number;
  /** What is due to everybody at home and away once it is over. */
  readonly bill: number;
}

type Promised = Omit<Plan, "bill" | "promise">;
/** The best that somebody can send on a mission, where winning it is worth so much besides its gold. */
type Planner = (missionId: string, besides?: number) => Promised;

/** What it is worth to a band to have nobody to send: so little that anything that changes it is better. */
const STUCK = -10_000;

/** The gold that the next mission is worth to the band at best. */
export function worthOfNext(seat: Seat): number {
  const plan = plannerOf(seat);
  return plan ? mostGold(offeredTo(seat).map(({ id }) => plan(id))) : STUCK;
}

/** The mission and the team that promise the most, gold and what the mission leads to taken together; none when nobody can go anywhere. */
export function bestPlan(seat: Seat): Plan | null {
  const plan = plannerOf(seat);
  if (!plan) return null;
  const offered = offeredTo(seat);
  const gold = mostGold(offered.map(({ id }) => plan(id)));
  const [best] = offered
    .map((mission) => {
      const besides = leadsTo(mission, seat, (raids) => mostGold(raids.map(({ id }) => plan(id))) - gold) + helpsTheCamp(mission, seat);
      const promised = plan(mission.id, besides);
      return { ...promised, promise: promised.worth + promised.winning * besides };
    })
    .toSorted((one, other) => other.promise - one.promise);
  return best ? { ...best, bill: billTotal(upkeepBill(seat.context, seat.state, best.fighterIds)) } : null;
}

const mostGold = (plans: readonly Promised[]): number => Math.max(STUCK, ...plans.map(({ worth }) => worth));

/** The missions and raids that the band can go on now. */
function offeredTo({ context, state }: Seat): readonly MissionDefinition[] {
  return [...missionsOffered(context, state), ...raidsOffered(context, state)].filter((mission) => context.missions.barTo(mission, state.warband, state.home) === null);
}

/** Works out teams of whoever is fit to go; null when nobody is. */
function plannerOf({ context, state, practice, style }: Seat): Planner | null {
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
  return (missionId, besides = 0) => {
    let best: Omit<Promised, "missionId"> = { fighterIds: [], winning: 0, worth: -Infinity };
    let team = { fighterIds: [] as readonly string[], strength: 0, pay: 0, loss: 0 };
    // One after another, always whoever does the most for the team; then the best of all the teams on the way is taken, as a few too many may be better than too few.
    for (let left = fit; left.length > 0; left = left.filter(({ id }) => !team.fighterIds.includes(id))) {
      const [next] = left
        .map(({ id, strength, pay: due, loss }) => ({ fighterIds: [...team.fighterIds, id], strength: team.strength + strength, pay: team.pay + due, loss: team.loss + loss }))
        .map((larger) => ({ larger, ...promiseOf(larger) }))
        .toSorted((one, other) => all(other) - all(one));
      if (!next) break;
      team = next.larger;
      if (all(next) > all(best)) best = { fighterIds: team.fighterIds, winning: next.winning, worth: next.worth };
    }
    return { missionId, ...best };

    function all({ winning, worth }: Pick<Promised, "winning" | "worth">): number {
      return worth + winning * besides;
    }
    function promiseOf({ strength, pay: due, loss }: { readonly strength: number; readonly pay: number; readonly loss: number }) {
      const { winning, take, falling } = expects(practice, missionId, strength);
      return { winning, worth: take - keep - due - falling * loss };
    }
  };
}
