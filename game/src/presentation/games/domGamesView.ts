import type { BandMemberModel, GamesIntent, GamesScreenModel, GamesView, GamesViewModel, SavedGameCardModel, StartsModel, WarbandChoiceModel } from "../../application/games/gamesView";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { bandTogether, nobodyTogether } from "../camp/bandTogether";
import type { StandingBand } from "../camp/bandTogether";
import type { CampStyle, CampStyles } from "../camp/campStyles";
import { SideBySide } from "../camp/sideBySide";
import { el, HOURGLASS_ICON, icon } from "../dom/elements";
import { goldIcon } from "../dom/goldIcon";
import { logo } from "../dom/logo";
import { optionSwitch } from "../dom/optionSwitch";
import "../dom/styles.css";
import "./games.css";

const FACT_ICON_SIZE = 20;
/** The least a troop is wide, in pixels: what is told of it and its buttons. */
const LEAST_TROOP = 236;

/** When a game was last played, in the player's own time. */
const PLAYED_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** A band drawn, and who is in it. */
interface ShownBand {
  readonly members: string;
  readonly standing: StandingBand;
}

/** What the screen is drawn in: the game's look, and each warband's figures in it. */
export interface GamesStyle extends Pick<CampStyles, "settingFor"> {
  readonly chosen: Pick<CampStyle, "id">;
}

/** Draws the games screen into a DOM element, its bands and the ground they stand on in the game's look, and reports clicks as intents. */
export class DomGamesView implements GamesView {
  private readonly listeners = new Set<(intent: GamesIntent) => void>();
  private readonly root: HTMLElement;
  private readonly styles: GamesStyle;
  private readonly logo = logo();
  /** The bands on the screen, by their troop's id. */
  private bands: ReadonlyMap<string, ShownBand> = new Map();
  private readonly sideBySide = new SideBySide(LEAST_TROOP);
  private busy = false;

  constructor(root: HTMLElement, styles: GamesStyle) {
    this.root = root;
    this.styles = styles;
  }

  render(model: GamesViewModel): void {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset["focus"] : undefined;
    this.busy = model.busy;
    this.bands = this.bandsOf(model.screen);
    this.root.replaceChildren(this.layout(model));
    this.sideBySide.show(this.root.querySelector<HTMLElement>(".troops"), [...this.bands.values()].map(({ standing }) => standing));
    if (focused) [...this.root.querySelectorAll<HTMLElement>("[data-focus]")].find((element) => element.dataset["focus"] === focused)?.focus();
  }

  onIntent(listener: (intent: GamesIntent) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(intent: GamesIntent): void {
    for (const listener of [...this.listeners]) listener(intent);
  }

  private layout(model: GamesViewModel): HTMLElement {
    return el(
      "div",
      { className: model.busy ? "app games-app busy" : "app games-app", attrs: { "aria-busy": String(model.busy), "data-look": this.styles.chosen.id } },
      this.logo,
      model.notice ? el("div", { className: "notice", attrs: { role: "alert" } }, model.notice) : null,
      el("main", { className: "games", attrs: { "data-testid": `games-${model.screen.kind}` } }, ...this.screen(model.screen)),
    );
  }

  private screen(screen: GamesScreenModel): Node[] {
    switch (screen.kind) {
      case "loading":
        return [el("p", { className: "games-waiting muted" }, "Opening your games…")];
      case "failed":
        return [
          el("h1", { className: "fell games-heading" }, "Your games"),
          el("p", { className: "games-problem" }, screen.message),
          el("div", { className: "games-actions" }, this.button("Try again", { type: "retry" }, "button button-primary"), this.button("Main menu", { type: "back" }, "button button-quiet")),
        ];
      case "list":
        return [
          el("h1", { className: "fell games-heading" }, "Your games"),
          ...(screen.guestNote ? [el("div", { className: "guest-note" }, el("p", {}, screen.guestNote), this.button("Sign in", { type: "signIn" }))] : []),
          screen.games.length > 0 ? inLine(screen.games.map((game) => this.savedGame(game))) : el("p", { className: "games-waiting" }, "No warband of yours stands before Hell yet."),
          el("div", { className: "games-actions" }, this.button("New game", { type: "newGame" }), this.button("Main menu", { type: "back" }, "button button-quiet")),
        ];
      case "choose":
        return [
          el("h1", { className: "fell games-heading" }, "Choose your warband"),
          inLine(screen.warbands.map((warband) => this.warband(warband))),
          el("div", { className: "games-actions" }, this.button("Back", { type: "back" }, "button button-quiet"), screen.starts && this.starts(screen.starts)),
        ];
    }
  }

  private savedGame(game: SavedGameCardModel): HTMLElement {
    const goOn: GamesIntent = { type: "continue", gameId: game.gameId };
    const actions = game.confirmingDelete
      ? [
        el("p", { className: "ember" }, "Delete this game for good?"),
        this.button("Delete", { type: "delete", gameId: game.gameId }, "button button-danger"),
        this.button("Keep", { type: "keep" }, "button button-quiet"),
      ]
      : [
        this.button("Continue", goOn, "button button-primary"),
        this.button("Delete", { type: "askDelete", gameId: game.gameId }, "button button-quiet", `Delete ${game.warbandName}`),
      ];
    return el(
      "article",
      { className: "troop", attrs: { "data-game": game.gameId, "aria-label": game.warbandName } },
      this.troopPicture(game.gameId, game.confirmingDelete ? null : goOn),
      el("h2", { className: "fell troop-name" }, game.warbandName),
      el("div", { className: "troop-told" }, facts(game.fundsLabel, game.timeLabel), el("p", { className: "troop-played small" }, `Last played ${PLAYED_AT.format(game.savedAt)}`)),
      el("div", { className: "troop-actions" }, ...actions),
    );
  }

  /** How the band sets out, and what that means. */
  private starts({ choices, note }: StartsModel): HTMLElement {
    const chosen = choices.find((choice) => choice.chosen)?.id ?? "";
    return el(
      "div",
      { className: "band-starts" },
      optionSwitch("How the band starts", choices, chosen, (startId) => this.emit({ type: "chooseStart", startId })),
      el("p", {}, note),
    );
  }

  private warband(warband: WarbandChoiceModel): HTMLElement {
    const pick: GamesIntent = { type: "pick", warbandTypeId: warband.warbandTypeId };
    return el(
      "article",
      { className: "troop", attrs: { "data-warband": warband.warbandTypeId, "aria-label": warband.name } },
      this.troopPicture(warband.warbandTypeId, pick),
      el("h2", { className: "fell troop-name" }, warband.name),
      el(
        "div",
        { className: "troop-told" },
        el("p", { className: "troop-tagline" }, warband.tagline),
        facts(warband.fundsLabel, null),
        el("p", { className: "small" }, warband.rosterLabel),
        el("ul", { className: "troop-abilities small" }, ...warband.abilities.map(({ name, rule }) => el("li", {}, el("span", { className: "troop-ability" }, name), ` ${rule}`))),
      ),
      el("div", { className: "troop-actions" }, this.button(warband.chooseLabel, pick, "button button-primary")),
    );
  }

  /** A troop's whole band, which a click takes the player to, as its button does; to nothing while something else is asked of them. */
  private troopPicture(troopId: string, intent: GamesIntent | null): HTMLElement {
    return el(
      "div",
      {
        className: intent ? "troop-picture troop-picture-open" : "troop-picture",
        ...(intent ? { onClick: () => this.busy || this.emit(intent) } : {}),
      },
      this.bands.get(troopId)?.standing.element,
    );
  }

  /** The bands a screen shows. One that is there already, and in which nobody has changed, stays, so that it doesn't flicker. */
  private bandsOf(screen: GamesScreenModel): ReadonlyMap<string, ShownBand> {
    return new Map(
      troopsOf(screen).map(({ id, warbandTypeId, band }) => {
        const members = JSON.stringify(band);
        const there = this.bands.get(id);
        return [id, there?.members === members ? there : { members, standing: band.length > 0 ? bandTogether(this.styles.settingFor(warbandTypeId), band) : nobodyTogether() }];
      }),
    );
  }

  private button(label: string, intent: GamesIntent, className = "button", accessibleName?: string): HTMLButtonElement {
    const button = el(
      "button",
      {
        className,
        attrs: { type: "button", "data-focus": JSON.stringify(intent), ...(accessibleName ? { "aria-label": accessibleName } : {}) },
        onClick: () => this.emit(intent),
      },
      label,
    );
    button.disabled = this.busy;
    return button;
  }
}

/** Whoever stands on a screen: the bands of the saved games, or those to choose from. */
function troopsOf(screen: GamesScreenModel): readonly { readonly id: string; readonly warbandTypeId: string; readonly band: readonly BandMemberModel[] }[] {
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

const inLine = (troops: readonly HTMLElement[]) => el("div", { className: "troops" }, ...troops);

/** What a troop has and how far it has come, each with its sign. */
function facts(funds: string | null, time: string | null): HTMLElement {
  return el(
    "p",
    { className: "troop-facts num" },
    funds && el("span", { className: "troop-fact gold" }, goldIcon(FACT_ICON_SIZE), funds),
    time && el("span", { className: "troop-fact" }, icon(HOURGLASS_ICON, FACT_ICON_SIZE), time),
  );
}
