import type { Child, PieceOf } from "../ui/piece";
import { picture } from "../ui/pieces";
import type { CampSetting } from "./campScene";
import type { Likeness } from "./road/campLook";

/** How a picture is shown: what it is on its screen, and what stands there where there can't be one. */
interface Shown {
  readonly name: string;
  readonly standIn?: Child;
  /** Whoever hears the page read has been told already whom or what it shows. */
  readonly unread?: boolean;
}

/** Each is of the look, not of the pictures: those are others at each drawing (`CampStyles.settingFor`), though they show the same. */

/** Somebody of the camp head to toe, down on a knee if they are wounded; with `turns`, the player may turn them round. */
export const pictureOfPerson = ({ look, pictures }: CampSetting, who: Likeness, wounded: boolean, { turns = false, ...shown }: Shown & { readonly turns?: boolean }): PieceOf<"picture"> => picture({ ...shown, of: [look, wounded, ...likenessOf(who)], take: (room) => pictures.fighter(look, who, wounded, room), ...(turns ? { stand: () => pictures.turntable(look, who, wounded) } : {}) });

/** A weapon alone. */
export const pictureOfWeapon = ({ look, pictures }: CampSetting, equipmentId: string, shown: Shown): PieceOf<"picture"> => picture({ ...shown, of: [look, equipmentId], take: (room) => pictures.weapon(look, equipmentId, room) });

/** A relic alone. */
export const pictureOfRelic = ({ look, pictures }: CampSetting, lootId: string, shown: Shown): PieceOf<"picture"> => picture({ ...shown, of: [look, lootId], take: (room) => pictures.relic(look, lootId, room) });

/** What there is to see of somebody. */
const likenessOf = (who: Likeness): readonly string[] => ("villagerId" in who ? [who.villagerId] : [who.recruitId, ...(who.lastingInjuries ?? [])]);
