import type { SceneBuilding } from "../../campScene";
import type { CampLook } from "../../road/campLook";
import type { CampModels, Thing } from "../campModels";
import { SUNK } from "../campModels";
import type { Buildings } from "./buildings";

/** What of all that stands in the camp is a relic in its place, by the names they are put down under. */
const RELIC = /^relic /;

/** The relics a band keeps, where the building they lie in shows them: in the places its model has for them, filled in the order they came in. One that has no places, or none left, shows no more of them. */
export class Relics {
  private readonly models: CampModels;
  private readonly look: CampLook;
  private readonly buildings: Buildings;
  private keptIn: readonly SceneBuilding[] = [];

  constructor(models: CampModels, look: CampLook, buildings: Buildings) {
    this.models = models;
    this.look = look;
    this.buildings = buildings;
  }

  /** What lies in each building from now on. */
  settle(buildings: readonly SceneBuilding[]): void {
    this.keptIn = buildings.filter(({ relics }) => relics.length > 0);
    this.put();
  }

  /** Has each relic be in its place, once the building stands whole there; it is out of the way while that is put up, or comes down. */
  put(): void {
    const things = new Map(this.keptIn.flatMap((building) => this.inPlace(building)));
    for (const [name, thing] of things) this.models.place(name, thing);
    this.models.keepOnly((name) => !RELIC.test(name) || things.has(name));
  }

  private inPlace({ id, relics }: SceneBuilding): readonly (readonly [name: string, relic: Thing])[] {
    const stands = this.buildings.standsIn(id);
    return relics.flatMap((lootId) => this.look.lootModel(lootId) ?? []).slice(0, stands.length).flatMap((model, index) => {
      const stand = stands[index];
      // It stands on a floor, so it doesn't sink into the ground as what stands there does.
      return stand ? [[`relic ${id} ${index}`, { model, x: stand.at.x, z: stand.at.z, height: stand.at.y + SUNK, turn: stand.turn, fits: stand }] as const] : [];
    });
  }
}
