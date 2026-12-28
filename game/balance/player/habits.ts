import type { Command, CommandType } from "../../src/application/commands/command.ts";
import { hireCost, missionsMissed, missionsOffered } from "../../src/application/queries.ts";
import { homeRulesOf, warbandTypeOf } from "../../src/application/campaignContext.ts";
import { bestPlan, worthOfNext } from "./plan.ts";
import type { Seat } from "./seat.ts";
import { after } from "./seat.ts";

/** Something a player does at home between two missions. */
export interface Habit {
  /** The commands it may give. */
  readonly gives: readonly CommandType[];
  /** What the player would do now, what they want most first: the first of it that the game allows is done, and then they look again. */
  wishes(seat: Seat): readonly Command[];
}

/** Has the hurt healed and hires new fighters, whichever is worth its price, by how much more the next mission promises with them. */
const strengthensTheBand: Habit = {
  gives: ["heal", "hire"],
  wishes(seat) {
    const { context, state, style, without } = seat;
    const { fighters, typeId } = state.warband;
    const now = worthOfNext(seat);
    const heals = fighters.flatMap(({ id, condition }) => (condition.kind === "recovering" ? [{ command: { type: "heal", fighterId: id } as const, lasts: missionsMissed(context, state, condition.battlesToMiss) }] : []));
    const hires = warbandTypeOf(context, typeId).recruits.filter(({ id }) => id !== without).map(({ id }) => ({ command: { type: "hire", recruitId: id } as const, lasts: style.patience }));
    return [...heals, ...hires]
      .flatMap(({ command, lasts }) => {
        const then = after(seat, command);
        if (!then || !leavesEnough(seat, then)) return [];
        return [{ command, gain: (worthOfNext(then) - now) * lasts - (state.funds - then.state.funds) }];
      })
      .filter(({ gain }) => gain > 0)
      .toSorted((one, other) => other.gain - one.gain)
      .map(({ command }) => command);
  },
};

/** Builds what a mission can't be taken without, such as a place for the relic it is for, once what the mission leads to is worth the price. */
const buildsForAMission: Habit = {
  gives: ["raise"],
  wishes(seat) {
    const { context, state } = seat;
    const now = bestPlan(seat)?.promise ?? -Infinity;
    return missionsOffered(context, state).flatMap((mission) => {
      const bar = context.missions.barTo(mission, state.warband, state.home);
      if (bar?.code !== "noPlaceForRelic") return [];
      const command = { type: "raise", improvementId: bar.improvementId } as const;
      const then = after(seat, command);
      const gain = then && leavesEnough(seat, then) ? (bestPlan(then)?.promise ?? -Infinity) - now : -Infinity;
      return then && gain > state.funds - then.state.funds ? [command] : [];
    });
  },
};

/** Puts what gold is left over into buildings, the cheapest first. */
const buildsWithWhatIsLeft: Habit = {
  gives: ["raise"],
  wishes(seat) {
    const { context, state, style } = seat;
    const cushion = style.cushion * Math.min(...warbandTypeOf(context, state.warband.typeId).recruits.filter(({ hireable }) => hireable).map((recruit) => hireCost(context, state, recruit)));
    return homeRulesOf(context, state)
      .improvements()
      .map(({ id }) => ({ type: "raise", improvementId: id }) as const)
      .flatMap((command) => {
        const then = after(seat, command);
        return then && leavesEnough(seat, then, cushion) ? [{ command, funds: then.state.funds }] : [];
      })
      .toSorted((one, other) => other.funds - one.funds)
      .map(({ command }) => command);
  },
};

/** With nobody to send and no gold to change that, sells buildings, whichever brings the most. */
const sellsAsALastResort: Habit = {
  gives: ["tearDown"],
  wishes(seat) {
    if (bestPlan(seat)) return [];
    const { context, state } = seat;
    return homeRulesOf(context, state)
      .improvements()
      .map(({ id }) => ({ type: "tearDown", improvementId: id }) as const)
      .flatMap((command) => {
        const funds = after(seat, command)?.state.funds ?? 0;
        return funds > state.funds ? [{ command, funds }] : [];
      })
      .toSorted((one, other) => other.funds - one.funds)
      .map(({ command }) => command);
  },
};

/** Opens the way further down into hell as soon as the band has the relic it takes. */
const opensTheWayDown: Habit = {
  gives: ["openWay"],
  wishes({ context, state }) {
    const { below } = context.hell.knownTo(state.warband);
    return below?.canOpen ? [{ type: "openWay", levelId: below.levelId }] : [];
  },
};

/** All that a player does at home, in the order they think of it. A new thing to do there is a habit more. */
export const HABITS: readonly Habit[] = [opensTheWayDown, strengthensTheBand, buildsForAMission, buildsWithWhatIsLeft, sellsAsALastResort];

/** Whether there is gold enough left then to pay everybody after the next missions, and so much more. Nobody holds back who has nobody to send. */
function leavesEnough(before: Seat, then: Seat, more = 0): boolean {
  if (!bestPlan(before)) return true;
  return then.state.funds >= then.style.reserve * (bestPlan(then)?.bill ?? 0) + more;
}
