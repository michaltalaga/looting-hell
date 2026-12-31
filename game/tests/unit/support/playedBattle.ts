import type { TacticalBattle } from "../../../src/application/battle/tactics/tacticalBattle";
import { previewMuster } from "../../../src/application/queries";
import type { TacticalViewModel } from "../../../src/application/view/battle/tacticalViewModel";
import type { TacticsHost } from "../../../src/composition/composeTactics";
import { composeTactics } from "../../../src/composition/composeTactics";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import { lastSideStanding } from "../../../src/domain/battle/battleState";
import type { Point } from "../../../src/domain/battle/point";
import { stepsWalked } from "../../../src/domain/battle/tacticalState";
import { metresBetween } from "../../../src/domain/battle/point";
import { walkTowards } from "../../../src/domain/battle/approach";
import type { BattleReadyRoster } from "../../../src/domain/contracts/battleReadyRoster";
import type { BattleReport } from "../../../src/domain/contracts/battleReport";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { context, mustered } from "./fixtures";

/** Long enough for any walk or strike to play out, in seconds. */
export const PLAYED_OUT = 30;
export const FRAME = 0.1;
/** These dice leave nobody of the enemy in sight as the band comes in. */
export const NOBODY_IN_SIGHT = 4;
/** These draw a battle whose first fight nobody else hears to its end, if the band can't be beaten. */
export const OTHERS_STAY_AWAY = 7;
/** Frames a whole battle takes at most. */
const MOST_FRAMES = 200_000;

/** Keeps every screen a turn-based battle was shown as. */
export class RecordingTacticalView {
  shown: TacticalViewModel[] = [];

  get last(): TacticalViewModel {
    const model = this.shown.at(-1);
    if (!model) throw new Error("nothing shown yet");
    return model;
  }

  show(model: TacticalViewModel): void {
    this.shown.push(model);
  }
}

/** Everyone of a new campaign, sent on its first mission. */
export function wholeBand(): BattleReadyRoster {
  const ctx = context();
  return previewMuster(ctx, mustered(ctx)).roster;
}

/** The same band, so hard to kill, and such fighters, that they win whatever the dice and the content's numbers say. */
export function unbeatableBand(): BattleReadyRoster {
  const band = wholeBand();
  return { ...band, fighters: band.fighters.map((fighter) => ({ ...fighter, stats: { ...fighter.stats, wounds: 1000, fight: 10, strength: 10 } })) };
}

/** A battle as the player opens it, with what they are shown and what is reported once they leave. */
export function openedBattle(host: Partial<TacticsHost> = {}, seed = 6) {
  const view = new RecordingTacticalView();
  const reports: BattleReport[] = [];
  const roster = host.roster ?? wholeBand();
  const random = new SeededRandom(seed);
  const tactics = composeTactics({ view, random, finish: (report) => reports.push(report), ...host, roster });
  const stop = tactics.battle.start();
  return { ...tactics, space: tactics.battle["deps"].session.context.space, view, reports, roster, random, stop };
}

/** Lets frames pass until nobody moves and the computer is done, or the fight is over, or the time runs out. */
export function settle(battle: TacticalBattle, seconds = PLAYED_OUT): void {
  for (let passed = 0; passed < seconds; passed += FRAME) {
    battle.frame(FRAME);
    if (battle.state.phase !== "fighting" || isPlayersMove(battle)) return;
  }
}

/** Whether the player may do something now: it is their turn, and nobody is still walking or striking. */
function isPlayersMove({ state, sideId }: TacticalBattle): boolean {
  return state.phase === "fighting" && state.sideToAct === sideId && !state.battle.fighters.some((fighter) => fighter.route.length > 0 || fighter.blow);
}

/** Walks the whole band at the enemy until the two sides meet. */
export function meet(battle: TacticalBattle): void {
  for (let frame = 0; frame < MOST_FRAMES && battle.state.phase === "walking"; frame += 1) {
    goForThem(battle);
    battle.frame(FRAME);
  }
}

/** The same, and lets the enemy make their first move: it is the player's turn then. */
export function begin(battle: TacticalBattle): void {
  meet(battle);
  settle(battle);
}

/** Plays the player's part for them, walking at the enemy and striking whoever is in reach, and finishing the battle once nobody is left, until it is over, or as long as `goesOn` says so. */
export function playOn(battle: TacticalBattle, goesOn: () => boolean = () => true): void {
  for (let frame = 0; frame < MOST_FRAMES && battle.state.phase !== "over" && goesOn(); frame += 1) {
    if (lastSideStanding(battle.state.battle)) battle.handle({ type: "finish" });
    else if (battle.state.phase === "walking") goForThem(battle);
    battle.frame(FRAME);
    if (!isPlayersMove(battle)) continue;
    const { state, highlights } = battle;
    if (!state.activation) battle.handle({ type: "chooseFighter", fighterId: nextOf(battle) });
    else if (highlights.aims[0]) battle.handle({ type: "pointAtFighter", fighterId: highlights.aims[0].fighterId });
    else {
      const to = stepsWalked(state.activation) === 0 ? towardsEnemies(battle) : null;
      battle.handle(to ? { type: "pointAtCell", at: to } : { type: "endActivation" });
    }
  }
}

/** Once all have got to where they were sent, sends everybody to the nearest of the enemy, seen or not. */
function goForThem(battle: TacticalBattle): void {
  const { state, sideId } = battle;
  const own = state.battle.fighters.filter((fighter) => fighter.sideId === sideId && fighter.woundsLeft > 0);
  if (own.some((fighter) => fighter.route.length > 0)) return;
  const [first] = own;
  if (!first) throw new Error("Nobody is left to send");
  const farness = ({ at }: BattleFighter) => Math.hypot(at.x - first.at.x, at.z - first.at.z);
  const [nearest] = state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && fighter.woundsLeft > 0).toSorted((a, b) => farness(a) - farness(b));
  if (!nearest) throw new Error("Nobody is left to go for");
  battle.handle({ type: "pickEverybody" });
  battle.handle({ type: "pointAtCell", at: nearest.at });
}

/** The first of the player's own who can still act this round. */
export function nextOf({ state, sideId }: TacticalBattle): string {
  const next = state.battle.fighters.find((fighter) => fighter.sideId === sideId && fighter.woundsLeft > 0 && !state.spent.includes(fighter.id));
  if (!next) throw new Error("Nobody is left to act");
  return next.id;
}

/** Where whoever acts walks to come nearer to the nearest of the enemy, seen or not, round whatever stands between them; null where they get no nearer, or by less than what a click on themselves is. */
function towardsEnemies(battle: TacticalBattle): Point | null {
  const { state, sideId } = battle;
  const { context } = battle["deps"].session;
  const acting = state.battle.fighters.find(({ id }) => id === state.activation?.fighterId);
  if (!acting) return null;
  const farness = ({ at }: BattleFighter) => metresBetween(at, acting.at);
  const [nearest] = state.battle.fighters.filter((fighter) => fighter.sideId !== sideId && fighter.woundsLeft > 0).toSorted((a, b) => farness(a) - farness(b));
  const walk = nearest && walkTowards(state.battle, acting, nearest.at, context.tactics.means(acting, state.battle).steps, context);
  return walk && !context.space.treadsOn(walk.to, acting.at) ? walk.to : null;
}
