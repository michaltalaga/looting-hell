import type { PictureRoom, Turntable } from "../ui/piece";
import type { CampPictures } from "./campScene";
import { fighterPictureName, relicPictureName, weaponPictureName } from "./pictureNames";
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
    return this.madeAs(fighterPictureName(look, fighter, wounded)) ?? this.otherwise.fighter(look, fighter, wounded, room);
  }

  /** From another side nobody is made ahead. */
  turntable(look: CampLook, fighter: Likeness, wounded: boolean): Promise<Turntable | null> {
    return this.otherwise.turntable(look, fighter, wounded);
  }

  async relic(look: CampLook, lootId: string, room: PictureRoom): Promise<string | null> {
    return this.madeAs(relicPictureName(look, lootId)) ?? this.otherwise.relic(look, lootId, room);
  }

  async weapon(look: CampLook, equipmentId: string, room: PictureRoom): Promise<string | null> {
    return this.madeAs(weaponPictureName(look, equipmentId)) ?? this.otherwise.weapon(look, equipmentId, room);
  }

  private madeAs(name: string | null): string | undefined {
    return name === null ? undefined : this.made.get(name);
  }
}
