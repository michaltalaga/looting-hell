import type { Unsubscribe } from "../../domain/ports/eventBus";

/** What the player asks for on the games screen. */
export type GamesIntent =
  | { readonly type: "continue"; readonly gameId: string }
  | { readonly type: "askDelete"; readonly gameId: string }
  | { readonly type: "delete"; readonly gameId: string }
  | { readonly type: "keep" }
  | { readonly type: "newGame" }
  | { readonly type: "pick"; readonly warbandTypeId: string }
  | { readonly type: "back" }
  | { readonly type: "signIn" }
  | { readonly type: "retry" };

/** A fighter drawn as a small painted figure, in the colours of their look. */
export interface FigureModel {
  readonly name: string;
  /** What kind of fighter they are, such as the warband's leader or a hireling. */
  readonly role: string;
  readonly leader: boolean;
  readonly skin: string;
  readonly upper: string;
  readonly lower: string;
  /** Whether the lower colour is a skirt rather than trousers. */
  readonly skirt: boolean;
  readonly armour: string | null;
  readonly feet: string;
  readonly hat: boolean;
}

export interface SavedGameCardModel {
  readonly gameId: string;
  readonly warbandName: string;
  /** The warband's leader, standing for the warband; null for a warband the theme no longer has. */
  readonly emblem: FigureModel | null;
  readonly battlesLabel: string;
  /** When it was last played, in milliseconds since 1970; the view writes it in the player's own time. */
  readonly savedAt: number;
  readonly confirmingDelete: boolean;
}

export interface AbilityModel {
  readonly name: string;
  readonly rule: string;
}

export interface WarbandChoiceModel {
  readonly warbandTypeId: string;
  readonly name: string;
  readonly tagline: string;
  readonly figures: readonly FigureModel[];
  /** Who it starts with, such as "Matriarch, Rioter ×4, Brute". */
  readonly rosterLabel: string;
  readonly abilities: readonly AbilityModel[];
  readonly chooseLabel: string;
}

export type GamesScreenModel =
  | { readonly kind: "loading" }
  | { readonly kind: "list"; readonly games: readonly SavedGameCardModel[]; readonly guestNote: string | null }
  | { readonly kind: "choose"; readonly warbands: readonly WarbandChoiceModel[] }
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
