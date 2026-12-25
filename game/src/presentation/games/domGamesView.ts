import type { GamesIntent, GamesScreenModel, GamesView, GamesViewModel, SavedGameCardModel, StartsModel, WarbandChoiceModel } from "../../application/games/gamesView";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import { el } from "../dom/elements";
import { logo } from "../dom/logo";
import { optionSwitch } from "../dom/optionSwitch";
import { figureSvg } from "./figure";
import "../dom/styles.css";
import "./games.css";

/** How tall figures stand on a saved game's card and on a warband's card. */
const EMBLEM_HEIGHT = 96;
const FIGURE_HEIGHT = 84;

/** When a game was last played, in the player's own time. */
const PLAYED_AT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Draws the games screen into a DOM element and reports clicks as intents. */
export class DomGamesView implements GamesView {
  private readonly listeners = new Set<(intent: GamesIntent) => void>();
  private readonly root: HTMLElement;
  private readonly logo = logo();
  private busy = false;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  render(model: GamesViewModel): void {
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset["focus"] : undefined;
    this.busy = model.busy;
    this.root.replaceChildren(this.layout(model));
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
      { className: model.busy ? "app games-app busy" : "app games-app", attrs: { "aria-busy": String(model.busy) } },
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
          el("div", { className: "slots" }, ...screen.games.map((game) => this.slot(game)), this.newGameSlot()),
          el("div", { className: "games-actions" }, this.button("Main menu", { type: "back" }, "button button-quiet")),
        ];
      case "choose":
        return [
          el("h1", { className: "fell games-heading" }, "Choose your warband"),
          ...(screen.starts ? [this.starts(screen.starts)] : []),
          el("div", { className: "bands" }, ...screen.warbands.map((warband) => this.band(warband))),
          el("div", { className: "games-actions" }, this.button("Back", { type: "back" }, "button button-quiet")),
        ];
    }
  }

  private slot(game: SavedGameCardModel): HTMLElement {
    const actions = game.confirmingDelete
      ? el(
        "div",
        { className: "slot-confirm" },
        el("p", { className: "ember" }, "Delete this game for good?"),
        el("div", { className: "slot-buttons" }, this.button("Delete", { type: "delete", gameId: game.gameId }, "button button-danger"), this.button("Keep", { type: "keep" }, "button button-quiet")),
      )
      : el(
        "div",
        { className: "slot-buttons" },
        this.button("Continue", { type: "continue", gameId: game.gameId }, "button button-primary"),
        this.button("Delete", { type: "askDelete", gameId: game.gameId }, "button button-quiet button-small", `Delete ${game.warbandName}`),
      );
    return el(
      "article",
      { className: "slot", attrs: { "data-game": game.gameId, "aria-label": game.warbandName } },
      el("div", { className: "slot-emblem" }, game.emblem ? figureSvg(game.emblem, EMBLEM_HEIGHT) : null),
      el(
        "div",
        { className: "slot-text" },
        el("h2", { className: "fell" }, game.warbandName),
        el("p", {}, game.battlesLabel),
        el("p", { className: "muted small" }, `Last played ${PLAYED_AT.format(game.savedAt)}`),
      ),
      actions,
    );
  }

  private newGameSlot(): HTMLElement {
    const button = this.button("New game", { type: "newGame" }, "slot slot-new");
    button.prepend(el("span", { className: "slot-plus", attrs: { "aria-hidden": "true" } }));
    return button;
  }

  /** How the band sets out, chosen before the band itself, and what that means. */
  private starts({ choices, note }: StartsModel): HTMLElement {
    const chosen = choices.find((choice) => choice.chosen)?.id ?? "";
    return el(
      "div",
      { className: "band-starts" },
      optionSwitch("How the band starts", choices, chosen, (startId) => this.emit({ type: "chooseStart", startId })),
      el("p", { className: "muted" }, note),
    );
  }

  private band(warband: WarbandChoiceModel): HTMLElement {
    return el(
      "article",
      { className: "band", attrs: { "data-warband": warband.warbandTypeId, "aria-label": warband.name } },
      el("h2", { className: "fell band-name" }, warband.name),
      el("p", { className: "band-tagline" }, warband.tagline),
      el("div", { className: "band-figures" }, ...warband.figures.map((figure) => figureSvg(figure, FIGURE_HEIGHT))),
      el("p", { className: "band-roster muted" }, warband.rosterLabel),
      el(
        "ul",
        { className: "band-abilities" },
        ...warband.abilities.map((ability) => el("li", {}, el("span", { className: "band-ability-name" }, ability.name), el("span", { className: "muted" }, ability.rule))),
      ),
      this.button(warband.chooseLabel, { type: "pick", warbandTypeId: warband.warbandTypeId }, "button button-primary band-choose"),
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
