import type { Fighter } from "../../domain/model/fighter";
import type { FighterLook } from "../../domain/model/look";
import type { RecruitType, WarbandType } from "../../domain/model/warband";
import { findRecruit, leads, roleOf } from "../../domain/model/warband";
import type { FigureModel } from "../view/figureModel";

/** Colours for a look's missing clothes, and for a fighter type that has no look yet. */
const PLAIN = { skin: "#d9a882", cloth: "#6b5b48", feet: "#3a2a1e" } as const;

/** A fighter as they stand in their band: in their own type's look, by the role they have there, such as a rioter who took over from its leader. */
export function figureInBand(name: string, fighter: Pick<Fighter, "recruitId" | "leadsAs">, type: WarbandType): FigureModel {
  const own = findRecruit(type, fighter.recruitId) ?? { name: fighter.recruitId, hireable: true };
  return { ...figureOf(name, own), role: roleOf(type, fighter)?.name ?? own.name, leader: leads(type, fighter) };
}

/** A fighter of this type, named, as a figure in their type's look. */
export function figureOf(name: string, recruit: Pick<RecruitType, "name" | "hireable" | "look">): FigureModel {
  const look: FighterLook | undefined = recruit.look;
  const clothes = look?.clothes ?? {};
  const skirt = clothes["skirt"] ?? null;
  return {
    name,
    role: recruit.name,
    leader: !recruit.hireable,
    skin: look?.skin ?? PLAIN.skin,
    upper: clothes["shirt"] ?? PLAIN.cloth,
    lower: skirt ?? clothes["trousers"] ?? PLAIN.cloth,
    skirt: skirt !== null,
    armour: clothes["breastplate"] ?? null,
    feet: clothes["boots"] ?? PLAIN.feet,
    hat: (look?.hat ?? null) !== null,
  };
}
