import type { TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import type { TacticalAction, TacticalFighterCard } from "../../../application/battle/tactics/tacticalModel";
import type { BattleFighterId } from "../../../domain/battle/battleState";
import { actionButton, el } from "../../dom/elements";
import { setTip } from "../../dom/tooltip/tip";
import { woundMeter } from "../battleViewport";
import type { FighterDetails } from "./fighterDetails";
import "./fighterPortraits.css";

/** What a list of portraits asks of the screen it is on. */
export interface PortraitsHost {
  readonly emit: (intent: TacticalIntent) => void;
  /** Somebody's portrait is pointed at, or nobody's any more: they are shown on the board. */
  readonly pointAt: (fighterId: BattleFighterId | null) => void;
  /** Brings a fighter into the middle of the view. */
  readonly goTo: (fighterId: BattleFighterId) => void;
  /** The address of a fighter's portrait as the battle is drawn now, or null where there is none. */
  readonly portraitOf: (fighterId: BattleFighterId) => string | null;
  /** The address of a weapon's icon, or null for one with none. */
  readonly weaponIconOf: (weaponId: string) => string | null;
  /** Everything about a fighter, to be opened from the list. */
  readonly details: Pick<FighterDetails, "button" | "openOn" | "turnTo">;
}

/** What it shows of the battle. */
export interface PortraitsModel {
  readonly fighters: readonly TacticalFighterCard[];
  readonly pickEverybody?: TacticalAction | null;
  /** What is told of all of them while nobody is pointed at; without it, who of them is picked. */
  readonly label?: string;
}

/** Whose portraits a list shows: the player's own band's, which are picked by a click, or the enemies' in sight, where a click goes to them. */
export type PortraitsOf = "band" | "enemies";

/** How many weapons a portrait shows: one in each of its bottom corners, that of the right hand at the left, as whoever looks at the fighter sees it. */
const CORNERS = 2;

/** One fighter's place in the list, which stays while what it shows changes: a second click, or a pointer resting on it, is never lost. */
interface Tile {
  readonly element: HTMLButtonElement;
  card: TacticalFighterCard;
  /** What was last put in the portrait: the picture's address and the icons'. */
  pictured: string;
  shown: string;
}

/**
 * Fighters as small portraits. The player's own are all there, always in the same places: a click picks one, with Shift
 * beside those picked already, or lets one of these go, a double click goes to them on the board, and a right click opens their details. The line under them says who the one pointed
 * at is, or else the one picked, and what they are doing; with several picked, how to pick only some of them on the board.
 * Of the enemies only those in sight are there, and a click goes to them; the line over them says how many they are, or
 * who the one pointed at is.
 */
export class FighterPortraits {
  readonly element: HTMLElement;
  private readonly host: PortraitsHost;
  private readonly of: PortraitsOf;
  private readonly grid = el("div", { className: "portraits" });
  private readonly caption: HTMLElement;
  private readonly foot = el("div", { className: "tactics-foot" });
  private tiles: ReadonlyMap<BattleFighterId, Tile> = new Map();
  private pointedAt: BattleFighterId | null = null;
  /** Whether several can be picked at once now. */
  private picksSeveral = false;
  private label: string | null = null;
  private footShown = "";

  constructor(host: PortraitsHost, of: PortraitsOf = "band") {
    this.host = host;
    this.of = of;
    this.caption = el("p", { className: "portraits-caption", attrs: { "aria-hidden": "true", "data-testid": of === "band" ? "picked" : "enemies" } });
    this.element = el("section", { className: `side-panel ${of}`, attrs: { "aria-label": "Your fighters" } }, ...(of === "band" ? [this.grid, el("div", { className: "portraits-told" }, this.caption, host.details.button), this.foot] : [this.caption, this.grid]));
    // A click leaves the keys with the board, so that Tab goes on to the next fighter after it.
    this.element.addEventListener("mousedown", (event) => event.preventDefault());
  }

  show({ fighters, pickEverybody = null, label }: PortraitsModel): void {
    if (fighters.map(({ id }) => id).join() !== [...this.tiles.keys()].join()) this.lay(fighters);
    for (const card of fighters) this.update(this.tiles.get(card.id) as Tile, card);
    this.picksSeveral = pickEverybody !== null;
    this.label = label ?? null;
    if (label && this.element.getAttribute("aria-label") !== label) this.element.setAttribute("aria-label", label);
    this.tell();
    const foot = JSON.stringify(pickEverybody);
    if (foot === this.footShown) return;
    this.footShown = foot;
    this.foot.replaceChildren(...(pickEverybody ? [actionButton(pickEverybody, this.host.emit, "other")] : []));
  }

  /** Has everybody's portrait looked up again, once the battle is drawn another way. */
  redraw(): void {
    for (const tile of this.tiles.values()) this.picture(tile);
  }

  /** Gives everybody a place, in their order; whoever had one keeps the same tile. */
  private lay(fighters: readonly TacticalFighterCard[]): void {
    this.tiles = new Map(fighters.map((card) => [card.id, this.tiles.get(card.id) ?? { element: this.tile(card.id), card, pictured: "", shown: "" }]));
    this.grid.replaceChildren(...[...this.tiles.values()].map(({ element }) => element));
    // Whoever is gone from under the pointer tells of no pointer leaving.
    if (this.pointedAt !== null && !this.tiles.has(this.pointedAt)) this.pointAt(null);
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
    if (this.of === "enemies") this.host.goTo(id);
    const intent = this.tiles.get(id)?.card.intent;
    if (intent) this.host.emit(intent.type === "chooseFighter" ? { ...intent, add } : intent);
    // Also one who can't be chosen now, having acted or fallen.
    this.host.details.turnTo(id);
  }

  private pointAt(id: BattleFighterId | null): void {
    this.pointedAt = id;
    this.host.pointAt(id);
    this.tell();
  }

  private update(tile: Tile, card: TacticalFighterCard): void {
    tile.card = card;
    const shown = JSON.stringify(card);
    if (tile.shown === shown) return;
    tile.shown = shown;
    const { element } = tile;
    element.className = `tactics-chip standing-${card.standing}${card.chosen ? " chosen" : ""}`;
    if (this.of === "band") element.setAttribute("aria-pressed", String(card.chosen));
    element.setAttribute("aria-disabled", String(this.of === "band" && card.intent === null));
    setTip(element, card.weapons.length > 0 ? `${card.kind}: ${card.weapons.map(({ name }) => name).join(", ")}` : card.kind);
    element.replaceChildren(
      element.firstChild as Node,
      el("span", { className: "chip-name unseen" }, card.name),
      woundMeter(card.woundsLeft, card.wounds, "chip-wounds"),
      el("span", { className: "chip-doing unseen" }, card.status),
    );
    this.picture(tile);
  }

  /** Puts a fighter's portrait in its place, one with none showing how their name begins, and what they fight with in its bottom corners. */
  private picture(tile: Tile): void {
    const { element, card } = tile;
    const portrait = this.host.portraitOf(card.id);
    const icons = card.weapons.flatMap(({ id }) => this.host.weaponIconOf(id) ?? []).slice(0, CORNERS);
    const pictured = JSON.stringify([portrait, icons]);
    if (tile.pictured === pictured) return;
    tile.pictured = pictured;
    element.querySelector(".portrait")?.replaceChildren(portrait ? picture(portrait) : card.name.slice(0, 1), ...icons.map((icon) => el("span", { className: "weapon-icon" }, picture(icon))));
  }

  /** Says who is pointed at, or picked, and what they are doing. */
  private tell(): void {
    const cards = [...this.tiles.values()].map(({ card }) => card);
    const chosen = cards.filter((card) => card.chosen);
    const told = cards.find(({ id }) => id === this.pointedAt) ?? (this.label === null && chosen.length === 1 ? chosen[0] : undefined);
    const [who, what] = told ? [told.name, told.status] : this.label !== null ? [this.label, ""] : [chosen.length > 1 ? `${chosen.length} picked` : "", this.picksSeveral ? "Shift and drag picks some" : ""];
    if (this.caption.textContent !== `${who}${what}`) this.caption.replaceChildren(el("span", {}, who), el("span", {}, what));
  }
}

const picture = (src: string): HTMLElement => el("img", { attrs: { src, alt: "", draggable: "false" } });
