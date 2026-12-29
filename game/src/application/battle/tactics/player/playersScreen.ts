import type { SideId } from "../../../../domain/battle/battleState";
import type { FighterKinds } from "../../../../domain/model/fighterKind";
import type { EndByHand } from "../../../debug/endByHand";
import type { TacticalView } from "../../../view/battle/tacticalView";
import { battleHistory } from "../battleHistory";
import { lengthTold } from "../lengths";
import type { OrdersAhead } from "../ordersAhead";
import { tacticalModel } from "../tacticalModel";
import type { TacticalSession } from "../tacticalSession";
import type { Chosen } from "./chosen";
import type { Pause } from "./pause";
import type { Sight } from "./sight";
import type { Told } from "./told";

/** The view the player looks at, the battle shown on it, and what is said there beside how that stands. */
export interface ScreenDeps {
  readonly session: TacticalSession;
  /** The side the player commands. */
  readonly sideId: SideId;
  readonly view: TacticalView;
  /** The kinds of fighter each side may field. */
  readonly kinds: readonly FighterKinds[];
  /** Lets the player end the battle as they like; without it, only fighting or leaving does. */
  readonly endByHand?: EndByHand;
  /** What the battle is called, such as the mission it is; a name for any battle unless told otherwise. */
  readonly title?: string;
  /** What the button that leaves the field says; counting the losses, which comes next in a campaign, unless told otherwise. */
  readonly leaveLabel?: string;
  /** What money is called; gold unless told otherwise. */
  readonly currency?: string;
  /** Whether the player may go back to earlier moments of the battle; not unless told so. */
  readonly goesBack?: boolean;
}

/** The pieces that know what the player sees, commands and was told. */
interface ShownBy {
  readonly sight: Sight;
  readonly chosen: Chosen;
  readonly orders: OrdersAhead;
  readonly pause: Pause;
  readonly told: Told;
}

/** What the player's screen says of the battle, drawn again as soon as anything of it has changed. */
export class PlayersScreen {
  private readonly deps: ScreenDeps;
  private readonly by: ShownBy;
  private isOutOfDate = true;
  /** Whether the screen last drawn showed fighters still moving: compared with the battle, not with the last frame, so no change goes undrawn. */
  private drawnBusy = false;
  /** Whom the screen last drawn had in sight and on the way, and how many were marked as last seen somewhere, for the same reason. */
  private drawnAbout = "";

  constructor(deps: ScreenDeps, by: ShownBy) {
    this.deps = deps;
    this.by = by;
  }

  /** Something has changed that is told on it: it is drawn again at the next look. */
  isToChange(): void {
    this.isOutOfDate = true;
  }

  /** Draws it again if anything has changed since the last time. */
  look(): void {
    if (this.isOutOfDate || this.deps.session.busy !== this.drawnBusy || this.about !== this.drawnAbout) this.draw();
  }

  draw(): void {
    const { session, sideId, kinds, view, endByHand, goesBack, title, leaveLabel, currency } = this.deps;
    const { sight, chosen, orders, pause, told: { notice, news, heardBy } } = this.by;
    const { state, busy, context } = session;
    this.isOutOfDate = false;
    this.drawnBusy = busy;
    this.drawnAbout = this.about;
    const outlook = state.phase === "fighting" ? orders.outlook : state;
    const { acting } = chosen;
    const goesAlongside = context.turns.goesAlongside(state);
    view.show(tacticalModel({
      state,
      outlook,
      ordered: orders.ordered,
      sideId,
      context,
      seen: sight.enemies,
      picked: chosen.picked,
      paused: pause.isOn,
      awaitsOrder: pause.awaitsOrder,
      lostSight: sight.lostAt.length > 0,
      busy: busy && !goesAlongside,
      goesAlongside,
      walkLeft: lengthTold(acting && outlook.activation ? context.allowance.stepsLeft(outlook.activation, context.tactics.steps(acting, outlook.battle)) : 0, context.space),
      kinds,
      notice,
      news,
      heardBy,
      endByHand: endByHand?.model(state, sideId) ?? null,
      history: goesBack ? battleHistory(session.steps, sideId) : null,
      ...(title ? { title } : {}),
      ...(leaveLabel ? { leaveLabel } : {}),
      ...(currency ? { currency } : {}),
    }));
  }

  /** Whom the player sees, and who of theirs is on the way: both change with no event to tell of it. */
  private get about(): string {
    const { sight, chosen } = this.by;
    if (this.deps.session.state.phase === "over") return "";
    return [...sight.enemies, "|", ...chosen.underWay.map(({ id }) => id), "|", sight.lostAt.length].join(" ");
  }
}
