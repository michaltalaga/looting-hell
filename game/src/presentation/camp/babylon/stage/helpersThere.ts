import type { Helpers } from "../../onFoot/home/broughtHome";
import type { Placement } from "../../road/arrangeBand";
import type { CampLook } from "../../road/campLook";
import type { Keeper } from "../../road/gathering";
import type { CampFigures } from "./campFigures";

/** Who sees to the dead in this camp, and who looks after its wounded now. */
export class HelpersThere implements Helpers {
  private readonly keepers: readonly Keeper[];
  private readonly figures: CampFigures;
  private tends: string | null = null;

  constructor({ cemeteryLife: { gate, graveside } }: Pick<CampLook, "cemeteryLife">, figures: CampFigures) {
    this.keepers = [...gate, ...graveside];
    this.figures = figures;
  }

  /** Everybody does this from now on. */
  settle(all: readonly Placement[]): void {
    this.tends = all.find(({ doing }) => doing === "tend")?.id ?? null;
  }

  get priest(): string | null {
    return this.whoComesTo("bless");
  }

  get gravedigger(): string | null {
    return this.whoComesTo("shovel");
  }

  /** Null while nobody is hurt. */
  get carer(): string | null {
    return this.tends;
  }

  /** Whether somebody has something to do at a funeral. */
  isNeededAtFunerals(id: string): boolean {
    return id === this.priest || id === this.gravedigger;
  }

  /** Who does this at funerals here; null where nobody can be seen to. */
  private whoComesTo(does: Keeper["atFunerals"]): string | null {
    return this.keepers.find(({ atFunerals, villager }) => atFunerals === does && this.figures.of(villager))?.villager ?? null;
  }
}
