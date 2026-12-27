import type { BattleFighterId, SideId } from "../../../../domain/battle/battleState";
import type { TacticalSession } from "../tacticalSession";
import type { Chosen } from "./chosen";
import type { Told } from "./told";

/** Whom the player is to look at now, on the board and beside it. */
export class Attention {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly chosen: Chosen;
  private readonly told: Told;

  constructor(session: TacticalSession, sideId: SideId, { chosen, told }: { readonly chosen: Chosen; readonly told: Told }) {
    this.session = session;
    this.sideId = sideId;
    this.chosen = chosen;
    this.told = told;
  }

  /** The fighters to look at now: the one acting, or ordered next, or picked alone, or an enemy who has just come in sight and whoever saw them, or the two through whom a fight has just begun. */
  get selection(): ReadonlySet<BattleFighterId> {
    const { phase, activation } = this.session.state;
    const { chosen: { picked, acting }, told: { news, justSighted } } = this;
    if (phase === "walking") return justSighted ? new Set([justSighted.by, ...justSighted.whom]) : picked.size === 1 ? picked : new Set();
    const looked = acting?.id ?? activation?.fighterId;
    if (looked !== undefined) return new Set([looked]);
    if (phase !== "fighting" || (news?.type !== "fightBegan" && news?.type !== "joinedFight")) return new Set();
    return new Set([news.cause.whom, news.cause.by]);
  }

  /** Those whose move it is: the enemy acting, or whoever of the player's gets their orders now, or while the band walks about freely those who go where the player points next. */
  get active(): ReadonlySet<BattleFighterId> {
    const { phase, activation, sideToAct } = this.session.state;
    if (phase === "walking") return this.chosen.picked;
    const ordered = sideToAct === this.sideId ? this.chosen.acting?.id : undefined;
    const acting = ordered ?? activation?.fighterId;
    return new Set(acting === undefined ? [] : [acting]);
  }

  /** Those whose floor of a house is to be seen: whoever is to be looked at, or else all who walk together. */
  get followed(): ReadonlySet<BattleFighterId> {
    const { selection } = this;
    return selection.size === 0 && this.session.state.phase === "walking" ? this.chosen.picked : selection;
  }
}
