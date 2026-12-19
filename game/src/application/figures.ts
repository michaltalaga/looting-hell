import type { FighterLook } from "../domain/model/look";
import type { RecruitType } from "../domain/model/warband";

/** A fighter drawn as a small painted figure, in the colours of their look. */
export interface FigureModel {
  readonly name: string;
  /** What kind of fighter they are, such as the warband's leader or a hireling. */
  readonly role: string;
  readonly leader: boolean;
  readonly skin: string;
  readonly upper: string;
  readonly lower: string;
  /** Whether the lower colour is a skirt rather than trousers. */
  readonly skirt: boolean;
  readonly armour: string | null;
  readonly feet: string;
  readonly hat: boolean;
}

/** Colours for a look's missing clothes, and for a fighter type that has no look yet. */
const PLAIN = { skin: "#d9a882", cloth: "#6b5b48", feet: "#3a2a1e" } as const;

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
