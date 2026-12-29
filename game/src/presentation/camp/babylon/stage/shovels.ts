import { isLifted } from "../../onFoot/home/settingIn";
import { PEEL } from "../../onFoot/home/peel";
import { settingFor } from "../../onFoot/home/relicWindow";
import type { WindowFor } from "../../onFoot/home/relicWindow";
import type { CampLook } from "../../road/campLook";
import type { Standing } from "../../road/ground";
import type { RoadPlan } from "../../road/roadPlan";
import type { CampModels } from "../campModels";
import { groundUnderfoot } from "../roadLand";
import type { Buildings } from "./buildings";
import type { Relics } from "./relics";

/** Whether a relic gets into this window on the long shovel alone; then where that stands otherwise. */
export function shovelFor(window: WindowFor): Standing | null {
  const setting = window !== null && window !== "not yet" ? settingFor(window) : null;
  return setting && isLifted(setting) ? (window as Exclude<WindowFor, "not yet" | null>).peel : null;
}

/** The long shovels with which relics are lifted into windows that no hand reaches. One stands planted in the earth beside its building from when there is a relic in such a window, but while somebody bears it. */
export class Shovels {
  private readonly models: CampModels;
  private readonly plan: RoadPlan;
  private readonly look: Pick<CampLook, "models">;
  private readonly buildings: Pick<Buildings, "isOnItsWay">;
  private readonly relics: Pick<Relics, "windows">;
  /** Where each stands, by its building. */
  private standing: ReadonlyMap<string, Standing> = new Map();
  /** The building whose shovel somebody bears. */
  private borne: string | null = null;

  constructor({ models, plan, look, buildings, relics }: { readonly models: CampModels; readonly plan: RoadPlan; readonly look: Pick<CampLook, "models">; readonly buildings: Pick<Buildings, "isOnItsWay">; readonly relics: Pick<Relics, "windows"> }) {
    this.models = models;
    this.plan = plan;
    this.look = look;
    this.buildings = buildings;
    this.relics = relics;
  }

  /** What they are put down under: the place of one that is borne is kept free. */
  get names(): readonly string[] {
    return [...this.standing.keys()].flatMap(namesOf);
  }

  /** Has somebody bear this building's shovel; null: nobody bears any. */
  bear(building: string | null): void {
    if (this.borne === building) return;
    this.borne = building;
    this.put();
  }

  /** Has each stand where it is to. One stays as it is while its building is put up, or comes down. */
  put(): void {
    const left = [...this.standing].filter(([building]) => this.buildings.isOnItsWay(building));
    const needed = this.relics.windows.flatMap(({ building, window }) => {
      const stands = shovelFor(window);
      return stands ? [[building, stands] as const] : [];
    });
    const before = this.names;
    this.standing = new Map([...left, ...needed]);
    for (const [building, stands] of this.standing) this.stand(building, stands);
    const { names } = this;
    for (const name of before) if (!names.includes(name)) this.models.remove(name);
  }

  private stand(building: string, stands: Standing): void {
    const [shaft, board] = namesOf(building);
    const { peel, peelBoard } = this.look.models;
    const height = groundUnderfoot(this.plan, stands) - PEEL.planted.deep;
    this.models.place(shaft, { ...stands, model: peel, height });
    this.models.place(board, { ...stands, model: peelBoard, height: height + PEEL.long });
    for (const name of [shaft, board]) this.models.show(name, building !== this.borne);
  }
}

const namesOf = (building: string) => [`shovel ${building}`, `shovel board ${building}`] as const;
