import type { BandMemberModel, GamesIntent, GamesScreenModel, GamesView, GamesViewModel, SavedGameCardModel, StartsModel, WarbandChoiceModel } from "../../application/view/gamesView";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { abilityList } from "../ui/parts/abilityList";
import { adminTools, forAdmin } from "../ui/parts/adminTools";
import { optionSwitch } from "../ui/parts/optionSwitch";
import { ways } from "../ui/parts/ways";
import type { ButtonMeaning, Child, Drawn, PieceOf } from "../ui/piece";
import { alert, box, button, card, drawing, headline, icon, keyOf, line, main, paragraph, title } from "../ui/pieces";
import type { Surface } from "../ui/surface";
import "./games.css";

/** When a game was last played, in the player's own time. */
const PLAYED_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** A band as it is to be drawn, by the troop it is on this screen. */
export interface Troop {
  readonly id: string;
  readonly warbandTypeId: string;
  readonly band: readonly BandMemberModel[];
}

/** Draws whole bands beside one another, everybody in all of them at one size. */
export interface BandsDrawn {
  /** What each of these is drawn as, by its troop's id. One that is drawn already, and in which nobody has changed, stays, so that it doesn't flicker. */
  of(troops: readonly Troop[]): ReadonlyMap<string, Drawn>;
  /** They are all in their places on the screen now, and may be made as large as those are. */
  place(): void;
}

/** What the screen is shown with. */
export interface GamesShownBy {
  readonly surface: Surface;
  readonly logo: Drawn;
  readonly bands: BandsDrawn;
}

/** The player's games, and the warbands to choose from, each with its whole band; clicks are told as intents. */
export class GamesScreen implements GamesView {
  private readonly listeners = new Set<(intent: GamesIntent) => void>();
  private readonly by: GamesShownBy;
  private bands: ReadonlyMap<string, Drawn> = new Map();
  private busy = false;

  constructor(by: GamesShownBy) {
    this.by = by;
  }

  render({ screen, busy, notice }: GamesViewModel): void {
    const { surface, logo, bands } = this.by;
    this.busy = busy;
    this.bands = bands.of(troopsOf(screen));
    surface.show(
      box(
        { name: busy ? "app games-app busy" : "app games-app", isBusy: busy },
        drawing(logo, "logo"),
        notice && alert({ name: "notice" }, notice),
        main({ name: "games", marks: { testid: `games-${screen.kind}` } }, ...this.screen(screen)),
      ),
    );
    bands.place();
  }

  onIntent(listener: (intent: GamesIntent) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(intent: GamesIntent): void {
    for (const listener of [...this.listeners]) listener(intent);
  }

  private screen(screen: GamesScreenModel): readonly Child[] {
    switch (screen.kind) {
      case "loading":
        return [paragraph({ name: "games-waiting muted" }, "Opening your games…")];
      case "failed":
        return [
          heading("Your games"),
          paragraph({ name: "games-problem" }, screen.message),
          ways({ left: [this.button("other", "Main menu", { type: "back" })], right: [this.button("onward", "Try again", { type: "retry" })] }),
        ];
      case "list":
        return [
          heading("Your games"),
          screen.guestNote && box({ name: "guest-note" }, paragraph({}, screen.guestNote), this.button("other", "Sign in", { type: "signIn" })),
          screen.games.length > 0 ? inLine(screen.games.map((game) => this.savedGame(game))) : paragraph({ name: "games-waiting" }, screen.noGames),
          ways({ left: [this.button("other", "Main menu", { type: "back" })], right: [this.button("make", "New game", { type: "newGame" })] }),
        ];
      case "choose":
        return [
          heading("Choose your warband"),
          inLine(screen.warbands.map((warband) => this.warband(warband))),
          ways({ left: [this.button("other", "Back", { type: "back" })], right: screen.starts && !screen.starts.forAdmin ? this.starts(screen.starts).toReversed() : [] }),
          screen.starts?.forAdmin && adminTools("band-starts", ...this.starts(screen.starts).map((one, at) => (at === 0 ? forAdmin(one) : one))),
        ];
    }
  }

  private savedGame({ gameId, warbandName, fundsLabel, timeLabel, savedAt, confirmingDelete }: SavedGameCardModel): PieceOf<"part"> {
    const goOn: GamesIntent = { type: "continue", gameId };
    const actions = confirmingDelete
      ? [paragraph({ name: "ember" }, "Delete this game for good?"), this.button("destroy", "Delete", { type: "delete", gameId }), this.button("other", "Keep", { type: "keep" })]
      : [this.button("onward", "Continue", goOn), this.button("destroy", "Delete", { type: "askDelete", gameId }, `Delete ${warbandName}`)];
    return card(
      { name: "troop", key: gameId, label: warbandName, marks: { game: gameId } },
      this.troopPicture(gameId, confirmingDelete ? null : goOn),
      title({ name: "heading troop-name" }, warbandName),
      box({ name: "troop-told" }, facts(fundsLabel, timeLabel), paragraph({ name: "troop-played small" }, `Last played ${PLAYED_AT.format(savedAt)}`)),
      box({ name: "troop-actions" }, ...actions),
    );
  }

  /** How the band sets out, to choose from, and what that means. */
  private starts({ choices, note }: StartsModel): readonly PieceOf<"part">[] {
    const chosen = choices.find((choice) => choice.chosen)?.id ?? "";
    return [box({ name: "start-choice" }, optionSwitch("How the band starts", choices, chosen, (startId) => this.emit({ type: "chooseStart", startId }))), paragraph({ name: "start-note small" }, note)];
  }

  private warband({ warbandTypeId, name, tagline, fundsLabel, rosterLabel, abilities, chooseLabel }: WarbandChoiceModel): PieceOf<"part"> {
    const pick: GamesIntent = { type: "pick", warbandTypeId };
    return card(
      { name: "troop", key: warbandTypeId, label: name, marks: { warband: warbandTypeId } },
      this.troopPicture(warbandTypeId, pick),
      title({ name: "heading troop-name" }, name),
      box({ name: "troop-told" }, paragraph({ name: "troop-tagline" }, tagline), facts(fundsLabel, null), paragraph({ name: "small" }, rosterLabel), abilityList(abilities)),
      box({ name: "troop-actions" }, this.button("onward", chooseLabel, pick)),
    );
  }

  /** A troop's whole band, which a click takes the player to, as its button does; to nothing while something else is asked of them. */
  private troopPicture(troopId: string, intent: GamesIntent | null): PieceOf<"part"> {
    const band = this.bands.get(troopId);
    return { ...box({ name: intent ? "troop-picture troop-picture-open" : "troop-picture" }, band && drawing(band)), press: intent ? () => this.busy || this.emit(intent) : undefined };
  }

  private button(meaning: ButtonMeaning, called: string, intent: GamesIntent, label?: string): PieceOf<"button"> {
    return button(meaning, { key: keyOf(intent), label, enabled: !this.busy, press: () => this.emit(intent) }, called);
  }
}

/** Whoever stands on a screen: the bands of the saved games, or those to choose from. */
function troopsOf(screen: GamesScreenModel): readonly Troop[] {
  switch (screen.kind) {
    case "list":
      return screen.games.map(({ gameId, warbandTypeId, band }) => ({ id: gameId, warbandTypeId, band }));
    case "choose":
      return screen.warbands.map(({ warbandTypeId, band }) => ({ id: warbandTypeId, warbandTypeId, band }));
    case "loading":
    case "failed":
      return [];
  }
}

const heading = (words: string): PieceOf<"part"> => headline({ name: "heading games-heading" }, words);
const inLine = (troops: readonly Child[]): PieceOf<"part"> => box({ name: "troops" }, ...troops);

/** What a troop has and how far it has come, each with its sign. */
const facts = (funds: string | null, time: string | null): PieceOf<"part"> => paragraph({ name: "troop-facts num" }, funds && line({ name: "troop-fact gold" }, funds), time && line({ name: "troop-fact" }, icon("earlier"), time));
