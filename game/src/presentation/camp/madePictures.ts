import type { CampPictures, PictureRoom, SceneBuilding } from "./campScene";
import { buildingPictureName, fighterPictureName } from "./pictureNames";
import type { CampLook } from "./road/campLook";

/**
 * Pictures made ahead and kept with the game as files, so that all of a view's come at once, without the 3D engine or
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

  async fighter(look: CampLook, recruitId: string, wounded: boolean, room: PictureRoom): Promise<string | null> {
    const name = fighterPictureName(look, recruitId, wounded);
    return (name === null ? undefined : this.made.get(name)) ?? this.otherwise.fighter(look, recruitId, wounded, room);
  }

  async building(look: CampLook, building: Pick<SceneBuilding, "id" | "level" | "status">, room: PictureRoom): Promise<string | null> {
    return this.made.get(buildingPictureName(look, building)) ?? this.otherwise.building(look, building, room);
  }
}
