import type { Option } from "../../editor/schema.ts";

/** The bodies there are, each with every piece of the wardrobe cut to it. */
export const BUILDS: readonly Option[] = [
  { id: "woman", label: "Woman" },
  { id: "man", label: "Man" },
];

/** The body's skin, each region a mesh of its own, so clothes leave out what they cover. */
export const SKIN_MESHES = ["skin-collar", "skin-shoulders", "skin-chest", "skin-hips", "skin-thighs", "skin-knees", "skin-shins", "skin-feet", "skin-upper-arms", "skin-forearms", "skin-hands"] as const;
/** Hair's meshes: what a hat sits over, and the lengths that hang out from under it. */
export const HAIR_MESHES = ["dyed-crown", "dyed-lengths"] as const;

const [CROWN, LENGTHS] = HAIR_MESHES;
/** What any clothes for the whole body cover. */
const DRESSED = ["skin-shoulders", "skin-chest", "skin-hips", "skin-thighs", "skin-knees", "skin-upper-arms"];
const FEET = ["skin-shins", "skin-feet"];

/** One thing a slot offers: the pieces it puts on (their models' names), and what of the body and the hair they cover. */
export interface SlotChoice extends Option {
  readonly pieces: readonly string[];
  readonly covers?: readonly string[];
  /** Whether it takes the slot's colour. */
  readonly dyed?: boolean;
  /** Pieces of other slots it changes: which model is worn in place of which. */
  readonly instead?: Readonly<Record<string, string>>;
}

/** A place on a figure that takes one thing at a time: the choices there are, the first of them worn by a new figure. */
export interface Slot {
  readonly key: string;
  readonly label: string;
  readonly choices: readonly SlotChoice[];
  /** The colour its dyed choices take: the key it is kept under, its label, and a new figure's. */
  readonly dye?: { readonly key: string; readonly label: string; readonly blank: string };
  /** The slot beside it that decides whether this one is there at all, and the choices it is there for: a skull has no hair. */
  readonly onlyWith?: { readonly key: string; readonly is: readonly string[] };
}

/** Nothing in a slot. */
const none = (label: string): SlotChoice => ({ id: "none", label, pieces: [] });
/** One piece, called by its own name. */
const one = (id: string, label: string, more: Partial<SlotChoice> = {}): SlotChoice => ({ id, label, pieces: [id], ...more });

const HUMAN_HEADS = ["head-young", "head-old"];
const HUMAN = { key: "head", is: HUMAN_HEADS };
/** The heads with skin to cut. A scar goes into the skin, so each has a model of its own with it. */
const FACES = [...HUMAN_HEADS, "head-goat", "head-pig"];
/** A head's model with a scar. */
const scarred = (head: string): string => `${head}-scarred`;

/** What a figure has above its neck: hair and masks are shaped to human heads, and hats sit well on a skull too. */
export const HEAD_SLOTS: readonly Slot[] = [
  {
    key: "head",
    label: "Head",
    choices: [one("head-young", "Young"), one("head-old", "Old"), one("head-goat", "Goat", { dyed: true }), one("head-pig", "Pig"), one("head-skull", "Skull")],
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
    choices: [none("None"), one("third-eye", "Third eye"), one("horns", "Horns"), { id: "both", label: "Both", pieces: ["third-eye", "horns"] }],
    onlyWith: HUMAN,
  },
  {
    key: "hair",
    label: "Hair",
    choices: [none("Bald"), ...[one("hair-matted", "Matted"), one("hair-braids", "Braids"), one("hair-cropped", "Cropped"), one("hair-topknot", "Topknot")].map((hair) => ({ ...hair, dyed: true }))],
    dye: { key: "hairColour", label: "Hair colour", blank: "#4a3a2e" },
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
    onlyWith: { key: "head", is: [...HUMAN_HEADS, "head-skull"] },
  },
  { key: "mask", label: "Mask", choices: [none("None"), one("mask-iron", "Iron mask")], onlyWith: HUMAN },
];

/** What a figure wears below its neck. A dress or a tunic is always on; a tunic goes with something for the legs. */
export const CLOTHES_SLOTS: readonly Slot[] = [
  {
    key: "main",
    label: "Clothes",
    choices: [one("dress", "Dress", { covers: DRESSED, dyed: true }), one("tunic", "Tunic", { covers: DRESSED, dyed: true })],
    dye: { key: "mainColour", label: "Clothes colour", blank: "#6e6558" },
  },
  {
    key: "legs",
    label: "Legs",
    choices: [one("trousers", "Trousers", { dyed: true }), one("skirt", "Skirt", { dyed: true })],
    dye: { key: "legsColour", label: "Legs colour", blank: "#4a4038" },
    onlyWith: { key: "main", is: ["tunic"] },
  },
  { key: "over", label: "Over it", choices: [none("Nothing"), one("jerkin", "Jerkin"), one("breastplate", "Breastplate")] },
  { key: "apron", label: "Apron", choices: [none("None"), one("apron", "Butcher's apron")] },
  { key: "belt", label: "Belt", choices: [none("None"), one("belt", "Pouches, keys, skull")] },
  { key: "neck", label: "Neck", choices: [none("Bare"), one("scarf", "Scarf", { dyed: true })], dye: { key: "neckColour", label: "Scarf colour", blank: "#6b2a22" } },
  { key: "back", label: "Back", choices: [none("Bare"), one("cloak", "Cloak", { dyed: true })], dye: { key: "backColour", label: "Cloak colour", blank: "#3a3430" } },
  { key: "shoulder", label: "Shoulder", choices: [none("Bare"), one("shoulder-plate", "Rusty plate")] },
  { key: "arms", label: "Forearms", choices: [none("Bare"), one("wraps-arms", "Bandages", { covers: ["skin-forearms"], dyed: true })], dye: { key: "armsColour", label: "Bandage colour", blank: "#d8cbb0" } },
  {
    key: "feet",
    label: "Feet",
    choices: [none("Bare"), one("wraps-feet", "Bandages", { covers: FEET, dyed: true }), one("boots", "Boots", { covers: FEET })],
    dye: { key: "feetColour", label: "Foot bandage colour", blank: "#b5a68c" },
  },
];
