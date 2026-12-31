import type { Asking } from "../../../../domain/battle/askings";
import { askingsOf } from "../../../../domain/battle/askings";
import type { BattleFighter, BattleFighterId } from "../../../../domain/battle/battleState";
import { findBattleFighter } from "../../../../domain/battle/battleState";
import { inBothHands } from "../../../../domain/battle/plunder";
import { pointsOf } from "../../../../domain/battle/strikes";
import type { TacticalRefusal } from "../../../../domain/battle/tacticalRefusal";
import type { Activation, TacticalState } from "../../../../domain/battle/tacticalState";
import { hasAskedFor } from "../../../../domain/battle/tacticalState";
import { turnLeft } from "../../../../domain/battle/turnLeft";
import type { AskShown } from "../../../view/battle/battlePicture";
import type { OrdersAhead } from "../ordersAhead";
import { pointsTold } from "../pointsTold";
import type { TacticalSession } from "../tacticalSession";
import { describeTacticalRefusal } from "../whyNot";
import type { Asked } from "./asked";
import type { Chosen } from "./chosen";
import { loadingShown } from "./loadingShown";

/** What it takes to know what there is to ask for, and of whom. */
interface AskingsBy {
  readonly chosen: Chosen;
  readonly orders: OrdersAhead;
  readonly asked: Asked;
}

/** One of the player's who can be told things, as the battle is to stand by then; `activation`: their turn, null while nobody fights. */
interface Told {
  readonly state: TacticalState;
  readonly fighter: BattleFighter;
  readonly activation: Activation | null;
}

/** What the player can tell a fighter of theirs to do besides walking and striking plain blows, loading among it: the one acting in a fight, or the one picked alone while the band walks about freely. */
export class Askings {
  private readonly session: TacticalSession;
  private readonly by: AskingsBy;

  constructor(session: TacticalSession, by: AskingsBy) {
    this.session = session;
    this.by = by;
  }

  /** All of it, and why some of it can't be asked for now. */
  get now(): readonly AskShown[] {
    const { told, by: { asked } } = this;
    if (!told) return [];
    const { state, fighter, activation: turn } = told;
    const own = this.of(told).map((asking): AskShown => {
      const { trait } = asking;
      const { fighter: { id: fighterId }, activation } = told;
      const points = this.pointsFor(asking, told.fighter);
      const refusal = activation && this.whyNot(asking, told, activation);
      return {
        fighterId,
        label: trait.name,
        cost: activation && asking.kind.asked === "call" ? pointsTold(points) : null,
        intent: { type: "askFor", fighterId, traitId: trait.id },
        enabled: !refusal,
        reason: refusal && describeTacticalRefusal(refusal),
        tells: `${trait.rule}${activation ? ` ${pointsTold(points)}, once a turn.` : ""}`,
        isAsked: asked.of(fighterId)?.id === trait.id,
      };
    });
    return turn ? [...loadingShown(state, fighter, this.session.context), ...own] : own;
  }

  /** This one of them, if there is such a one to be asked for. */
  find(fighterId: BattleFighterId, traitId: string): Asking | undefined {
    const { told } = this;
    return told?.fighter.id === fighterId ? this.of(told).find(({ trait }) => trait.id === traitId) : undefined;
  }

  private get told(): Told | null {
    const { session: { state }, by: { chosen: { picked, acting }, orders } } = this;
    if (state.phase === "fighting") {
      const { outlook } = orders;
      return acting && outlook.activation && !outlook.activation.isFree ? { state: outlook, fighter: acting, activation: outlook.activation } : null;
    }
    const [only] = picked;
    const fighter = state.phase === "walking" && picked.size === 1 && only !== undefined ? findBattleFighter(state.battle, only) : undefined;
    return fighter ? { state, fighter, activation: null } : null;
  }

  /** With both hands full there is none; and blows are only for a fight. */
  private of({ state, fighter, activation }: Told): readonly Asking[] {
    if (inBothHands(state.battle, fighter)) return [];
    return askingsOf(state, fighter, this.session.context).filter(({ kind }) => activation !== null || (kind.asked === "call" && state.unaware.length > 0));
  }

  private whyNot(asking: Asking, { state, fighter }: Told, activation: Activation): TacticalRefusal | null {
    if (hasAskedFor(activation, asking.trait.id)) return { code: "alreadyUsed", traitId: asking.trait.id };
    const needs = this.pointsFor(asking, fighter);
    return turnLeft(state.battle, fighter, activation, this.session.context).effort.points < needs ? { code: "tooFewPoints", needs } : null;
  }

  private pointsFor({ trait, kind, weapon }: Asking, fighter: BattleFighter): number {
    return kind.asked === "call" ? (kind.points?.(trait) ?? 0) : pointsOf(weapon, fighter, this.session.context).points;
  }
}
