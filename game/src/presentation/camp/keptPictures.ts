import type { CampPictures } from "./campScene";
import type { CampLook } from "./road/campLook";
import { modelOfBuilding } from "./campScene";

/**
 * Pictures kept once taken, and taken by something loaded only when the first is asked for. A picture that can't be
 * taken, as in a browser that draws no 3D, is null.
 */
export class KeptPictures implements CampPictures {
  private readonly load: () => Promise<CampPictures>;
  private readonly kept = new Map<string, Promise<string | null>>();
  private taker: Promise<CampPictures> | null = null;

  constructor(load: () => Promise<CampPictures>) {
    this.load = load;
  }

  fighter(look: CampLook, recruitId: string, wounded: boolean): Promise<string | null> {
    const figure = look.figureOf(recruitId);
    return figure ? this.once(`${figure.body} ${wounded}`, (taker) => taker.fighter(look, recruitId, wounded)) : Promise.resolve(null);
  }

  building(look: CampLook, building: Parameters<CampPictures["building"]>[1]): Promise<string | null> {
    return this.once(modelOfBuilding(look, building), (taker) => taker.building(look, building));
  }

  private once(key: string, take: (taker: CampPictures) => Promise<string | null>): Promise<string | null> {
    const found = this.kept.get(key);
    if (found) return found;
    this.taker ??= this.load();
    const taken = this.taker.then(take).catch((error: unknown) => {
      console.warn(`No picture could be taken of ${key}`, error);
      return null;
    });
    this.kept.set(key, taken);
    return taken;
  }
}
