import type { GamesView } from "../../application/view/gamesView";
import type { StandingBand } from "../camp/bandTogether";
import { bandTogether, nobodyTogether } from "../camp/bandTogether";
import type { CampStyles } from "../camp/campStyles";
import { SideBySide } from "../camp/sideBySide";
import { logo } from "../dom/logo";
import { OnPage } from "../dom/ui/kinds/drawing";
import { PageSurface } from "../dom/ui/pageSurface";
import type { BandsDrawn, Troop } from "./gamesScreen";
import { GamesScreen } from "./gamesScreen";
import "../dom/common.css";

/** The least a troop is wide, in pixels: what is told of it and its buttons. */
const LEAST_TROOP = 236;

/** Each warband's figures in the game's look. */
export type GamesStyle = Pick<CampStyles, "settingFor">;

/** The games screen in this element of a page, its bands and the ground they stand on in the game's look. */
export const domGamesView = (root: HTMLElement, styles: GamesStyle): GamesView => new GamesScreen({ surface: new PageSurface(root), logo: new OnPage(logo()), bands: new BandsOnPage(styles) });

/** A band drawn, and who is in it. */
interface ShownBand {
  readonly members: string;
  readonly standing: StandingBand;
  readonly drawn: OnPage;
}

class BandsOnPage implements BandsDrawn {
  private readonly styles: GamesStyle;
  private readonly sideBySide = new SideBySide(LEAST_TROOP);
  /** By their troop's id. */
  private shown: ReadonlyMap<string, ShownBand> = new Map();

  constructor(styles: GamesStyle) {
    this.styles = styles;
  }

  of(troops: readonly Troop[]): ReadonlyMap<string, OnPage> {
    this.shown = new Map(troops.map((troop) => [troop.id, this.bandOf(troop)]));
    return new Map([...this.shown].map(([id, { drawn }]) => [id, drawn]));
  }

  place(): void {
    this.sideBySide.show([...this.shown.values()].map(({ standing }) => standing));
  }

  private bandOf({ id, warbandTypeId, band }: Troop): ShownBand {
    const members = JSON.stringify(band);
    const there = this.shown.get(id);
    if (there?.members === members) return there;
    const standing = band.length > 0 ? bandTogether(this.styles.settingFor(warbandTypeId), band) : nobodyTogether();
    return { members, standing, drawn: new OnPage(standing.element) };
  }
}
