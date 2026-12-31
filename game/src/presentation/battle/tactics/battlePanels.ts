import type { TacticalViewModel } from "../../../application/view/battle/tacticalViewModel";
import { ways } from "../../ui/parts/ways";
import type { Child, PieceOf } from "../../ui/piece";
import { actionButton, box, line, log, status } from "../../ui/pieces";
import { Place } from "../../ui/place";
import type { BannerHost } from "./battleBanner";
import { battleBanner } from "./battleBanner";
import { battleBar } from "./battleBar";
import { battleHistoryTray } from "./battleHistoryTray";
import { EndTray } from "./endTray";
import { FighterDetails } from "./fighterDetails";
import type { PortraitsHost, PortraitsOf } from "./fighterPortraits";
import { FighterPortraits } from "./fighterPortraits";

/** What the panels ask of the screen they are on. */
export interface PanelsHost extends Omit<PortraitsHost, "details">, BannerHost {}

/** What stands among the panels that isn't told by the battle's model. */
export interface BesidePanels {
  readonly look: Child;
  readonly options: readonly Child[];
  /** The storeys of the houses to turn to. */
  readonly storeys: Child;
  /** What comes up under the bar for a moment. */
  readonly sign: Child;
}

/** What the battle tells the player in words and offers in buttons: the bar, the portraits of both sides, a fighter's details, the line saying what clicking does and the banner once it is over. */
export class BattlePanels {
  readonly details: FighterDetails;
  private readonly portraits: Readonly<Record<PortraitsOf, FighterPortraits>>;
  private readonly host: PanelsHost;
  private readonly endTray: EndTray;
  /** Which trays are open that the battle waits for. */
  private readonly openTrays = new Set<string>();
  /** Where what lies over the board is, by what it is. */
  private readonly places = { bar: new Place(), band: new Place(), enemies: new Place(), hint: new Place(), ways: new Place() } as const;
  private model: TacticalViewModel | null = null;

  constructor(host: PanelsHost) {
    this.host = host;
    this.details = new FighterDetails(host.changed);
    const withDetails: PortraitsHost = { ...host, details: this.details };
    this.portraits = { band: new FighterPortraits(withDetails), enemies: new FighterPortraits(withDetails, "enemies") };
    this.endTray = new EndTray({ emit: host.emit, changed: host.changed, opened: this.opened("end") });
  }

  /** Whether a tray is open that the battle waits for, so that nobody falls while its end is picked. */
  get isTrayOpen(): boolean {
    return this.openTrays.size > 0;
  }

  /** What of the panels lies over the board while the player looks about on it, which the view keeps clear of. */
  get overBoard(): readonly Place[] {
    return [...Object.values(this.places), this.details.place];
  }

  hear(model: TacticalViewModel): void {
    this.model = model;
    this.details.hear(model.fighters);
    this.host.changed();
  }

  /** All of them, each in its place over the board. */
  pieces({ look, options, storeys, sign }: BesidePanels): readonly Child[] {
    const { model, details, portraits: { band, enemies }, places, host: { emit } } = this;
    return [
      details.piece,
      box({ name: "battle-bar-slot" }, model && battleBar(model, emit, { look, options, forAdmin: this.adminTrays(model), place: places.bar })),
      box({ name: "side-slot first", key: "band" }, { ...band.piece(model ?? { fighters: [] }), place: places.band }),
      box({ name: "side-slot last", key: "enemies" }, { ...enemies.piece(model ? { fighters: model.enemies, label: model.enemiesLabel } : { fighters: [] }), place: places.enemies }),
      storeys,
      { ...box({ name: "battle-hint-slot" }, model && this.lines(model)), place: places.hint },
      box({ name: "battle-ways-slot" }, model && this.ways(model)),
      sign,
      box({ name: "tactics-banner-slot" }, model?.banner && battleBanner(model.banner, this.host)),
    ];
  }

  /** The tool that ends the battle by hand, and the way back to earlier moments, where the player has them. */
  private adminTrays({ endByHand, history }: TacticalViewModel): readonly Child[] {
    return [endByHand && this.endTray.piece(endByHand), history && battleHistoryTray(history, this.host.emit, this.opened("history"))];
  }

  private opened(tray: string): (isOpen: boolean) => void {
    return (isOpen) => {
      if (isOpen) this.openTrays.add(tray);
      else this.openTrays.delete(tray);
    };
  }

  /** What can be done now, in the window's corner. */
  private ways({ actions, finish }: TacticalViewModel): PieceOf<"part"> {
    const { emit } = this.host;
    return ways({ left: [], right: [...actions.map((action) => actionButton(action, emit, action.intent.type === "endActivation" ? "onward" : "other")), finish && actionButton(finish, emit, "onward")], rightPlace: this.places.ways });
  }

  /** What has just happened, and what clicking does now, or why it did nothing. */
  private lines({ newsLine, notice, hint }: TacticalViewModel): PieceOf<"part"> {
    return box({ name: "tactics-lines" }, newsLine && log({ name: "tactics-news", marks: { testid: "news-line" } }, newsLine), status({ name: `battle-hint${notice ? " notice" : ""}`, marks: { testid: "hint" } }, ...(notice ? [notice] : inShort(hint))));
  }
}

/** The first sentence of a text, and whatever comes after it. */
const FIRST_SENTENCE = /^(.+?\.)(\s.+)$/s;

/** What clicking does, with all but the first thing told of it apart, as a phone has room for that alone. */
function inShort(hint: string): readonly Child[] {
  const [, first, more] = FIRST_SENTENCE.exec(hint) ?? [];
  return first && more ? [first, line({ name: "hint-more" }, more)] : [hint];
}
