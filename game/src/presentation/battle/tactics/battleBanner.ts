import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { TacticalBanner } from "../../../application/view/battle/tacticalViewModel";
import { adminTools, forAdmin } from "../../ui/parts/adminTools";
import type { PieceOf } from "../../ui/piece";
import { actionButton, asked, paragraph, title } from "../../ui/pieces";

/** What the banner asks of the screen it is on. */
export interface BannerHost {
  readonly emit: (intent: TacticalIntent) => void;
  /** Whether the battle's end is told by a splash already. */
  readonly isEndTold: () => boolean;
  /** The player leaves the field with the button that asks for this. */
  readonly leave: (intent: TacticalIntent) => void;
}

/** What came of the battle once it is over, and the way off the field. */
export const battleBanner = ({ title: called, detail, goBack, leave }: TacticalBanner, host: BannerHost): PieceOf<"part"> =>
  asked(
    { name: "box tactics-banner", label: called, marks: { testid: "banner" } },
    !host.isEndTold() && title({ name: "heading big" }, called),
    paragraph({ name: "tactics-banner-detail" }, detail),
    goBack && adminTools("banner-admin", forAdmin(actionButton(goBack, host.emit, null))),
    actionButton(leave, host.leave, "onward"),
  );
