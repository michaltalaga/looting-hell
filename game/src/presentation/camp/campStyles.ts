import type { GameLook } from "../../application/view/offeredOptions";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { AfterBattleViewMaker } from "../afterBattle/afterBattleView";
import type { MovesAsked } from "../figures/moves/recordedMove";
import type { MusterViewMaker } from "../muster/musterView";
import type { CampPictures, CampSceneMaker, CampSetting } from "./campScene";
import { asOne } from "./pictures/asOne";
import type { CampLooks } from "./road/campLook";

/** How the camp and everything in it is drawn in one of the game's looks: ordinary 3D, or pixel art. */
export interface CampStyle {
  /** The look's id. */
  readonly id: string;
  /** What each warband's camp is made of, its figures being those made for this style. */
  readonly looks: CampLooks;
  readonly pictures: CampPictures;
  /** Loads what draws the camp itself. */
  camp(): Promise<CampSceneMaker>;
  /** Loads what draws the band while a team is picked from it. */
  muster(): Promise<MusterViewMaker>;
  /** Loads what draws the band once a battle is over. */
  afterBattle(): Promise<AfterBattleViewMaker>;
  /** Has moves worked out that one of these will need later, beside whatever goes on until then. */
  ahead(moves: readonly MovesAsked[]): void;
}

/** What each screen that shows the band shows in place of a style's own view where that can't be drawn. */
export interface StandIns {
  readonly camp: CampSceneMaker;
  readonly muster: MusterViewMaker;
  readonly afterBattle: AfterBattleViewMaker;
}

/** The camp in the look the player has chosen for the game: shared by every screen that shows the band, so all of them are drawn alike. */
export class CampStyles {
  private readonly styles: readonly CampStyle[];
  private readonly look: GameLook;

  /** One style for each look there is. */
  constructor(styles: readonly CampStyle[], look: GameLook) {
    this.styles = styles;
    this.look = look;
  }

  get chosen(): CampStyle {
    const { id } = this.look.chosen;
    const style = this.styles.find((each) => each.id === id);
    if (!style) throw new Error(`The camp can't be drawn in the look ${id}`);
    return style;
  }

  /** What a warband's camp is drawn from now. Its pictures come together, so each card, or each band, is to be drawn from a setting of its own. */
  settingFor(warbandType: string): CampSetting {
    const { looks, pictures } = this.chosen;
    return { look: looks.lookFor(warbandType), pictures: asOne(pictures) };
  }

  /** Tells each time the style has changed. */
  listen(changed: () => void): Unsubscribe {
    return this.look.listen(changed);
  }
}
