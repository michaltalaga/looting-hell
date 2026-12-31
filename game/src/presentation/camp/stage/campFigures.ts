import { wearingPack } from "../../battle/fighterFigure";
import type { CampSceneModel } from "../campScene";
import type { CampFigure, CampLook } from "../road/campLook";
import { bringing, bringingHome } from "../road/campLook";

/** What somebody has with them besides what is their own, each by its model: in both arms, with its front to whoever comes up to them where it `isShown`, and a pack on their back. */
export interface Burden {
  readonly inArms: { readonly model: string; readonly isShown: boolean } | null;
  readonly pack: string | null;
}

/** How somebody looks with something on them, and how without. */
interface Laden {
  readonly without: CampFigure;
  readonly burden: Burden;
  readonly figure: CampFigure;
}

const isSame = (one: Burden, other: Burden) => one.pack === other.pack && one.inArms?.model === other.inArms?.model && one.inArms?.isShown === other.inArms?.isShown;

/** How everybody looks who may be seen in the camp, by their ids: the band and its dead, those who live there, and those who come to lend a hand. */
export class CampFigures {
  private readonly look: Pick<CampLook, "figureOf" | "lendAHand">;
  private figures: ReadonlyMap<string, CampFigure | null> = new Map();
  /** What each of those has with them who have anything, and how they look with it. */
  private burdens: ReadonlyMap<string, Burden> = new Map();
  private readonly laden = new Map<string, Laden>();

  constructor(look: Pick<CampLook, "figureOf" | "lendAHand">) {
    this.look = look;
  }

  /** Those of the band, and these residents, are in the camp from now on. */
  dress({ band, dead }: Pick<CampSceneModel, "band" | "dead">, residents: readonly { readonly id: string }[]): void {
    const { look } = this;
    this.figures = new Map([...[...band, ...dead].map((fighter) => [fighter.id, look.figureOf(fighter)] as const), ...[...residents.map(({ id }) => id), ...look.lendAHand].map((id) => [id, look.figureOf({ villagerId: id })] as const)]);
  }

  get ids(): readonly string[] {
    return [...this.figures.keys()];
  }

  /** How somebody looks; null for one with no figure. */
  of(id: string): CampFigure | null {
    const without = this.figures.get(id) ?? null;
    const burden = this.burdens.get(id);
    if (!without || !burden) return without;
    const known = this.laden.get(id);
    // The same as long as they look the same: how it is held is worked out once for each.
    if (known?.without === without && isSame(known.burden, burden)) return known.figure;
    const figure = withBurden(without, burden);
    this.laden.set(id, { without, burden, figure });
    return figure;
  }

  /** From now on these have this with them, by their ids, and nobody else has anything. */
  load(burdens: ReadonlyMap<string, Burden>): void {
    this.burdens = burdens;
    for (const id of this.laden.keys()) if (!burdens.has(id)) this.laden.delete(id);
  }

  /** Whether somebody has the camp's own moves, such as those of a bearer, not only those of a battle. */
  hasCampMoves(id: string): boolean {
    return this.of(id)?.campClips != null;
  }
}

function withBurden(without: CampFigure, { inArms, pack }: Burden): CampFigure {
  const figure = pack ? wearingPack(without, pack) : without;
  return inArms ? (inArms.isShown ? bringingHome : bringing)(figure, inArms.model) : figure;
}
