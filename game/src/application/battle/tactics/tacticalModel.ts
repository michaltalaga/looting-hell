import type { BattleFighter, BattleFighterId, BattleSide, SideId } from "../../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../../domain/battle/battleState";
import { doorsOf } from "../../../domain/battle/doors";
import { hasPrize } from "../../../domain/battle/prize";
import type { BattleNews, StrikeRolled } from "../../../domain/battle/tacticalEvents";
import type { TacticalRefusal } from "../../../domain/battle/tacticalRefusal";
import type { TacticalPhase, TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import type { FighterKind, FighterKinds } from "../../../domain/model/fighterKind";
import type { EndByHandModel } from "../../debug/endByHand";
import type { ActionModel } from "../../view/viewModel";
import type { BattleHistoryModel } from "./battleHistory";
import type { TacticalIntent } from "./tacticalIntent";

/** Where a fighter is in the battle. */
export type FighterStanding = "unaware" | "alarmed" | "waiting" | "underWay" | "ready" | "acting" | "ordered" | "spent" | "down" | "stood" | "fled";

/** Why what the player ordered ahead is called off: something happened that they couldn't have reckoned with. */
export type CalledOff = "sighted" | "joined" | "struck" | "fallen" | "hindered";

/** One of the player's fighters, or of the enemies they see, as the panels show it. */
export interface TacticalFighterCard {
  readonly id: BattleFighterId;
  readonly name: string;
  readonly kind: string;
  /** The names of the weapons it carries. */
  readonly weapons: readonly string[];
  readonly woundsLeft: number;
  readonly wounds: number;
  readonly standing: FighterStanding;
  readonly status: string;
  readonly chosen: boolean;
  /** What clicking the card does, or null when it does nothing now. */
  readonly intent: TacticalIntent | null;
}

export type TacticalAction = ActionModel<TacticalIntent>;

export interface TacticalBanner {
  readonly title: string;
  readonly detail: string;
  readonly won: boolean;
  readonly leave: TacticalAction;
  /** Back to the player's last turn, or null where going back isn't offered. */
  readonly goBack: TacticalAction | null;
}

export interface TacticalViewModel {
  readonly phase: TacticalPhase;
  /** What the battle is called. */
  readonly title: string;
  readonly heading: string;
  /** Whose turn it is, in a line. */
  readonly turn: string;
  readonly yourTurn: boolean;
  readonly fighters: readonly TacticalFighterCard[];
  /** Picks the whole band at once, while it walks about freely; null while it doesn't. */
  readonly pickEverybody: TacticalAction | null;
  /** The enemies in sight, who can't be picked, and how many they are, in a line. */
  readonly enemies: readonly TacticalFighterCard[];
  readonly enemiesLabel: string;
  /** The actions of the moment, such as ending an activation. */
  readonly actions: readonly TacticalAction[];
  readonly retreat: TacticalAction | null;
  /** How the battle is to end, for a player who may end it as they like; null for anyone else. */
  readonly endByHand: EndByHandModel | null;
  /** What the player has come for and is to do about it now, in a line; null in a battle that is only won by beating the enemy, and once it is over. */
  readonly goal: string | null;
  readonly hint: string;
  readonly notice: string | null;
  /** The last thing worth telling, such as what a strike did or who noticed whom, in a line; null before the first. */
  readonly newsLine: string | null;
  readonly banner: TacticalBanner | null;
  /** The way back to earlier moments of the battle, or null where it isn't offered. */
  readonly history: BattleHistoryModel | null;
}

/** What the panels are drawn from: the battle, the player's side and what it sees, and what the screen holds. */
export interface TacticalSnapshot {
  readonly state: TacticalState;
  /** The battle as the player can expect it to stand once those on the way have arrived and what they ordered is done, whose acting fighter they give orders to; as it is, where nothing is different by then. */
  readonly outlook?: TacticalState;
  /** Those of the player's fighters with orders that wait for their moment. */
  readonly ordered?: ReadonlySet<BattleFighterId>;
  readonly sideId: SideId;
  readonly seen: ReadonlySet<BattleFighterId>;
  /** Those of the player's fighters who go where they point next, while they walk about freely. */
  readonly picked: ReadonlySet<BattleFighterId>;
  /** Whether time stands still, as it may while nobody fights. */
  readonly paused: boolean;
  /** Whether time stands still, or is about to, until the player says what to do about whoever has come in sight. */
  readonly awaitsOrder?: boolean;
  /** Whether enemies seen before are out of sight now, and the board marks where they were. */
  readonly lostSight?: boolean;
  /** Whether fighters are still walking or striking who have to be waited for. */
  readonly busy: boolean;
  /** Whether the player has seen that the enemy has no turn left this round, so that their own needn't wait for each other. */
  readonly goesAlongside?: boolean;
  /** Cells the player's fighter acting, or chosen to act next, may still walk. */
  readonly stepsLeft: number;
  readonly kinds: readonly FighterKinds[];
  readonly notice: string | null;
  readonly news: BattleNews | null;
  /** Who heard the blow the news tell of and comes to look; none: nobody. */
  readonly heardBy?: BattleFighterId | null;
  /** The way back to earlier moments, where it is offered. */
  readonly history?: BattleHistoryModel | null;
  /** What the battle is called; the hex battle unless told otherwise. */
  readonly title?: string;
  /** What there is to pick of the battle's end, where the player may. */
  readonly endByHand?: EndByHandModel | null;
  /** What the button that leaves the field says once the battle is over; counting the losses, which comes next in a campaign, unless told otherwise. */
  readonly leaveLabel?: string;
}

const STATUS: Readonly<Record<FighterStanding, string>> = {
  unaware: "Hasn't noticed you",
  alarmed: "Heard the fight",
  waiting: "Waits",
  underWay: "On the way",
  ready: "Ready",
  acting: "Acting",
  ordered: "Has orders",
  spent: "Has acted",
  down: "Down",
  stood: "Stood to the end",
  fled: "Left the field",
};

const HEADINGS: Readonly<Record<TacticalPhase, (state: TacticalState) => string>> = {
  walking: () => "Unnoticed",
  fighting: ({ round }) => `Round ${round}`,
  over: () => "The battle is over",
};

/** What the turn-based battle's panels show, in words. */
export function tacticalModel(snapshot: TacticalSnapshot): TacticalViewModel {
  const { state, sideId } = snapshot;
  const yourTurn = state.phase === "fighting" && state.sideToAct === sideId && !snapshot.busy;
  const enemies = enemiesInSight(snapshot);
  return {
    phase: state.phase,
    title: snapshot.title ?? "Hex battle",
    heading: HEADINGS[state.phase](state),
    turn: turnLine(snapshot, yourTurn),
    yourTurn,
    fighters: fightersOf(state, sideId).map((fighter) => card(fighter, snapshot)),
    pickEverybody: state.phase === "walking" ? pickEverybody(snapshot) : null,
    enemies: enemies.map((fighter) => card(fighter, snapshot)),
    enemiesLabel: enemies.length === 0 ? "No enemy in sight" : `${enemies.length} ${enemies.length === 1 ? "enemy" : "enemies"} in sight`,
    actions: actions(snapshot),
    retreat: state.phase !== "over" ? { label: "Retreat", intent: { type: "retreat" }, enabled: true, reason: null } : null,
    endByHand: snapshot.endByHand ?? null,
    goal: goal(snapshot),
    hint: hint(snapshot, yourTurn),
    notice: snapshot.notice,
    newsLine: snapshot.news ? newsLine(snapshot.news, snapshot) : null,
    banner: banner(snapshot),
    history: snapshot.history ?? null,
  };
}

/** A fighter's kind among those its side may field, or null when it isn't one of them. */
export function kindOf(fighter: BattleFighter, sides: readonly BattleSide[], kinds: readonly FighterKinds[]): FighterKind | null {
  const side = sides.find((candidate) => candidate.id === fighter.sideId);
  return kinds.find((candidate) => candidate.id === side?.warbandTypeId)?.recruits.find((kind) => kind.id === fighter.recruitId) ?? null;
}

/** The last thing worth telling, in a line. */
function newsLine(news: BattleNews, snapshot: TacticalSnapshot): string {
  const nameOf = (fighterId: BattleFighterId) => findBattleFighter(snapshot.state.battle, fighterId)?.name ?? fighterId;
  switch (news.type) {
    case "strikeRolled":
      return `${strikeLine(news, snapshot)}${heardLine(snapshot)}`;
    case "fightBegan":
      return news.cause.type === "noticed" ? `${nameOf(news.cause.by)} has noticed ${nameOf(news.cause.whom)}.` : `${nameOf(news.cause.by)} falls upon ${nameOf(news.cause.whom)}.`;
    case "sighted": {
      // More of them may have come in sight by the time everybody stands.
      const others = Math.max(news.whom.length, snapshot.awaitsOrder ? enemiesInSight(snapshot).length : 0) - 1;
      return `${nameOf(news.whom[0] as BattleFighterId)}${others > 0 ? ` and ${others} more` : ""} in sight.${snapshot.awaitsOrder ? " Time stands still until you give an order." : ""}`;
    }
    case "joinedFight":
      return `${nameOf(news.cause.by)} has noticed the fight${news.aware.length > 1 ? ` and brings ${news.aware.length - 1} more` : ""}.`;
    case "prizeTaken":
      return `${nameOf(news.fighterId)} takes up ${snapshot.state.battle.prize?.name}. Now out with it, the way you came in.`;
    case "prizeDropped":
      return `${nameOf(news.fighterId)} falls and drops ${snapshot.state.battle.prize?.name}.`;
  }
}

/** That others heard it: who, only where the player sees them. */
function heardLine({ state, seen, heardBy }: TacticalSnapshot): string {
  if (!heardBy) return "";
  return ` ${seen.has(heardBy) ? findBattleFighter(state.battle, heardBy)?.name ?? heardBy : "Somebody out of sight"} heard it and comes to look.`;
}

/** What a strike did, such as "Old Trui strikes Hans (Cleaver): 2 of 3 hit, 1 critical, 7 wounds. Hans falls." */
function strikeLine(strike: StrikeRolled, { state }: TacticalSnapshot): string {
  const nameOf = (fighterId: BattleFighterId) => state.battle.fighters.find((fighter) => fighter.id === fighterId)?.name ?? fighterId;
  const defender = state.battle.fighters.find((fighter) => fighter.id === strike.defenderId);
  const opening = `${nameOf(strike.attackerId)} strikes ${nameOf(strike.defenderId)} (${strike.weaponName})`;
  if (strike.hits === 0) return `${opening}: ${strike.attacks === 1 ? "it misses" : `all ${strike.attacks} miss`}.`;
  const criticals = strike.criticals > 0 ? `, ${strike.criticals} critical` : "";
  const falls = defender && !isStanding(defender) ? ` ${defender.name} falls.` : "";
  return `${opening}: ${strike.hits} of ${strike.attacks} hit${criticals}, ${strike.wounds} ${strike.wounds === 1 ? "wound" : "wounds"}.${falls}`;
}

function card(fighter: BattleFighter, snapshot: TacticalSnapshot): TacticalFighterCard {
  const standing = standingOf(fighter, snapshot);
  const { outlook = snapshot.state } = snapshot;
  const isOwn = fighter.sideId === snapshot.sideId;
  // Once everybody has acted or has their orders, the next round can be begun with anybody.
  const choosable = isOwn && (standing === "waiting" || standing === "underWay" || standing === "ready" || standing === "acting" || standing === "ordered" || (standing === "spent" && !outlook.spent.includes(fighter.id)));
  return {
    id: fighter.id,
    name: fighter.name,
    kind: kindOf(fighter, snapshot.state.battle.sides, snapshot.kinds)?.name ?? fighter.recruitId,
    weapons: (snapshot.state.arms[fighter.id] ?? []).map((weapon) => weapon.name),
    woundsLeft: fighter.woundsLeft,
    wounds: fighter.wounds,
    standing,
    status: statusOf(fighter, standing, snapshot),
    chosen: snapshot.state.phase === "walking" ? snapshot.picked.has(fighter.id) : standing === "acting",
    intent: choosable ? { type: "chooseFighter", fighterId: fighter.id } : null,
  };
}

function statusOf(fighter: BattleFighter, standing: FighterStanding, { state: { battle }, sideId, stepsLeft }: TacticalSnapshot): string {
  if (standing === "acting" && fighter.sideId === sideId) return `${stepsLeft} ${stepsLeft === 1 ? "step" : "steps"} left`;
  return battle.prize && hasPrize(battle, fighter) ? `Has ${battle.prize.name}` : STATUS[standing];
}

function standingOf(fighter: BattleFighter, { state, outlook = state, ordered, sideId }: TacticalSnapshot): FighterStanding {
  if (!isStanding(fighter)) return "down";
  if (state.phase !== "over" && state.unaware.includes(fighter.id)) return state.alarms?.some(({ who }) => who.includes(fighter.id)) ? "alarmed" : "unaware";
  if (state.phase === "walking") return fighter.route.length > 0 ? "underWay" : "waiting";
  if (state.phase === "over") return state.retreated === fighter.sideId ? "fled" : "stood";
  if ((fighter.sideId === sideId ? outlook : state).activation?.fighterId === fighter.id) return "acting";
  if (fighter.route.length > 0) return "underWay";
  if (ordered?.has(fighter.id)) return "ordered";
  return state.spent.includes(fighter.id) ? "spent" : "ready";
}

const enemiesInSight = ({ state, sideId, seen }: TacticalSnapshot): readonly BattleFighter[] => state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && isStanding(fighter) && seen.has(fighter.id));

function turnLine({ state, busy, paused }: TacticalSnapshot, yourTurn: boolean): string {
  if (state.phase === "walking") return paused ? "Paused" : "Nobody knows you are here";
  if (state.phase === "over") return "";
  if (yourTurn) return "Your turn";
  return busy ? "Watch them move" : "The enemy's turn";
}

function pickEverybody({ state, sideId, picked }: TacticalSnapshot): TacticalAction {
  const isEverybody = fightersOf(state, sideId).filter(isStanding).every(({ id }) => picked.has(id));
  return { label: "Pick all", intent: { type: "pickEverybody" }, enabled: !isEverybody, reason: isEverybody ? "Everybody is picked." : null };
}

function actions({ state, outlook = state, paused }: TacticalSnapshot): TacticalAction[] {
  if (state.phase === "walking") return [{ label: paused ? "Go on" : "Pause", intent: { type: "pause", paused: !paused }, enabled: true, reason: null }];
  if (state.phase === "fighting") {
    const acting = outlook.activation !== null;
    return [{ label: "End activation", intent: { type: "endActivation" }, enabled: acting, reason: acting ? null : "Choose one of your fighters to act first." }];
  }
  return [];
}

function goal({ state: { battle, phase }, sideId }: TacticalSnapshot): string | null {
  const { prize } = battle;
  if (!prize || prize.sideId !== sideId || phase === "over") return null;
  return prize.carrierId ? `Carry ${prize.name} out where you came in` : `Take ${prize.name} and carry it out`;
}

function hint(snapshot: TacticalSnapshot, yourTurn: boolean): string {
  const { state, outlook = state, ordered } = snapshot;
  if (state.phase === "walking") return walkingHint(snapshot);
  if (state.phase === "over") return "";
  if (!yourTurn) return waitingHint(snapshot);
  if (snapshot.goesAlongside && (!outlook.activation || ordered?.size)) return "The enemy has nobody left to act this round: send your fighters one after the other, without waiting for them to arrive.";
  if (!outlook.activation) return "Choose one of your fighters who hasn't acted to act. Tab goes to the next one.";
  return "Click a blue hex to walk there, or a red-marked enemy to strike; its tag shows the chance each attack hits.";
}

/** In a fight, while the player can only order ahead. */
function waitingHint({ state, outlook = state, ordered, sideId }: TacticalSnapshot): string {
  if (ordered?.size) return "Your orders are carried out once it is their turn. Escape calls them off.";
  if (outlook.activation) return "Order already what they do next: it waits until they have arrived.";
  const acts = state.sideToAct === sideId ? "They are on their way." : "The enemy acts. Fighters out of sight stay hidden.";
  return `${acts} You can already choose who goes next, and order what they do.`;
}

/** While nobody fights: once an enemy is in sight, how to attack them before they know comes before anything else. */
function walkingHint(snapshot: TacticalSnapshot): string {
  const { state, sideId, picked } = snapshot;
  if (picked.size === 0) return "Click one of your fighters to pick them, or hold Shift and drag a box round several.";
  if (enemiesInSight(snapshot).length > 0) {
    const hasShooter = fightersOf(state, sideId).some((fighter) => isStanding(fighter) && state.arms[fighter.id]?.some(({ shoots }) => shoots));
    return `Inside the red line they would notice you. Click an enemy to attack: ${hasShooter ? "a shooter picked alone shoots from afar, others strike first only from behind" : "from behind you strike first, from the front they notice you"}.`;
  }
  if (snapshot.lostSight) return "A red light marks where an enemy was last seen. Click where they are to go.";
  return `Click where they are to go,${doorsOf(state.battle.board).length > 0 ? " a door to open" : ""} or an enemy to attack. Shift and drag picks several, Ctrl+A everybody, Tab the next one.`;
}

function banner({ state, sideId, history, leaveLabel = "Count the losses" }: TacticalSnapshot): TacticalBanner | null {
  if (state.phase !== "over") return null;
  const won = state.battle.winner === sideId;
  const detail = state.retreated === sideId ? "You left the field." : won ? wonBy(state) : "Your warband has fallen.";
  const lastTurn = (history?.rounds[0]?.moments[0] ?? history?.beginning)?.actions[0];
  return { title: won ? "Victory" : "Defeat", detail, won, goBack: lastTurn ? { ...lastTurn, label: "Back to my last turn" } : null, leave: { label: leaveLabel, intent: { type: "leave" }, enabled: true, reason: null } };
}

/** How the battle was won: by getting away with what they came for, or by beating the enemy. */
function wonBy({ battle: { prize } }: TacticalState): string {
  return prize?.carriedOut ? `You got away with ${prize.name}.` : "The enemy is broken. The field and its loot are yours.";
}

const CALLED_OFF: Readonly<Record<CalledOff, string>> = {
  sighted: "Somebody new is in sight",
  joined: "More of the enemy join the fight",
  struck: "They were struck at",
  fallen: "One of yours has fallen",
  hindered: "It can't be done any more",
};

/** Tells the player that their orders are called off, and why. */
export function describeCalledOff(why: CalledOff): string {
  return `${CALLED_OFF[why]}: what you had ordered ahead is called off.`;
}

/** A sentence a player can read for any refusal in a turn-based battle. */
export function describeTacticalRefusal(refusal: TacticalRefusal): string {
  switch (refusal.code) {
    case "wrongPhase":
      return "That can't be done now.";
    case "notYourTurn":
      return "It isn't your turn.";
    case "stillMoving":
      return "Wait until they have finished moving.";
    case "nobodySent":
      return "Nobody can get there.";
    case "notAtDoor":
      return "Only somebody right beside a door can open or close it.";
    case "doorwayTaken":
      return "Somebody stands in the doorway.";
    case "unknownDoor":
      return "There is no such door.";
    case "notInFight":
      return "That fighter doesn't know of the fight.";
    case "alreadyActed":
      return "That fighter has already acted this round.";
    case "anotherActing":
      return "Another fighter is acting: end its activation first.";
    case "notActing":
      return "Choose a fighter to act first.";
    case "tooFar":
      return "That is out of reach.";
    case "alreadyStruck":
      return "That fighter has already struck.";
    case "unknownSide":
      return "There is no such side.";
    case "unknownFighter":
      return "That fighter isn't on the board.";
    case "notYourFighter":
      return "That fighter isn't yours to command.";
    case "fighterDown":
      return "That fighter is down.";
    case "notAnEnemy":
      return "That fighter is on the same side.";
  }
}
