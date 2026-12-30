import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { FigureModel } from "./figureModel";
import type { AbilityModel } from "./viewModel";

/** What the player asks for on the games screen. */
export type GamesIntent =
  | { readonly type: "continue"; readonly gameId: string }
  | { readonly type: "askDelete"; readonly gameId: string }
  | { readonly type: "delete"; readonly gameId: string }
  | { readonly type: "keep" }
  | { readonly type: "newGame" }
  | { readonly type: "chooseStart"; readonly startId: string }
  | { readonly type: "pick"; readonly warbandTypeId: string }
  | { readonly type: "back" }
  | { readonly type: "signIn" }
  | { readonly type: "retry" };

/** One of a band, as they stand with the others. */
export interface BandMemberModel {
  readonly recruitId: string;
  /** The injuries they carry for good, by id, which show on their figure. */
  readonly lastingInjuries: readonly string[];
  readonly figure: FigureModel;
  /** Whether they are hurt and miss battles. */
  readonly recovering: boolean;
}

export interface SavedGameCardModel {
  readonly gameId: string;
  readonly warbandTypeId: string;
  readonly warbandName: string;
  /** Everybody in it; nobody for a warband the theme no longer has. */
  readonly band: readonly BandMemberModel[];
  /** Null for a game too old to tell. */
  readonly fundsLabel: string | null;
  /** How far the campaign has come, such as "After 4 battles". */
  readonly timeLabel: string;
  /** When it was last played, in milliseconds since 1970; the view writes it in the player's own time. */
  readonly savedAt: number;
  readonly confirmingDelete: boolean;
}

export interface WarbandChoiceModel {
  readonly warbandTypeId: string;
  readonly name: string;
  readonly tagline: string;
  readonly band: readonly BandMemberModel[];
  /** The gold it sets out with. */
  readonly fundsLabel: string;
  /** Who it starts with, such as "Matriarch, Rioter ×4, Brute". */
  readonly rosterLabel: string;
  readonly abilities: readonly AbilityModel[];
  readonly chooseLabel: string;
}

/** A way a new band may start, such as with its leader only. */
export interface StartChoiceModel {
  readonly id: string;
  readonly name: string;
  readonly chosen: boolean;
}

/** The ways a new band may start, and what the one chosen means. */
export interface StartsModel {
  readonly choices: readonly StartChoiceModel[];
  readonly note: string;
  /** Whether only an admin is given them. */
  readonly forAdmin: boolean;
}

export type GamesScreenModel =
  | { readonly kind: "loading" }
  | { readonly kind: "list"; readonly games: readonly SavedGameCardModel[]; /** Said where there are none. */ readonly noGames: string; readonly guestNote: string | null }
  | { readonly kind: "choose"; readonly warbands: readonly WarbandChoiceModel[]; /** Null where there is nothing to choose. */ readonly starts: StartsModel | null }
  | { readonly kind: "failed"; readonly message: string };

export interface GamesViewModel {
  readonly screen: GamesScreenModel;
  /** Waiting for the store of games; the view takes no input meanwhile. */
  readonly busy: boolean;
  readonly notice: string | null;
}

/** The presentation interface for the screen where a player picks a saved game or starts a new one. */
export interface GamesView {
  render(model: GamesViewModel): void;
  onIntent(listener: (intent: GamesIntent) => void): Unsubscribe;
}
