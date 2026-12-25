import type { StyleChoice } from "../battle/stylePicker";
import { startingStyle } from "../battle/stylePicker";
import type { AfterBattleViewMaker } from "../afterBattle/afterBattleView";
import type { CampPictures, CampSceneMaker, CampSetting } from "./campScene";
import type { CampLooks } from "./road/campLook";

/** A way the camp and everything in it is drawn, in all its views alike: ordinary 3D, or pixel art. */
export interface CampStyle extends StyleChoice {
  /** What each warband's camp is made of, its figures being those made for this style. */
  readonly looks: CampLooks;
  readonly pictures: CampPictures;
  /** Loads what draws the camp itself. */
  camp(): Promise<CampSceneMaker>;
  /** Loads what draws the band once a battle is over. */
  afterBattle(): Promise<AfterBattleViewMaker>;
}

/** The ways the camp can be drawn, and the one chosen: shared by every screen that shows the band or its buildings, so all of them are drawn alike. */
export class CampStyles {
  readonly offered: readonly CampStyle[];
  private readonly remember: (styleId: string) => void;
  private now: CampStyle;

  /** Starts in the style asked for, else in the one last chosen, else in the first; `remember` keeps the player's choice for next time. */
  constructor(offered: readonly CampStyle[], { asked, last, remember }: { readonly asked: string | null; readonly last: string | null; readonly remember: (styleId: string) => void }) {
    this.offered = offered;
    this.remember = remember;
    this.now = startingStyle(offered, asked, last);
  }

  get chosen(): CampStyle {
    return this.now;
  }

  choose(styleId: string): void {
    const style = this.offered.find(({ id }) => id === styleId);
    if (!style) return;
    this.now = style;
    this.remember(styleId);
  }

  /** What a warband's camp is drawn from now. */
  settingFor(warbandType: string): CampSetting {
    return { look: this.now.looks.lookFor(warbandType), pictures: this.now.pictures };
  }
}
