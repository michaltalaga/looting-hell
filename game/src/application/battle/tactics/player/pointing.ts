import type { BattleFighter, SideId } from "../../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../../domain/battle/battleState";
import type { Find } from "../../../../domain/battle/plunder";
import { findOf, knownFinds, lyingFinds } from "../../../../domain/battle/plunder";
import type { Point } from "../../../../domain/battle/point";
import { lyingPrize } from "../../../../domain/battle/prize";
import { armsOf } from "../../../../domain/battle/strikes";
import type { TacticalCommand } from "../../../../domain/battle/tacticalCommand";
import type { TacticalRefusal } from "../../../../domain/battle/tacticalRefusal";
import type { Attack, PointedCell, WayShown } from "../../../view/battle/boardHighlights";
import type { BoardIntent } from "../../../view/battle/tacticalIntent";
import type { Aim } from "../fighterMoves";
import type { OrdersAhead } from "../ordersAhead";
import type { TacticalHighlights } from "../tacticalHighlights";
import type { TacticalSession } from "../tacticalSession";
import type { Asked } from "./asked";
import type { Chosen } from "./chosen";
import type { Sight } from "./sight";

/** What a click on the board has to do with: who stands there, and what it asks of those whom the player commands. */
export class Pointing {
  private readonly session: TacticalSession;
  private readonly sideId: SideId;
  private readonly sight: Sight;
  private readonly chosen: Chosen;
  private readonly orders: OrdersAhead;
  private readonly asked: Pick<Asked, "of"> | undefined;
  /** What the player points at without clicking. */
  private considered: BoardIntent | null = null;

  constructor(session: TacticalSession, sideId: SideId, { sight, chosen, orders, asked }: { readonly sight: Sight; readonly chosen: Chosen; readonly orders: OrdersAhead; readonly asked?: Pick<Asked, "of"> }) {
    this.session = session;
    this.sideId = sideId;
    this.sight = sight;
    this.chosen = chosen;
    this.orders = orders;
    this.asked = asked;
  }

  /** What the player points at without clicking, or that they point at nothing. */
  considers(pointing: BoardIntent | null): void {
    this.considered = pointing;
  }

  /** Whoever in sight the player points at without clicking, friend or enemy. */
  get fighter(): BattleFighter | null {
    return this.considered && this.whoStandsAt(this.considered);
  }

  /** What lies there to be taken up that the player points at without clicking, by its id. */
  get find(): string | null {
    const { considered } = this;
    if (considered?.type === "pointAtFind") return considered.findId;
    return considered?.type === "pointAtCell" ? (this.knownOn(considered.at)?.id ?? null) : null;
  }

  /** Whether the player points at a thing their fighters can do something with: a door, or what lies there for them to take. */
  get isAtThing(): boolean {
    const { considered } = this;
    if (considered?.type !== "pointAtCell") return considered?.type === "pointAtDoor" || considered?.type === "pointAtFind";
    if (this.whoStandsAt(considered)) return false;
    return this.knownOn(considered.at) !== undefined || this.isPrizeOn(considered.at);
  }

  /** Whether a click where the player points has somebody break down what stands in their way. */
  get isAtBarrier(): boolean {
    return this.session.state.phase === "walking" && this.command?.type === "batter";
  }

  /** Whether the player points at this one of the enemy, or at a spot where they would notice somebody. */
  isAtGroundOf(watcher: BattleFighter): boolean {
    const { considered, session: { context: { space, tactics } } } = this;
    if (this.fighter) return this.fighter.id === watcher.id;
    return considered?.type === "pointAtCell" && tactics.notices(watcher, space.cellAt(considered.at) ?? considered.at, space, this.chosen.noticedShare) !== null;
  }

  /** What a click where the player points would ask. */
  get command(): TacticalCommand | null {
    return this.considered && this.asks(this.considered);
  }

  /** What a click there asks of those picked, or in a fight of the one acting, or chosen to act next; null where it asks nothing of them. */
  asks(pointing: BoardIntent): TacticalCommand | null {
    const { sideId } = this;
    const { picked, acting } = this.chosen;
    const fighterIds = [...picked];
    const isWalking = this.session.state.phase === "walking";
    if (isWalking && picked.size === 0) return null;
    if (pointing.type === "pointAtBarrier") return { type: "batter", sideId, fighterIds };
    if (pointing.type === "pointAtDoor") return { type: "useDoor", sideId, fighterIds, doorId: pointing.doorId };
    if (pointing.type === "pointAtFind") {
      if (isWalking) return { type: "takeUp", sideId, fighterIds, findId: pointing.findId };
      const at = this.placeOf(pointing.findId);
      return acting && at ? this.walks(acting.id, at) : null;
    }
    const there = this.whoStandsAt(pointing);
    if (there) {
      if (there.sideId === sideId) return null;
      if (isWalking) return { type: "attack", sideId, fighterIds, targetId: there.id };
      const trait = acting && this.asked?.of(acting.id)?.id;
      return acting && { type: "strike", sideId, fighterId: acting.id, targetId: there.id, ...(trait && { trait }) };
    }
    if (pointing.type !== "pointAtCell") return null;
    if (isWalking) return this.sends(fighterIds, pointing.at);
    return acting && this.walks(acting.id, pointing.at);
  }

  /** Why the one acting can't strike the enemy the player points at; null where they can, or no enemy is there. */
  get whyNot(): TacticalRefusal | null {
    const { fighter: enemy, orders: { moves } } = this;
    if (!enemy || !moves || enemy.sideId === this.sideId || moves.aims.some(({ fighterId }) => fighterId === enemy.id)) return null;
    return moves.whyNot(enemy);
  }

  /** The way the one acting would go for a click where the player points: to there, or to where they can strike whoever stands there. */
  get way(): WayShown | null {
    const { considered } = this;
    const { moves } = this.orders;
    if (!considered || !moves) return null;
    const there = this.whoStandsAt(considered);
    if (there) return there.sideId === this.sideId ? null : moves.comeTo(there.id);
    const at = considered.type === "pointAtCell" ? considered.at : considered.type === "pointAtFind" ? this.placeOf(considered.findId) : undefined;
    return at ? moves.goingTo(at) : null;
  }

  /** Has the one acting walk to a spot, or as near to it as they get. */
  private walks(fighterId: string, at: Point): TacticalCommand {
    return { type: "walk", sideId: this.sideId, fighterId, to: this.orders.moves?.goingTo(at)?.to ?? at };
  }

  /** Where this lies, if the player knows of it. */
  private placeOf(findId: string): Point | undefined {
    return knownFinds(lyingFinds(this.session.state.battle)).find(({ id }) => id === findId)?.at;
  }

  /** Sends these to a spot, or to take up what they know to lie on that cell. */
  private sends(fighterIds: readonly string[], to: Point): TacticalCommand {
    const { sideId } = this;
    const find = this.knownOn(to);
    return find ? { type: "takeUp", sideId, fighterIds, findId: find.id } : { type: "send", sideId, fighterIds, to };
  }

  /** What the player knows to lie on a cell to be taken up. */
  private knownOn(cell: Point): Find | undefined {
    const { state: { battle }, context: { space } } = this.session;
    return knownFinds(lyingFinds(battle)).find(({ at }) => space.treadsOn(cell, at));
  }

  /** Whether what the player's side has come for lies on a cell. */
  private isPrizeOn(cell: Point): boolean {
    const { state: { battle }, context: { space } } = this.session;
    const prize = lyingPrize(battle);
    return prize !== null && prize.sideId === this.sideId && space.treadsOn(cell, prize.at);
  }

  /** Whoever in sight stands where the player points: the fighter themselves, or, while everybody goes from cell to cell, whoever has the cell, or is to have it by the time of what is ordered next. */
  whoStandsAt(pointing: BoardIntent): BattleFighter | null {
    if (pointing.type === "pointAtFighter") return this.sight.standing.find(({ id }) => id === pointing.fighterId) ?? null;
    if (pointing.type !== "pointAtCell" || this.session.state.phase !== "fighting") return null;
    const { space } = this.session.context;
    return this.orders.outlook.battle.fighters.find((fighter) => isStanding(fighter) && space.treadsOn(pointing.at, fighter.at)) ?? null;
  }

  /** The cell that a click would have to do with now, where the player points; none where it would be refused, or only choose one of their own. `walks` and `targets` are where the one acting may walk and strike, `aims` the strikes on offer. */
  cellAmong({ walks, targets, aims }: Pick<TacticalHighlights, "walks" | "targets" | "aims">): PointedCell | null {
    const { state, context: { space, walk } } = this.session;
    const { command } = this;
    const isAmong = (cells: readonly Point[], at: Point) => cells.find((cell) => space.sameCell(cell, at)) ?? null;
    const cell = (at: Point | null | undefined, does: PointedCell["does"]) => (at ? { at, does } : null);
    const standsAt = (id: string) => findBattleFighter(state.battle, id)?.at ?? null;
    switch (command?.type) {
      case "takeUp":
        return cell(findOf(state.battle, command.findId)?.at, "walk");
      case "send":
        return cell(walk.cellAt(this.sight.battle, command.fighterIds, command.to), "walk");
      case "walk":
        return cell(isAmong(walks, command.to), "walk");
      case "attack":
        return cell(standsAt(command.targetId), this.attackOn(command.targetId, aims));
      case "strike":
        return cell(isAmong(targets, standsAt(command.targetId) as Point), this.attackOn(command.targetId, aims));
      default:
        return null;
    }
  }

  /** How this enemy would be attacked: by the strike on offer, or, where none of those picked reaches them yet, with the weapon of theirs that will first, the one with the longest range. */
  private attackOn(enemyId: string, aims: readonly Aim[]): Attack {
    const { state, context } = this.session;
    const { tactics } = context;
    const offered = aims.find(({ fighterId }) => fighterId === enemyId)?.odds.weapon;
    const [longest] = [...this.chosen.picked].flatMap((id) => {
      const fighter = findBattleFighter(state.battle, id);
      return fighter ? armsOf(state, fighter, context) : [];
    }).toSorted((one, other) => tactics.range(other) - tactics.range(one));
    return (offered ?? longest)?.shoots ? "shoot" : "strike";
  }
}
