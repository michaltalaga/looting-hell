import type { CharacterKit, KitOption } from "./characterKit.ts";

/** A piece the kit has for both figures, its files named `<Figure>_<name>.gltf`, as Quaternius names them. */
const both = (id: string, label: string, name: string, maleName = name, skin?: string): KitOption => ({ id, label, models: { female: `Female_${name}.gltf`, male: `Male_${maleName}.gltf` }, ...(skin ? { skin } : {}) });
/** A piece both figures share one file of, such as a hairstyle. */
const shared = (id: string, label: string, female: string, male = female): KitOption => ({ id, label, models: { female, male } });

/** The ranger's sleeves end in bare hands painted in this skin colour. */
const RANGER_HANDS = "#6b4325";

/**
 * Quaternius's free Universal Base Characters and Modular Character Outfits - Fantasy (CC0): the young
 * athletic base bodies, the peasant's and the ranger's outfits in pieces, and their hairstyles. The paid
 * versions add bodies and ten more outfits: their pieces become more options here.
 */
export const QUATERNIUS_KIT: CharacterKit = {
  id: "quaternius",
  label: "Quaternius",
  folder: "characters/quaternius",
  bases: { female: "Superhero_Female_FullBody.gltf", male: "Superhero_Male_FullBody.gltf" },
  slots: [
    { id: "top", label: "Top", options: [both("peasant", "Peasant", "Peasant_Body"), both("ranger", "Ranger", "Ranger_Body")] },
    { id: "arms", label: "Sleeves", none: "Bare arms", options: [both("peasant", "Peasant", "Peasant_Arms"), both("ranger", "Ranger", "Ranger_Arms", "Ranger_Arms", RANGER_HANDS)] },
    { id: "legs", label: "Legs", options: [both("peasant", "Peasant", "Peasant_Legs"), both("ranger", "Ranger", "Ranger_Legs")] },
    { id: "feet", label: "Feet", options: [both("peasant", "Peasant boots", "Peasant_Feet"), both("ranger", "Ranger boots", "Ranger_Feet_Boots")] },
    { id: "head", label: "Head", none: "Bare head", options: [both("hood", "Hood", "Ranger_Head_Hood")] },
    { id: "belt", label: "Belt", none: "No belt", options: [both("belts", "Belts", "Ranger_Body_Belts")] },
    { id: "bracers", label: "Bracers", none: "No bracers", options: [both("bracers", "Bracers", "Ranger_Arms_Bracer")] },
    { id: "knees", label: "Knees", none: "No knee pads", options: [both("pads", "Knee pads", "Ranger_Feet_Kneepads", "Ranger_Feet_KneePads")] },
    { id: "shoulders", label: "Shoulders", none: "No shoulder guards", options: [both("guards", "Shoulder guards", "Ranger_Acc_Pauldrons", "Ranger_Acc_Pauldron")] },
    {
      id: "hair",
      label: "Hair",
      none: "Bald",
      hair: true,
      options: [shared("buns", "Buns", "Hair_Buns.gltf"), shared("long", "Long", "Hair_Long.gltf"), shared("parted", "Parted", "Hair_SimpleParted.gltf"), shared("buzzed", "Buzzed", "Hair_BuzzedFemale.gltf", "Hair_Buzzed.gltf")],
    },
    { id: "beard", label: "Beard", none: "No beard", hair: true, options: [shared("beard", "Beard", "Hair_Beard.gltf")] },
  ],
};
