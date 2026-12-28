import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { TacticalAction, TacticalFighterCard } from "../../../application/view/battle/tacticalViewModel";
import { woundMeter } from "../../ui/parts/woundMeter";
import type { Held, PieceOf } from "../../ui/piece";
import { actionButton, box, image, leavingKeys, line, paragraph, pressable, section } from "../../ui/pieces";
import type { FighterDetails } from "./fighterDetails";
import "./fighterPortraits.css";

/** What a list of portraits asks of the screen it is on. */
export interface PortraitsHost {
  readonly emit: (intent: TacticalIntent) => void;
  /** Somebody's portrait is pointed at, or nobody's any more: they are shown on the board. */
  readonly pointAt: (fighterId: string | null) => void;
  /** Brings a fighter into the middle of the view. */
  readonly goTo: (fighterId: string) => void;
  /** The address of a fighter's portrait as the battle is drawn now, or null where there is none. */
  readonly portraitOf: (fighterId: string) => string | null;
  /** The address of a weapon's icon, or null for one with none. */
  readonly weaponIconOf: (weaponId: string) => string | null;
  /** Everything about a fighter, to be opened from the list. */
  readonly details: Pick<FighterDetails, "button" | "openOn" | "turnTo">;
  /** Has the list shown again. */
  readonly changed: () => void;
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

/**
 * Fighters as small portraits. The player's own are all there, always in the same places: a click picks one, with Shift
 * beside those picked already, or lets one of these go, a double click goes to them on the board, and a right click opens their details. The line under them says who the one pointed
 * at is, or else the one picked, and what they are doing; with several picked, how to pick only some of them on the board.
 * Of the enemies only those in sight are there, and a click goes to them; the line over them says how many they are, or
 * who the one pointed at is.
 */
export class FighterPortraits {
  private readonly host: PortraitsHost;
  private readonly of: PortraitsOf;
  private pointedAt: string | null = null;

  constructor(host: PortraitsHost, of: PortraitsOf = "band") {
    this.host = host;
    this.of = of;
  }

  /** A click on any of it leaves the keys with the board, so that Tab goes on to the next fighter after it. */
  piece({ fighters, pickEverybody = null, label }: PortraitsModel): PieceOf<"part"> {
    const isBand = this.of === "band";
    const portraits = box({ name: "portraits" }, ...fighters.map((card) => this.portrait(card)));
    const [who, what] = this.told({ fighters, pickEverybody, ...(label === undefined ? {} : { label }) });
    const caption = paragraph({ name: "portraits-caption", unread: true, marks: { testid: isBand ? "picked" : "enemies" } }, line({ name: "portraits-who" }, who), line({ name: "portraits-what" }, what));
    const foot = box({ name: "tactics-foot" }, pickEverybody && actionButton(pickEverybody, this.host.emit, "other"));
    return leavingKeys(section({ name: `side-panel ${this.of}`, label: label ?? "Your fighters" }, ...(isBand ? [portraits, box({ name: "portraits-told" }, caption, this.host.details.button), foot] : [caption, portraits])));
  }

  /** One fighter's place in the list: their portrait, or how their name begins where they have none, with what they fight with in its bottom corners. */
  private portrait({ id, name, kind, weapons, wounds, woundsLeft, standing, status, chosen, intent }: TacticalFighterCard): PieceOf<"button"> {
    const from = this.host.portraitOf(id);
    const icons = weapons.flatMap((weapon) => this.host.weaponIconOf(weapon.id) ?? []).slice(0, CORNERS);
    const isBand = this.of === "band";
    return pressable(
      {
        name: `tactics-chip standing-${standing}${chosen ? " chosen" : ""}`,
        key: `portrait of ${id}`,
        marks: { fighter: id },
        tip: weapons.length > 0 ? `${kind}: ${weapons.map((weapon) => weapon.name).join(", ")}` : kind,
        isOn: isBand ? chosen : undefined,
        isSpent: isBand && intent === null,
        press: (held) => this.choose(id, intent, held),
        pressTwice: () => this.host.goTo(id),
        pressOther: () => this.host.details.openOn(id),
        point: (isPointedAt) => this.pointAt(isPointedAt ? id : null),
      },
      line({ name: "portrait", unread: true }, from ? image(from) : name.slice(0, 1), ...icons.map((icon) => line({ name: "weapon-icon" }, image(icon)))),
      line({ name: "chip-name unseen" }, name),
      woundMeter(woundsLeft, wounds, "chip-wounds"),
      line({ name: "chip-doing unseen" }, status),
    );
  }

  private choose(id: string, intent: TacticalIntent | null, { shift: add }: Held): void {
    if (this.of === "enemies") this.host.goTo(id);
    if (intent) this.host.emit(intent.type === "chooseFighter" ? { ...intent, add } : intent);
    // Also one who can't be chosen now, having acted or fallen.
    this.host.details.turnTo(id);
  }

  private pointAt(id: string | null): void {
    this.pointedAt = id;
    this.host.pointAt(id);
    this.host.changed();
  }

  /** Who is pointed at, or picked, and what they are doing. */
  private told({ fighters, pickEverybody, label }: PortraitsModel): readonly [who: string, what: string] {
    const chosen = fighters.filter((card) => card.chosen);
    const told = fighters.find(({ id }) => id === this.pointedAt) ?? (label === undefined && chosen.length === 1 ? chosen[0] : undefined);
    if (told) return [told.name, told.status];
    return label === undefined ? [chosen.length > 1 ? `${chosen.length} picked` : "", pickEverybody ? "Shift and drag picks some" : ""] : [label, ""];
  }
}
