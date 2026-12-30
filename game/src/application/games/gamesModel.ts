import type { StartingFighter, WarbandType } from "../../domain/model/warband";
import { findRecruit } from "../../domain/model/warband";
import type { SavedGame } from "../../domain/ports/gameLibrary";
import type { BandStart } from "../../domain/rules/bandStart";
import type { CampaignContext } from "../campaignContext";
import { fundsToStart } from "../newCampaign";
import { figureInBand, figureOf } from "../presenters/figures";
import { whoIsSeen } from "../presenters/whoIsSeen";
import { abilitiesOf, campaignTime, money } from "../presenters/words";
import type { BandMemberModel, GamesScreenModel, GamesViewModel, SavedGameCardModel, StartsModel, WarbandChoiceModel } from "../view/gamesView";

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
  /** How the player has their next band start. */
  readonly startId: string | null;
}

/** The ways a new band may start, and whether they are an admin's to choose from. */
export interface OfferedStarts {
  readonly starts: readonly BandStart[];
  readonly forAdmin: boolean;
}

export const GAMES_ARRIVAL: GamesState = { stage: "loading", games: [], confirming: null, busy: false, signedIn: null, notice: null, startId: null };

export const GUEST_NOTE = "You're playing as a guest: this browser keeps your games only while it keeps its cookie. Sign in to keep them for good.";
export const UNREACHABLE = "Your games couldn't be reached. Check your connection and try again.";

/** The start chosen, or the first where that one isn't offered. */
export function chosenStart(state: GamesState, { starts }: OfferedStarts): BandStart {
  const start = starts.find(({ id }) => id === state.startId) ?? starts[0];
  if (!start) throw new Error("A band needs a way to start");
  return start;
}

export function gamesViewModel(state: GamesState, context: CampaignContext, offered: OfferedStarts): GamesViewModel {
  return { screen: screenModel(state, context, offered), busy: state.busy, notice: state.notice };
}

function screenModel(state: GamesState, context: CampaignContext, offered: OfferedStarts): GamesScreenModel {
  switch (state.stage) {
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed", message: UNREACHABLE };
    case "choose": {
      const start = chosenStart(state, offered);
      return { kind: "choose", warbands: context.theme.warbandTypes.map((type) => warbandChoice(type, start, context)), starts: startsModel(start, offered) };
    }
    case "list":
      return { kind: "list", games: state.games.map((game) => savedGameCard(game, state, context)), noGames: context.theme.skin.noGames, guestNote: state.signedIn === false ? GUEST_NOTE : null };
  }
}

/** The starts side by side; with one alone there is nothing to choose. */
function startsModel(chosen: BandStart, { starts, forAdmin }: OfferedStarts): StartsModel | null {
  return starts.length < 2 ? null : { choices: starts.map(({ id, name }) => ({ id, name, chosen: id === chosen.id })), note: chosen.note, forAdmin };
}

function savedGameCard(game: SavedGame, state: GamesState, context: CampaignContext): SavedGameCardModel {
  const type = context.theme.warbandTypes.find((candidate) => candidate.id === game.warbandTypeId);
  return {
    gameId: game.id,
    warbandTypeId: game.warbandTypeId,
    warbandName: game.warbandName,
    band: type ? game.band.map((fighter) => ({ ...whoIsSeen(fighter), figure: figureInBand(fighter.name, fighter, type), recovering: fighter.recovering || fighter.swappedFor !== undefined })) : [],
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
    abilities: abilitiesOf(context, type.abilities),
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
