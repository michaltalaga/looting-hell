import type { CampGrowth, GrowthPlan, Newcomer } from "../../domain/model/growth";
import { isRecovering } from "../../domain/model/fighter";
import type { HomeDefinition, HomeState } from "../../domain/model/home";
import type { Refusal } from "../../domain/model/refusal";
import type { Warband } from "../../domain/model/warband";
import { keeps } from "../../domain/model/warband";
import type { GrowthRules, GrownSince, InNeed } from "../../domain/rules/growthRules";

/**
 * A camp that begins with next to nothing. After each mission somebody else turns up, unless enough of them wait already; once it has
 * no room for them it moves on to its next place. A home that doesn't say how far it has grown, as of a game older than that, stands whole.
 */
export class GrowingCamp implements GrowthRules {
  readonly arrivals: readonly string[];
  private readonly plan: GrowthPlan;

  constructor({ improvements }: HomeDefinition, plan: GrowthPlan) {
    this.plan = plan;
    const ids = improvements.map(({ id }) => id);
    const wanted = plan.newcomers.map(({ improvementId }) => improvementId).filter((id) => ids.includes(id));
    this.arrivals = [...wanted, ...ids.filter((id) => !wanted.includes(id))];
  }

  firstDay(home: HomeState): HomeState {
    return { ...home, growth: { here: this.arrivals.filter((id) => levelOf(home, id) > 0), site: 0 } };
  }

  growthOf({ growth }: HomeState): CampGrowth {
    return growth ?? { here: this.arrivals, site: this.lastSite, leftAtGate: [] };
  }

  afterMission(home: HomeState, { fighters }: Pick<Warband, "fighters">): GrownSince {
    const { here, site } = this.growthOf(home);
    const known = this.arrivals.filter((id) => here.includes(id));
    const waiting = known.filter((id) => levelOf(home, id) === 0);
    const away = this.arrivals.filter((id) => !here.includes(id));
    const sooner = fighters.some(isRecovering) ? away.find((id) => this.newcomerFor(id)?.healsWounded) : undefined;
    const newcomer = waiting.length < this.plan.mostWaiting ? (sooner ?? away[0] ?? null) : null;
    const crowd = known.length + (newcomer === null ? 0 : 1);
    return { newcomer, site: site < this.lastSite && crowd > (this.plan.sites[site]?.holds ?? Number.POSITIVE_INFINITY) ? site + 1 : null };
  }

  hasCemetery(site: number): boolean {
    return site >= this.lastSite;
  }

  newcomerFor(improvementId: string): Newcomer | undefined {
    return this.plan.newcomers.find((newcomer) => newcomer.improvementId === improvementId);
  }

  inNeed(home: HomeState, warband: Pick<Warband, "stash">): readonly InNeed[] {
    return (home.growth?.here ?? []).flatMap((id) => {
      const newcomer = this.newcomerFor(id);
      return newcomer?.needs && levelOf(home, id) === 0 && !keeps(warband, newcomer.needs.lootId) ? [{ ...newcomer, needs: newcomer.needs }] : [];
    });
  }

  barTo(improvementId: string, home: HomeState, warband: Pick<Warband, "stash">): Refusal | null {
    if (!home.growth || levelOf(home, improvementId) > 0) return null;
    if (!home.growth.here.includes(improvementId)) return { code: "nobodyForIt", improvementId };
    const needed = this.newcomerFor(improvementId)?.needs;
    return needed && !keeps(warband, needed.lootId) ? { code: "lacksThing", lootId: needed.lootId } : null;
  }

  isAbout(villagerId: string, { growth }: HomeState): boolean {
    const wants = this.plan.newcomers.filter(({ villager }) => villager === villagerId);
    return !growth || (wants.length === 0 ? growth.here.length > 0 : wants.some(({ improvementId }) => growth.here.includes(improvementId)));
  }

  get sites(): number {
    return this.plan.sites.length;
  }

  private get lastSite(): number {
    return this.sites - 1;
  }
}

const levelOf = ({ levels }: HomeState, improvementId: string): number => levels[improvementId] ?? 0;
