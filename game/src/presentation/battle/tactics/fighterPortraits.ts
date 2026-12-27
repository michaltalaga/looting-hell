import type { TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import type { TacticalFighterCard, TacticalViewModel } from "../../../application/battle/tactics/tacticalModel";
import type { BattleFighterId } from "../../../domain/battle/battleState";
import { actionButton, el } from "../../dom/elements";
import { woundMeter } from "../battleViewport";
import type { FighterDetails } from "./fighterDetails";
import "./fighterPortraits.css";

/** What the list of portraits asks of the screen it is on. */
export interface PortraitsHost {
  readonly emit: (intent: TacticalIntent) => void;
  /** Brings a fighter into the middle of the view. */
  readonly goTo: (fighterId: BattleFighterId) => void;
  /** The address of a fighter's portrait as the battle is drawn now, or null where there is none. */
  readonly portraitOf: (fighterId: BattleFighterId) => string | null;
  /** Everything about a fighter, to be opened from the list. */
  readonly details: Pick<FighterDetails, "button" | "openOn" | "turnTo">;
}

/** What it shows of the battle. */
export type PortraitsModel = Pick<TacticalViewModel, "fighters" | "enemiesLabel" | "pickEverybody">;

/** One fighter's place in the list, which stays while what it shows changes: a second click, or a pointer resting on it, is never lost. */
interface Tile {
  readonly element: HTMLButtonElement;
  card: TacticalFighterCard;
  portrait: string | null | undefined;
  shown: string;
}

/**
 * The player's fighters as small portraits, all of them always in the same places: a click picks one, with Shift beside
 * those picked already, a double click goes to them on the board, and a right click opens their details. Under them
 * stands who the one pointed at is, or else the one picked, and what they are doing.
 */
export class FighterPortraits {
  readonly element: HTMLElement;
  private readonly host: PortraitsHost;
  private readonly grid = el("div", { className: "portraits" });
  private readonly caption = el("p", { className: "portraits-caption", attrs: { "aria-hidden": "true" } });
  private readonly foot = el("div", { className: "tactics-foot" });
  private tiles: ReadonlyMap<BattleFighterId, Tile> = new Map();
  private pointedAt: BattleFighterId | null = null;
  private footShown = "";

  constructor(host: PortraitsHost) {
    this.host = host;
    this.element = el("section", { className: "side-panel", attrs: { "aria-label": "Your fighters" } }, this.grid, el("div", { className: "portraits-told" }, this.caption, host.details.button), this.foot);
    // A click leaves the keys with the board, so that Tab goes on to the next fighter after it.
    this.element.addEventListener("mousedown", (event) => event.preventDefault());
  }

  show({ fighters, enemiesLabel, pickEverybody }: PortraitsModel): void {
    if (fighters.map(({ id }) => id).join() !== [...this.tiles.keys()].join()) this.lay(fighters);
    for (const card of fighters) this.update(this.tiles.get(card.id) as Tile, card);
    this.tell();
    const foot = JSON.stringify([enemiesLabel, pickEverybody]);
    if (foot === this.footShown) return;
    this.footShown = foot;
    this.foot.replaceChildren(
      el("p", { className: "tactics-enemies", attrs: { "data-testid": "enemies" } }, enemiesLabel),
      ...(pickEverybody ? [actionButton(pickEverybody, this.host.emit, "other")] : []),
    );
  }

  /** Has everybody's portrait looked up again, once the battle is drawn another way. */
  redraw(): void {
    for (const tile of this.tiles.values()) this.picture(tile);
  }

  private lay(fighters: readonly TacticalFighterCard[]): void {
    this.tiles = new Map(fighters.map((card) => [card.id, { element: this.tile(card.id), card, portrait: undefined, shown: "" }]));
    this.grid.replaceChildren(...[...this.tiles.values()].map(({ element }) => element));
  }

  private tile(id: BattleFighterId): HTMLButtonElement {
    const element = el("button", { attrs: { type: "button", "data-fighter": id }, onClick: ({ shiftKey }) => this.choose(id, shiftKey) }, el("span", { className: "portrait", attrs: { "aria-hidden": "true" } }));
    element.addEventListener("dblclick", () => this.host.goTo(id));
    element.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      this.host.details.openOn(id);
    });
    for (const [come, go] of [["pointerenter", "pointerleave"], ["focus", "blur"]] as const) {
      element.addEventListener(come, () => this.pointAt(id));
      element.addEventListener(go, () => this.pointAt(null));
    }
    return element;
  }

  private choose(id: BattleFighterId, add: boolean): void {
    const intent = this.tiles.get(id)?.card.intent;
    if (intent) this.host.emit(intent.type === "chooseFighter" ? { ...intent, add } : intent);
    // Also one who can't be chosen now, having acted or fallen.
    this.host.details.turnTo(id);
  }

  private pointAt(id: BattleFighterId | null): void {
    this.pointedAt = id;
    this.tell();
  }

  private update(tile: Tile, card: TacticalFighterCard): void {
    tile.card = card;
    if (tile.portrait === undefined) this.picture(tile);
    const shown = JSON.stringify(card);
    if (tile.shown === shown) return;
    tile.shown = shown;
    const { element } = tile;
    element.className = `tactics-chip standing-${card.standing}${card.chosen ? " chosen" : ""}`;
    element.setAttribute("aria-pressed", String(card.chosen));
    element.setAttribute("aria-disabled", String(card.intent === null));
    element.title = card.weapons.length > 0 ? `${card.kind}: ${card.weapons.join(", ")}` : card.kind;
    element.replaceChildren(
      element.firstChild as Node,
      el("span", { className: "chip-name unseen" }, card.name),
      woundMeter(card.woundsLeft, card.wounds, "chip-wounds"),
      el("span", { className: "chip-doing unseen" }, card.status),
    );
  }

  /** Puts a fighter's portrait in its place; one with none shows how their name begins. */
  private picture(tile: Tile): void {
    const portrait = this.host.portraitOf(tile.card.id);
    if (portrait === tile.portrait) return;
    tile.portrait = portrait;
    tile.element.querySelector(".portrait")?.replaceChildren(portrait ? el("img", { attrs: { src: portrait, alt: "", draggable: "false" } }) : tile.card.name.slice(0, 1));
  }

  /** Says who is pointed at, or picked, and what they are doing. */
  private tell(): void {
    const cards = [...this.tiles.values()].map(({ card }) => card);
    const chosen = cards.filter((card) => card.chosen);
    const told = cards.find(({ id }) => id === this.pointedAt) ?? (chosen.length === 1 ? chosen[0] : undefined);
    const [who, what] = told ? [told.name, told.status] : [chosen.length > 1 ? `${chosen.length} picked` : "", ""];
    if (this.caption.textContent !== `${who}${what}`) this.caption.replaceChildren(el("span", {}, who), el("span", {}, what));
  }
}
