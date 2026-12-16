import type { BattleRefusal } from "../../domain/battle/battleRefusal";
import type { Activity, BattleFighterId, BattleSide, BattleState, SideId } from "../../domain/battle/battleState";
import { isStanding } from "../../domain/battle/battleState";
import type { TerrainType } from "../../domain/model/battlefield";
import type { StatDefinition } from "../../domain/model/stats";
import type { WarbandType } from "../../domain/model/warband";
import type { Commander, SkirmishIntent } from "./skirmishIntent";

export interface ChoiceModel {
  readonly label: string;
  readonly chosen: boolean;
  readonly intent: SkirmishIntent;
}

export interface StatModel {
  readonly label: string;
  readonly value: number;
}

/** A kind of fighter a side can set down. */
export interface RecruitCardModel {
  readonly name: string;
  readonly stats: readonly StatModel[];
  readonly intent: SkirmishIntent;
}

/** A fighter on the board, as its side's panel shows it. */
export interface FighterCardModel {
  readonly id: BattleFighterId;
  readonly name: string;
  readonly kind: string;
  readonly woundsLeft: number;
  readonly wounds: number;
  readonly activity: Activity;
  readonly doing: string;
  readonly chosen: boolean;
  readonly intent: SkirmishIntent;
}

export interface SideModel {
  readonly id: SideId;
  /** The side's place in the order of sides, which colours it. */
  readonly index: number;
  readonly title: string;
  readonly warbandName: string;
  readonly commander: Commander;
  readonly commanders: readonly ChoiceModel[];
  readonly warbands: readonly ChoiceModel[];
  readonly recruits: readonly RecruitCardModel[];
  readonly fighters: readonly FighterCardModel[];
  readonly standingLabel: string;
  readonly selectAll: SkirmishIntent | null;
  readonly clear: SkirmishIntent;
}

export interface SkirmishViewModel {
  readonly terrains: readonly ChoiceModel[];
  readonly newBoard: SkirmishIntent;
  readonly sides: readonly SideModel[];
  readonly paused: boolean;
  readonly pauseLabel: string;
  readonly togglePause: SkirmishIntent;
  /** Bombs to drop on the board, chosen while armed. */
  readonly bomb: ChoiceModel;
  readonly banner: string | null;
  readonly notice: string | null;
  readonly hint: string;
}

export interface SkirmishSnapshot {
  readonly content: { readonly terrains: readonly TerrainType[]; readonly warbandTypes: readonly WarbandType[]; readonly stats: readonly StatDefinition[] };
  readonly terrainId: string;
  readonly state: BattleState;
  readonly commanders: ReadonlyMap<SideId, Commander>;
  readonly chosen: ReadonlySet<BattleFighterId>;
  readonly paused: boolean;
  readonly bombArmed: boolean;
  readonly notice: string | null;
}

const SIDE_TITLES: Readonly<Record<string, string>> = { south: "South", north: "North" };
const COMMANDER_LABELS: Readonly<Record<Commander, string>> = { player: "You", computer: "Computer" };
const DOINGS: Readonly<Record<Activity, string>> = { idle: "Standing", moving: "Walking", striking: "Fighting", down: "Down" };

/** What the skirmish screen's panels show, in words. */
export function skirmishModel(snapshot: SkirmishSnapshot): SkirmishViewModel {
  const { content, state, paused } = snapshot;
  const winner = state.sides.find((side) => side.id === state.winner);
  return {
    terrains: content.terrains.map((terrain) => ({ label: terrain.name, chosen: terrain.id === snapshot.terrainId, intent: { type: "chooseTerrain", terrainId: terrain.id } })),
    newBoard: { type: "newBoard" },
    sides: state.sides.map((side, index) => sideModel(side, index, snapshot)),
    paused,
    pauseLabel: paused ? "Fight" : "Pause",
    togglePause: { type: "togglePause" },
    bomb: { label: "Bomb", chosen: snapshot.bombArmed, intent: { type: "armBomb" } },
    banner: winner ? `${sideTitle(winner)} wins: ${winner.name} hold the field.` : null,
    notice: snapshot.notice,
    hint: hint(snapshot),
  };
}

function sideModel(side: BattleSide, index: number, snapshot: SkirmishSnapshot): SideModel {
  const { content, state } = snapshot;
  const type = content.warbandTypes.find((candidate) => candidate.id === side.warbandTypeId);
  const commander = snapshot.commanders.get(side.id) ?? "computer";
  const fighters = state.fighters.filter((fighter) => fighter.sideId === side.id);
  const standing = fighters.filter(isStanding).length;
  return {
    id: side.id,
    index,
    title: sideTitle(side),
    warbandName: side.name,
    commander,
    commanders: (["player", "computer"] as const).map((choice) => ({ label: COMMANDER_LABELS[choice], chosen: choice === commander, intent: { type: "setCommander", sideId: side.id, commander: choice } })),
    warbands: content.warbandTypes.map((candidate) => ({ label: candidate.name, chosen: candidate.id === side.warbandTypeId, intent: { type: "chooseWarband", sideId: side.id, warbandTypeId: candidate.id } })),
    recruits: (type?.recruits ?? []).map((recruit) => ({
      name: recruit.name,
      stats: content.stats.map((stat) => ({ label: stat.label, value: recruit.stats[stat.id] ?? 0 })),
      intent: { type: "addFighter", sideId: side.id, recruitId: recruit.id },
    })),
    fighters: fighters.map((fighter) => ({
      id: fighter.id,
      name: fighter.name,
      kind: type?.recruits.find((recruit) => recruit.id === fighter.recruitId)?.name ?? fighter.recruitId,
      woundsLeft: fighter.woundsLeft,
      wounds: fighter.wounds,
      activity: fighter.activity,
      doing: DOINGS[fighter.activity],
      chosen: snapshot.chosen.has(fighter.id),
      intent: { type: "pointAtFighter", fighterId: fighter.id, add: false },
    })),
    standingLabel: fighters.length === 0 ? "No fighters yet" : `${standing} of ${fighters.length} standing`,
    selectAll: commander === "player" && standing > 0 ? { type: "selectSide", sideId: side.id } : null,
    clear: { type: "clearSide", sideId: side.id },
  };
}

function sideTitle(side: BattleSide): string {
  return SIDE_TITLES[side.id] ?? side.id;
}

/** What clicking does now, in a line. */
function hint({ state, commanders, chosen, bombArmed }: SkirmishSnapshot): string {
  if (bombArmed) return "Click the board to drop a bomb there. Click Bomb again to put bombs away.";
  if (chosen.size > 0) return "Click the ground to move there, or an enemy to attack. Shift-click adds a fighter.";
  const yours = state.sides.filter((side) => commanders.get(side.id) === "player");
  if (yours.length === 0) return "The computer commands both sides: watch them fight.";
  if (!state.fighters.some((fighter) => yours.some((side) => side.id === fighter.sideId))) return "Add fighters from the cards of each side.";
  return "Click one of your fighters to choose it.";
}

/** A sentence a player can read for any refusal in battle. */
export function describeBattleRefusal(refusal: BattleRefusal): string {
  switch (refusal.code) {
    case "unknownSide":
      return "There is no such side.";
    case "unknownRecruit":
      return "That warband has no such fighter.";
    case "unknownFighter":
      return "That fighter isn't on the board.";
    case "notYourFighter":
      return "That fighter isn't yours to command.";
    case "fighterDown":
      return "That fighter is down.";
    case "notAnEnemy":
      return "That fighter is on the same side.";
    case "noRoom":
      return "There is no room there.";
    case "unreachable":
      return "No way leads there.";
    case "offBoard":
      return "That is off the board.";
  }
}
