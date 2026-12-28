import type { CampSceneModel } from "../../campScene";
import { bringingHome } from "../../road/campLook";
import type { CampFigure, CampLook } from "../../road/campLook";

/** How everybody looks who may be seen in the camp, by their ids: the band and its dead, those who live there, and those who come to lend a hand. */
export class CampFigures {
  private readonly look: Pick<CampLook, "figureOf" | "lendAHand">;
  private figures: ReadonlyMap<string, CampFigure | null> = new Map();
  /** Whoever brings something home, and what. */
  private bringer: { readonly id: string; readonly model: string } | null = null;
  /** How they look with it. */
  private laden: { readonly without: CampFigure; readonly figure: CampFigure } | null = null;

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
    const figure = this.figures.get(id) ?? null;
    if (!figure || id !== this.bringer?.id) return figure;
    // The same as long as they look the same: how it is held is worked out once for each.
    if (this.laden?.without !== figure) this.laden = { without: figure, figure: bringingHome(figure, this.bringer.model) };
    return this.laden.figure;
  }

  /** From now on this one has something of this model with them, to hold in both arms, and nobody else has; null: nobody. */
  bring(bringer: { readonly id: string; readonly model: string } | null): void {
    if (bringer?.id === this.bringer?.id && bringer?.model === this.bringer?.model) return;
    this.bringer = bringer;
    this.laden = null;
  }

  /** Whether somebody has the camp's own moves, such as those of a bearer, not only those of a battle. */
  hasCampMoves(id: string): boolean {
    return this.of(id)?.campClips != null;
  }
}
