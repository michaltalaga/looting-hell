import type { StartingFighter, WarbandType } from "../../domain/model/warband";
import { findRecruit } from "../../domain/model/warband";
import type { SavedGame } from "../../domain/ports/gameLibrary";
import type { BandStart } from "../../domain/rules/bandStart";
import type { CampaignContext } from "../campaignContext";
import { figureInBand, figureOf } from "../figures";
import { fundsToStart } from "../newCampaign";
import { campaignTime, money } from "../view/words";
import type { BandMemberModel, GamesScreenModel, GamesViewModel, SavedGameCardModel, StartsModel, WarbandChoiceModel } from "./gamesView";

/** Where the games screen is: waiting for the list, showing it, choosing a new game's warband, or unable to reach the games. */
export type GamesStage = "loading" | "list" | "choose" | "failed";

export interface GamesState {
  readonly stage: GamesStage;
  readonly games: readonly SavedGame[];
  /** The game the player asked to delete and hasn't confirmed yet. */
  readonly confirming: string | null;
  readonly busy: boolean;
  /** Unknown until the site answers. */
  readonly signedIn: boolean | null;
  readonly notice: string | null;
  /** How the player has their next band start; null until they choose. */
  readonly startId: string | null;
}

export const GAMES_ARRIVAL: GamesState = { stage: "loading", games: [], confirming: null, busy: false, signedIn: null, notice: null, startId: null };

export const GUEST_NOTE = "You're playing as a guest: this browser keeps your games only while it keeps its cookie. Sign in to keep them for good.";
export const UNREACHABLE = "Your games couldn't be reached. Check your connection and try again.";

/** The start the player chose, or the usual one. */
export function chosenStart(state: GamesState, starts: readonly BandStart[]): BandStart {
  const start = starts.find(({ id }) => id === state.startId) ?? starts[0];
  if (!start) throw new Error("A band needs a way to start");
  return start;
}

export function gamesViewModel(state: GamesState, context: CampaignContext, starts: readonly BandStart[]): GamesViewModel {
  return { screen: screenModel(state, context, starts), busy: state.busy, notice: state.notice };
}

function screenModel(state: GamesState, context: CampaignContext, starts: readonly BandStart[]): GamesScreenModel {
  switch (state.stage) {
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed", message: UNREACHABLE };
    case "choose": {
      const start = chosenStart(state, starts);
      return { kind: "choose", warbands: context.theme.warbandTypes.map((type) => warbandChoice(type, start, context)), starts: startsModel(start, starts) };
    }
    case "list":
      return { kind: "list", games: state.games.map((game) => savedGameCard(game, state, context)), guestNote: state.signedIn === false ? GUEST_NOTE : null };
  }
}

/** The starts side by side; with one alone there is nothing to choose. */
function startsModel(chosen: BandStart, starts: readonly BandStart[]): StartsModel | null {
  return starts.length < 2 ? null : { choices: starts.map(({ id, name }) => ({ id, name, chosen: id === chosen.id })), note: chosen.note };
}

function savedGameCard(game: SavedGame, state: GamesState, context: CampaignContext): SavedGameCardModel {
  const type = context.theme.warbandTypes.find((candidate) => candidate.id === game.warbandTypeId);
  return {
    gameId: game.id,
    warbandTypeId: game.warbandTypeId,
    warbandName: game.warbandName,
    band: type ? game.band.map((fighter) => ({ recruitId: fighter.recruitId, lastingInjuries: fighter.lastingInjuries ?? [], figure: figureInBand(fighter.name, fighter, type), recovering: fighter.recovering })) : [],
    fundsLabel: game.funds === null ? null : money(game.funds, context),
    timeLabel: campaignTime(game.battlesPlayed),
    savedAt: game.savedAt,
    confirmingDelete: state.confirming === game.id,
  };
}

function warbandChoice(type: WarbandType, start: BandStart, context: CampaignContext): WarbandChoiceModel {
  const roster = start.roster(type);
  return {
    warbandTypeId: type.id,
    name: type.name,
    tagline: type.tagline,
    band: startingBand(type, roster),
    fundsLabel: money(fundsToStart(context, type, start), context),
    rosterLabel: rosterLabel(type, roster),
    abilities: type.abilities.flatMap((grant) => {
      const ability = context.theme.abilities.find((candidate) => candidate.id === grant.id);
      return ability ? [{ name: ability.name, rule: ability.rule }] : [];
    }),
    chooseLabel: `Lead ${type.name}`,
  };
}

function startingBand(type: WarbandType, roster: readonly StartingFighter[]): BandMemberModel[] {
  return roster.flatMap(({ name, recruitId }) => {
    const recruit = findRecruit(type, recruitId);
    return recruit ? [{ recruitId, lastingInjuries: [], figure: figureOf(name, recruit), recovering: false }] : [];
  });
}

/** Each kind of starting fighter once, in the order they first appear, with how many there are. */
function rosterLabel(type: WarbandType, roster: readonly StartingFighter[]): string {
  const counts = new Map<string, number>();
  for (const starter of roster) {
    const name = findRecruit(type, starter.recruitId)?.name ?? starter.recruitId;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => (count === 1 ? name : `${name} ×${count}`)).join(", ");
}
