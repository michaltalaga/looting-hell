import type { CampPictures, SceneBuilding, Wanted } from "./campScene";
import { buildingPictureName, fighterPictureName } from "./pictureNames";
import type { CampLook } from "./road/campLook";

/** Takes a picture of a model whenever it is told to. */
export interface PictureTaker {
  fighter(look: CampLook, recruitId: string, wounded: boolean): Promise<string | null>;
  building(look: CampLook, building: Pick<SceneBuilding, "id" | "level" | "status">): Promise<string | null>;
}

/**
 * Pictures kept once taken, and taken by something loaded only when the first is asked for. They are taken one at a
 * time, so the page stays quick meanwhile, and only while somebody still waits for them: a player gone on to a battle
 * has the graphics card to it alone. A picture that can't be taken, as in a browser that draws no 3D, is null.
 */
export class KeptPictures implements CampPictures {
  private readonly load: () => Promise<PictureTaker>;
  private readonly kept = new Map<string, Promise<string | null>>();
  /** Who asked for each picture whose turn hasn't come yet. */
  private readonly waiting = new Map<string, Wanted[]>();
  private last: Promise<unknown> = Promise.resolve();
  private taker: Promise<PictureTaker> | null = null;

  constructor(load: () => Promise<PictureTaker>) {
    this.load = load;
  }

  fighter(look: CampLook, recruitId: string, wounded: boolean, wanted: Wanted): Promise<string | null> {
    const name = fighterPictureName(look, recruitId, wounded);
    return name === null ? Promise.resolve(null) : this.once(name, wanted, (taker) => taker.fighter(look, recruitId, wounded));
  }

  building(look: CampLook, building: Parameters<PictureTaker["building"]>[1], wanted: Wanted): Promise<string | null> {
    return this.once(buildingPictureName(look, building), wanted, (taker) => taker.building(look, building));
  }

  private once(key: string, wanted: Wanted, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const found = this.kept.get(key);
    if (found) {
      this.waiting.get(key)?.push(wanted);
      return found;
    }
    this.waiting.set(key, [wanted]);
    const picture = this.last.then(() => this.takeIfWanted(key, take));
    this.last = picture;
    this.kept.set(key, picture);
    return picture;
  }

  private async takeIfWanted(key: string, take: (taker: PictureTaker) => Promise<string | null>): Promise<string | null> {
    const isWanted = () => this.waiting.get(key)?.some((wanted) => wanted()) ?? false;
    try {
      const taker = isWanted() ? await (this.taker ??= this.load()) : null;
      // Loading takes a while too, and the player may be gone by then.
      if (taker && isWanted()) return await take(taker);
      this.kept.delete(key);
    } catch (error) {
      console.warn(`No picture could be taken of ${key}`, error);
    } finally {
      this.waiting.delete(key);
    }
    return null;
  }
}
