import type { CampSceneModel } from "../../campScene";
import type { CampFigure, CampLook } from "../../road/campLook";

/** How everybody looks who may be seen in the camp, by their ids: the band and its dead, those who live there, and those who come to lend a hand. */
export class CampFigures {
  private readonly look: Pick<CampLook, "figureOf" | "lendAHand">;
  private figures: ReadonlyMap<string, CampFigure | null> = new Map();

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
    return this.figures.get(id) ?? null;
  }

  /** Whether somebody has the camp's own moves, such as those of a bearer, not only those of a battle. */
  hasCampMoves(id: string): boolean {
    return this.of(id)?.campClips != null;
  }
}
