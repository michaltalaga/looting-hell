import type { CampPictures, PictureRoom } from "./campScene";
import { fighterPictureName } from "./pictureNames";
import type { CampLook, Likeness } from "./road/campLook";

/**
 * Pictures made ahead and kept with the game as files, so that all of a screen's come at once, without the 3D engine or
 * a model being loaded for them. One that wasn't made is asked for elsewhere, such as from a studio that takes it live.
 */
export class MadePictures implements CampPictures {
  private readonly made: ReadonlyMap<string, string>;
  private readonly otherwise: CampPictures;

  /** `made`: each picture's address, by its name (`pictureNames.ts`). */
  constructor(made: ReadonlyMap<string, string>, otherwise: CampPictures) {
    this.made = made;
    this.otherwise = otherwise;
  }

  async fighter(look: CampLook, fighter: Likeness, wounded: boolean, room: PictureRoom): Promise<string | null> {
    const name = fighterPictureName(look, fighter, wounded);
    return (name === null ? undefined : this.made.get(name)) ?? this.otherwise.fighter(look, fighter, wounded, room);
  }
}
