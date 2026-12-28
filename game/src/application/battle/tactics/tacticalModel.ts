import type { BattleFighter, BattleFighterId, BattleSide, SideId } from "../../../domain/battle/battleState";
import { isStanding, lastSideStanding } from "../../../domain/battle/battleState";
import type { Find } from "../../../domain/battle/plunder";
import { carriedBy, findsHome, inBothHands } from "../../../domain/battle/plunder";
import { hasPrize } from "../../../domain/battle/prize";
import { hasDoneItsJob, isQuarryDown } from "../../../domain/battle/quarry";
import type { TacticalPhase, TacticalState } from "../../../domain/battle/tacticalState";
import { fightersOf } from "../../../domain/battle/tacticalState";
import type { FighterKind, FighterKinds } from "../../../domain/model/fighterKind";
import type { EndByHandModel } from "../../debug/endByHand";
import type { ActionModel } from "../../view/viewModel";
import { capitalised, plural } from "../../view/words";
import type { BattleHistoryModel } from "./battleHistory";
import { goal, hint } from "./tacticalAdvice";
import type { TacticalIntent } from "./tacticalIntent";
import { newsLine } from "./tacticalNews";
import type { TacticalSnapshot } from "./tacticalSnapshot";
import { enemiesInSight, hasTheField } from "./tacticalSnapshot";

/** Where a fighter is in the battle. */
export type FighterStanding = "unaware" | "alarmed" | "waiting" | "underWay" | "ready" | "acting" | "ordered" | "spent" | "down" | "stood" | "fled";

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
  /** Ends the battle won, once nobody of the enemy is left or the one the band came for is dead; null until then. */
  readonly finish: TacticalAction | null;
  /** How the battle is to end, for a player who may end it as they like; null for anyone else. */
  readonly endByHand: EndByHandModel | null;
  /** What, or whom, the player has come for and is to do about it now, in a line; null in a battle that is only won by beating the enemy, and once they are beaten or it is over. */
  readonly goal: string | null;
  /** What the player's fighters have on them to sell, in a word or two; null while they have nothing, and once the battle is over. */
  readonly carried: string | null;
  readonly hint: string;
  readonly notice: string | null;
  /** The last thing worth telling, such as what a strike did or who noticed whom, in a line; null before the first. */
  readonly newsLine: string | null;
  readonly banner: TacticalBanner | null;
  /** The way back to earlier moments of the battle, or null where it isn't offered. */
  readonly history: BattleHistoryModel | null;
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
  walking: ({ battle }) => (lastSideStanding(battle) ? "The field is yours" : "Unnoticed"),
  fighting: ({ round }) => `Round ${round}`,
  over: () => "The battle is over",
};

/** What the turn-based battle's panels show, in words. */
export function tacticalModel(snapshot: TacticalSnapshot): TacticalViewModel {
  const { state, sideId } = snapshot;
  const yourTurn = state.phase === "fighting" && state.sideToAct === sideId && !snapshot.busy;
  const enemies = enemiesInSight(snapshot);
  const isDone = state.phase !== "over" && hasDoneItsJob(state.battle, sideId);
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
    retreat: state.phase !== "over" && !isDone ? { label: "Retreat", intent: { type: "retreat" }, enabled: true, reason: null } : null,
    finish: isDone ? { label: "Finish the mission", intent: { type: "finish" }, enabled: true, reason: null } : null,
    endByHand: snapshot.endByHand ?? null,
    goal: goal(snapshot),
    carried: carried(snapshot),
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
  const held = inBothHands(battle, fighter);
  if (held) return `Carries ${held.name}`;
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
  // Whoever acts still, but has nothing left to do by the outlook, is at their last blow.
  return state.spent.includes(fighter.id) || state.activation?.fighterId === fighter.id ? "spent" : "ready";
}

function turnLine(snapshot: TacticalSnapshot, yourTurn: boolean): string {
  const { state, busy, paused } = snapshot;
  if (hasTheField(snapshot)) return "";
  if (state.phase === "walking") return paused ? "Paused" : "Nobody knows you are here";
  if (state.phase === "over") return "";
  if (yourTurn) return "Your turn";
  return busy ? "Watch them move" : "The enemy's turn";
}

function pickEverybody({ state, sideId, picked }: TacticalSnapshot): TacticalAction {
  const isEverybody = fightersOf(state, sideId).filter(isStanding).every(({ id }) => picked.has(id));
  return { label: "Pick all", intent: { type: "pickEverybody" }, enabled: !isEverybody, reason: isEverybody ? "Everybody is picked." : null };
}

function actions(snapshot: TacticalSnapshot): TacticalAction[] {
  const { state, outlook = state, paused } = snapshot;
  const puts = puttingDown(snapshot);
  // With nobody left to notice them there is nothing to stop time for.
  if (hasTheField(snapshot)) return puts;
  if (state.phase === "walking") return [...puts, { label: paused ? "Go on" : "Pause", intent: { type: "pause", paused: !paused }, enabled: true, reason: null }];
  if (state.phase === "fighting") {
    const acting = outlook.activation !== null;
    return [...puts, { label: "End activation", intent: { type: "endActivation" }, enabled: acting, reason: acting ? null : "Choose one of your fighters to act first." }];
  }
  return [];
}

/** Has the first of those picked, or in a fight the one acting, whose hands are full put down what is in them. */
function puttingDown({ state, outlook = state, sideId, picked }: TacticalSnapshot): TacticalAction[] {
  const isAsked = ({ id }: BattleFighter) => (state.phase === "walking" ? picked.has(id) : outlook.activation?.fighterId === id);
  const [laden] = fightersOf(outlook, sideId).filter((fighter) => isStanding(fighter) && isAsked(fighter) && inBothHands(outlook.battle, fighter));
  const held = laden && inBothHands(outlook.battle, laden);
  return held ? [{ label: `Put down ${held.name}`, intent: { type: "putDown", fighterId: laden.id }, enabled: true, reason: null }] : [];
}

function banner(snapshot: TacticalSnapshot): TacticalBanner | null {
  const { state, sideId, history, leaveLabel = "Count the losses" } = snapshot;
  if (state.phase !== "over") return null;
  const won = state.battle.winner === sideId;
  const detail = [state.retreated === sideId ? "You left the field." : won ? wonBy(state, sideId) : "Your warband has fallen.", bringsHome(snapshot)].join(" ").trim();
  const lastTurn = (history?.rounds[0]?.moments[0] ?? history?.beginning)?.actions[0];
  return { title: won ? "Victory" : "Defeat", detail, won, goBack: lastTurn ? { ...lastTurn, label: "Back to my last turn" } : null, leave: { label: leaveLabel, intent: { type: "leave" }, enabled: true, reason: null } };
}

/** How the battle was won: by killing whom they came for, by getting away with what they came for, or by beating the enemy. */
function wonBy({ battle }: TacticalState, sideId: SideId): string {
  const { prize } = battle;
  if (isQuarryDown(battle, sideId) && lastSideStanding(battle) !== sideId) return `${capitalised(battle.quarry?.name ?? "")} is dead, and the others may keep the field.`;
  return prize?.carriedOut ? `You got away with ${prize.name}.` : `The enemy is broken. ${prize?.isHome ? `The field is yours, and ${prize.name}.` : "The field is yours."}`;
}

/** What the band has made by taking things, once the battle is over; nothing said where they took none. */
function bringsHome(snapshot: TacticalSnapshot): string {
  const things = findsHome(snapshot.state.battle);
  return things.length === 0 ? "" : `They bring home ${plural(things.length, "thing", "things")} worth ${worthOf(things)} ${snapshot.currency ?? "gold"}.`;
}

function carried({ state, sideId, currency = "gold" }: TacticalSnapshot): string | null {
  const { phase, battle } = state;
  const things = phase === "over" ? [] : fightersOf(state, sideId).filter(isStanding).flatMap((fighter) => carriedBy(battle, fighter));
  return things.length === 0 ? null : `Loot ${worthOf(things)} ${currency}`;
}

const worthOf = (things: readonly Find[]): number => things.reduce((sum, { worth }) => sum + worth, 0);
