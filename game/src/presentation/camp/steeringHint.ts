import type { SettingStore } from "../../domain/ports/settingStore";
import { Changes } from "../ui/changes";
import type { IconId, PieceOf } from "../ui/piece";
import { icon, item, line, list, live } from "../ui/pieces";
import type { CampListener, Steered } from "./campMoments";
import "./steeringHint.css";

/** The setting that keeps which ways to look about the player has used already. */
const KNOWN = "camp-ways-known";

/** A way to look about the camp: what the mouse does for it, and what fingers do, if they can. */
interface WayToLook {
  readonly how: Steered;
  readonly sign: IconId;
  readonly mouse: string;
  readonly touch?: string;
}

const WAYS: readonly WayToLook[] = [
  { how: "moves", sign: "mouse-left", mouse: "Drag to move", touch: "Drag to move" },
  { how: "nears", sign: "mouse-wheel", mouse: "Wheel to go closer", touch: "Pinch to go closer" },
  { how: "rises", sign: "mouse-wheel", mouse: "Ctrl and wheel to go up or down" },
  { how: "looksRound", sign: "mouse-right", mouse: "Right button to look round", touch: "Turn two fingers to look round" },
];

/** Says how to look about the camp. Each way goes once the player has used it, and is never told again in this browser. */
export class SteeringHint {
  private readonly changes = new Changes();
  readonly piece: PieceOf<"live"> = live(this.changes.listen, () => this.untold(), "steering-hint");
  private readonly settings: SettingStore;
  private readonly known: Set<string>;

  constructor(settings: SettingStore) {
    this.settings = settings;
    this.known = new Set((settings.read(KNOWN) ?? "").split(" ").filter(Boolean));
  }

  readonly hear: CampListener = (moment) => {
    if (moment.type !== "steered" || this.known.has(moment.how)) return;
    this.known.add(moment.how);
    this.settings.write(KNOWN, [...this.known].join(" "));
    this.changes.tell();
  };

  private untold(): PieceOf<"part"> {
    const ways = WAYS.filter(({ how }) => !this.known.has(how));
    return list({ name: "steering-hint", unread: true }, ...ways.map(({ how, sign, mouse, touch }) => item({ key: how, marks: { way: how } }, line({ name: "by-mouse" }, icon(sign), mouse), touch !== undefined && line({ name: "by-touch" }, touch))));
  }
}
