import { SOCKETS } from "../../../src/domain/model/look.ts";
import type { Condition } from "../../editor/schema.ts";
import type { InjuryMark, Section, Slot } from "./slots.ts";
import { none, one } from "./slots.ts";

/** Bodies of flesh and bare bones that wear the same clothes, each piece cut to each. */
export const LIVING_PEOPLE = ["woman", "man"] as const;
export const SKELETON = "skeleton";
const LIVING: Condition = { in: "body", key: "build", is: LIVING_PEOPLE };
const DEAD: Condition = { in: "body", key: "build", is: [SKELETON] };

/** The meshes of a person's skin, or a skeleton's bones: each region one of its own, so clothes leave out what they cover. */
export const PEOPLES_REGIONS = ["skin-collar", "skin-shoulders", "skin-chest", "skin-hips", "skin-thighs", "skin-knees", "skin-shins", "skin-feet", "skin-upper-arms", "skin-forearms", "skin-hands"] as const;
/** What any clothes for the whole body cover. */
const DRESSED = ["skin-shoulders", "skin-chest", "skin-hips", "skin-thighs", "skin-knees", "skin-upper-arms"];
const FEET = ["skin-shins", "skin-feet"];
/** Hair's meshes: what a hat sits over, and the lengths that hang out from under it. */
const HAIR_MESHES = ["dyed-crown", "dyed-lengths"] as const;
const [CROWN, LENGTHS] = HAIR_MESHES;

/** People's hands, the one that fights first, and the bone each holds things at. */
export const HANDS = [
  { key: "right", label: "Right hand", bone: SOCKETS.rightHand },
  { key: "left", label: "Left hand", bone: SOCKETS.leftHand },
] as const;

const HUMAN_HEADS = ["head-young", "head-old"];
const HUMAN: Condition = { key: "head", is: HUMAN_HEADS };
/** The heads that hats, masks and horns fit: a bare skull is a human one. */
const HATTED: Condition = { key: "head", is: [...HUMAN_HEADS, "head-skull"] };
/** The heads with skin to cut. A scar goes into the skin, so each has a model of its own with it. */
const FACES = [...HUMAN_HEADS, "head-goat", "head-pig"];
/** What a lost eye is covered with: a patch tied on each head, and a plate over a mask that hides the face. */
const LOST_EYE_COVERS: Readonly<Record<string, string>> = {
  "mask-iron": "patch-mask",
  "head-young": "patch-young",
  "head-young-scarred": "patch-young",
  "head-old": "patch-old",
  "head-old-scarred": "patch-old",
  "head-goat": "patch-goat",
  "head-goat-scarred": "patch-goat",
  "head-pig": "patch-pig",
  "head-pig-scarred": "patch-pig",
  "head-skull": "patch-skull",
  "head-skull-nailed": "patch-skull",
};
/** What people's lasting injuries leave to be seen. */
export const PEOPLES_INJURIES: readonly InjuryMark[] = [
  { id: "lost-eye", piece: LOST_EYE_COVERS },
  { id: "smashed-leg", piece: "peg-leg" },
  { id: "mangled-hand", piece: "bound-hand" },
];
/** A head's model with a scar. */
const scarred = (head: string): string => `${head}-scarred`;

/** What a person has above the neck. */
const HEAD_SLOTS: readonly Slot[] = [
  {
    key: "head",
    label: "Head",
    choices: [
      ...[one("head-young", "Young"), one("head-old", "Old"), one("head-goat", "Goat", { dyed: true }), one("head-pig", "Pig")].map((head) => ({ ...head, offeredWhen: LIVING })),
      one("head-skull", "Skull"),
      one("head-skull-nailed", "Nailed skull", { offeredWhen: DEAD }),
    ],
    dye: { key: "furColour", label: "Fur colour", blank: "#6b5a4a" },
  },
  {
    key: "scar",
    label: "Scar",
    choices: [none("None"), { id: "eye", label: "Through the eye", pieces: [], instead: Object.fromEntries(FACES.map((head) => [head, scarred(head)])) }],
    onlyWith: { key: "head", is: FACES },
  },
  {
    key: "mark",
    label: "Mark of hell",
    choices: [none("None"), one("third-eye", "Third eye", { offeredWhen: HUMAN }), one("horns", "Horns"), { id: "both", label: "Both", pieces: ["third-eye", "horns"], offeredWhen: HUMAN }],
    onlyWith: HATTED,
  },
  {
    key: "hair",
    label: "Hair",
    choices: [none("Bald"), ...[one("hair-matted", "Matted"), one("hair-braids", "Braids"), one("hair-cropped", "Cropped"), one("hair-topknot", "Topknot")].map((hair) => ({ ...hair, dyed: true }))],
    dye: { key: "hairColour", label: "Hair colour", blank: "#4a3a2e", meshes: HAIR_MESHES },
    onlyWith: HUMAN,
  },
  {
    key: "beard",
    label: "Beard",
    choices: [none("None"), one("beard", "Beard", { dyed: true })],
    dye: { key: "beardColour", label: "Beard colour", blank: "#4a3a2e" },
    onlyWith: HUMAN,
  },
  {
    key: "hat",
    label: "Hat",
    choices: [none("None"), one("hat-kettle", "Kettle hat", { covers: [CROWN] }), one("hat-candles", "Crown of candles"), one("hat-coif", "Coif", { covers: [CROWN, LENGTHS], dyed: true }), one("hat-hood", "Hood", { covers: [CROWN, LENGTHS], dyed: true })],
    dye: { key: "hatColour", label: "Hat colour", blank: "#6e6558" },
    onlyWith: HATTED,
    forGear: true,
  },
  { key: "brow", label: "On the forehead", choices: [none("Nothing"), one("wet-cloth", "Wet cloth")], onlyWith: { key: "head", is: ["head-goat"] } },
  { key: "mask", label: "Mask", choices: [none("None"), one("mask-iron", "Iron mask")], onlyWith: HATTED, forGear: true },
];

/** What a person wears below the neck. A dress or a tunic is always on, but for a skeleton; a tunic goes with something for the legs. */
const CLOTHES_SLOTS: readonly Slot[] = [
  {
    key: "main",
    label: "Clothes",
    choices: [
      { ...none("Bare bones"), offeredWhen: DEAD },
      one("rags", "Rags", { dyed: true, offeredWhen: DEAD }),
      one("dress", "Dress", { covers: DRESSED, dyed: true }),
      one("tunic", "Tunic", { covers: DRESSED, dyed: true }),
    ],
    dye: { key: "mainColour", label: "Clothes colour", blank: "#6e6558" },
  },
  {
    key: "legs",
    label: "Legs",
    choices: [one("trousers", "Trousers", { dyed: true }), one("skirt", "Skirt", { dyed: true })],
    dye: { key: "legsColour", label: "Legs colour", blank: "#4a4038" },
    onlyWith: { key: "main", is: ["tunic"] },
  },
  { key: "over", label: "Over it", choices: [none("Nothing"), one("jerkin", "Jerkin"), one("breastplate", "Breastplate")], forGear: true },
  { key: "apron", label: "Apron", choices: [none("None"), one("apron", "Butcher's apron")] },
  // It hangs from the waist, where bare bones have nothing to hold it.
  { key: "belt", label: "Belt", choices: [none("None"), one("belt", "Pouches, keys, skull")], onlyWith: { key: "main", is: ["dress", "tunic"] } },
  { key: "ribs", label: "Between the ribs", choices: [none("Nothing"), one("nailed-heart", "Nailed heart")], onlyWith: { key: "main", is: ["none", "rags"] } },
  { key: "neck", label: "Neck", choices: [none("Bare"), one("scarf", "Scarf", { dyed: true }), one("iron-rings", "Iron rings, on the arms too"), one("collar-chain", "Iron collar and chain", { offeredWhen: DEAD })], dye: { key: "neckColour", label: "Scarf colour", blank: "#6b2a22" } },
  { key: "back", label: "Back", choices: [none("Bare"), one("cloak", "Cloak", { dyed: true }), one("quiver", "Quiver")], dye: { key: "backColour", label: "Cloak colour", blank: "#3a3430" } },
  { key: "shoulder", label: "Shoulder", choices: [none("Bare"), one("shoulder-plate", "Rusty plate"), one("shoulder-spikes", "Spiked plate", { offeredWhen: DEAD })], forGear: true },
  { key: "arms", label: "Forearms", choices: [none("Bare"), one("wraps-arms", "Bandages", { covers: ["skin-forearms"], dyed: true })], dye: { key: "armsColour", label: "Bandage colour", blank: "#d8cbb0" } },
  {
    key: "feet",
    label: "Feet",
    choices: [none("Bare"), one("wraps-feet", "Bandages", { covers: FEET, dyed: true }), one("boots", "Boots", { covers: FEET })],
    dye: { key: "feetColour", label: "Foot bandage colour", blank: "#b5a68c" },
  },
];

/** All that people wear, from the head down. */
export const PEOPLES_WEAR: readonly Section[] = [
  { key: "head", label: "Head", slots: HEAD_SLOTS },
  { key: "clothes", label: "Clothes", slots: CLOTHES_SLOTS },
];
