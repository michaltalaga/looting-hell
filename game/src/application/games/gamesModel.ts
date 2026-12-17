import type { FighterLook } from "../../domain/model/look";
import type { RecruitType, WarbandType } from "../../domain/model/warband";
import { findRecruit } from "../../domain/model/warband";
import type { SavedGame } from "../../domain/ports/gameLibrary";
import type { CampaignContext } from "../campaignContext";
import { plural } from "../view/words";
import type { FigureModel, GamesScreenModel, GamesViewModel, SavedGameCardModel, WarbandChoiceModel } from "./gamesView";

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
}

export const GAMES_ARRIVAL: GamesState = { stage: "loading", games: [], confirming: null, busy: false, signedIn: null, notice: null };

export const GUEST_NOTE = "You're playing as a guest: this browser keeps your games only while it keeps its cookie. Sign in to keep them for good.";
export const UNREACHABLE = "Your games couldn't be reached. Check your connection and try again.";

/** Colours for a look's missing clothes, and for a fighter type that has no look yet. */
const PLAIN = { skin: "#d9a882", cloth: "#6b5b48", feet: "#3a2a1e" } as const;

export function gamesViewModel(state: GamesState, context: CampaignContext): GamesViewModel {
  return { screen: screenModel(state, context), busy: state.busy, notice: state.notice };
}

function screenModel(state: GamesState, context: CampaignContext): GamesScreenModel {
  switch (state.stage) {
    case "loading":
      return { kind: "loading" };
    case "failed":
      return { kind: "failed", message: UNREACHABLE };
    case "choose":
      return { kind: "choose", warbands: context.theme.warbandTypes.map((type) => warbandChoice(type, context)) };
    case "list":
      return { kind: "list", games: state.games.map((game) => savedGameCard(game, state, context)), guestNote: state.signedIn === false ? GUEST_NOTE : null };
  }
}

function savedGameCard(game: SavedGame, state: GamesState, context: CampaignContext): SavedGameCardModel {
  const type = context.theme.warbandTypes.find((candidate) => candidate.id === game.warbandTypeId);
  return {
    gameId: game.id,
    warbandName: game.warbandName,
    emblem: type ? (startingFigures(type).find((figure) => figure.leader) ?? startingFigures(type)[0] ?? null) : null,
    battlesLabel: game.battlesPlayed === 0 ? "No battles yet" : `${plural(game.battlesPlayed, "battle", "battles")} fought`,
    savedAt: game.savedAt,
    confirmingDelete: state.confirming === game.id,
  };
}

function warbandChoice(type: WarbandType, context: CampaignContext): WarbandChoiceModel {
  return {
    warbandTypeId: type.id,
    name: type.name,
    tagline: type.tagline,
    figures: startingFigures(type),
    rosterLabel: rosterLabel(type),
    abilities: type.abilities.flatMap((grant) => {
      const ability = context.theme.abilities.find((candidate) => candidate.id === grant.id);
      return ability ? [{ name: ability.name, rule: ability.rule }] : [];
    }),
    chooseLabel: `Lead ${type.name}`,
  };
}

/** The warband's starting fighters, each as a figure. */
function startingFigures(type: WarbandType): FigureModel[] {
  return type.startingRoster.flatMap((starter) => {
    const recruit = findRecruit(type, starter.recruitId);
    return recruit ? [figure(starter.name, recruit)] : [];
  });
}

function figure(name: string, recruit: RecruitType): FigureModel {
  const look: FighterLook | undefined = recruit.look;
  const clothes = look?.clothes ?? {};
  const skirt = clothes["skirt"] ?? null;
  return {
    name,
    role: recruit.name,
    leader: !recruit.hireable,
    skin: look?.skin ?? PLAIN.skin,
    upper: clothes["shirt"] ?? PLAIN.cloth,
    lower: skirt ?? clothes["trousers"] ?? PLAIN.cloth,
    skirt: skirt !== null,
    armour: clothes["breastplate"] ?? null,
    feet: clothes["boots"] ?? PLAIN.feet,
    hat: (look?.hat ?? null) !== null,
  };
}

/** Each kind of starting fighter once, in the order they first appear, with how many there are. */
function rosterLabel(type: WarbandType): string {
  const counts = new Map<string, number>();
  for (const starter of type.startingRoster) {
    const name = findRecruit(type, starter.recruitId)?.name ?? starter.recruitId;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => (count === 1 ? name : `${name} ×${count}`)).join(", ");
}
