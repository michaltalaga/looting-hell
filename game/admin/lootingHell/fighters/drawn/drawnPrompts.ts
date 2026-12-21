import type { FamilyWords } from "./bodyFamilies.ts";

/** What AI is told at each step that draws a fighter, and what to keep out of each picture. */
export interface DrawnPrompts {
  /** The fighter's concept art: one picture of it from the front. */
  readonly concept: string;
  readonly conceptAvoid: string;
  /** Its four views, painted over its family's body in clay seen from four sides, like the concept art. */
  readonly views: string;
  readonly viewsAvoid: string;
  /** Its 3D model's clay views repainted as the fighter, so the painting lies on the model's own shapes. */
  readonly repaint: string;
  readonly repaintAvoid: string;
}

/**
 * Every drawn fighter's style, whatever the warband's art is drawn in: the drawings end up printed on the model, and a
 * comic's ink and hatching there read as dirt and dark smears, and Pixal3D carves them into the face. FLUX copies the
 * style of the pictures it is given whatever the prompt asks, so no picture of the chain may have ink (Michal, 2026-12-21).
 * Outlines, where wanted, are the game's to draw.
 */
const FIGURE_STYLE = "a hand-painted 3D game character, soft painted colours with gentle even shading, smooth clean skin, no outlines, no ink lines, no hatching";
const NO_INK = "ink outlines, line art, hatching, comic";
const FLAT_LIGHT = "Even flat light, no cast shadows. Plain flat light grey background, no text, no labels.";
/** The grid every four-view picture is: the order Pixal3D reads the views in. */
const GRID = "top-left seen from the front, top-right seen from its right side (it faces left), bottom-left seen from directly behind (we see its back, no face), bottom-right seen from its left side (it faces right)";
const CONCEPT_AVOID = `text, labels, watermark, weapon, cropped, dull colours, photo, extra heads, ${NO_INK}`;
/** Two front views and a face on the back were FLUX's usual faults in four-view sheets (2026-12-20). */
const VIEWS_AVOID = `text, labels, grey clay, mannequin, extra creatures, cropped, dull colours, ground shadow, face in the back view, two front views, weapon, ${NO_INK}`;
const REPAINT_AVOID = `text, labels, grey clay, extra people, cropped, dull colours, ground shadow, face in the back view, moved features, weapon, ${NO_INK}, drawn shadows, dirt, smudges`;
/** The repaint becomes the model's colour texture, lit again by the game: shading drawn on it would shade twice. */
const FLAT_COLOUR = "Paint it as the model's colour texture: flat even colours, each part one clean colour with only its own cloth pattern, no ink outlines, no hatching, no drawn shadows or highlights. Skin is one smooth even tone; the eyes, brows and lips are small clean colour shapes.";
/** A snout drawn from the front once put a rat-man's mouth on his throat (2026-12-20). */
const FEATURES_ON_THE_CLAY = "Paint the eyes, nose and mouth exactly on the clay head's own shapes, seen from that side. A snout or muzzle pointing at us is seen end-on: its nose sits on its tip in the middle of the face, its mouth just under that, not further down.";

/** The prompts that draw a fighter of this appearance in its family's pose. */
export function drawnPrompts(appearance: string, family: FamilyWords): DrawnPrompts {
  const looks = sentence(appearance);
  const avoid = (base: string) => (family.avoid.trim() ? `${base}, ${family.avoid.trim()}` : base);
  const face = family.face.trim() ? ` ${sentence(family.face)}.` : "";
  return {
    concept: `Full-body concept art of ${looks}, ${sentence(family.pose)}.${face} Drawn as ${FIGURE_STYLE}. ${FLAT_LIGHT}`,
    conceptAvoid: avoid(CONCEPT_AVOID),
    views: `The first picture is a 2x2 grid of one grey clay model: ${GRID}. Paint over each clay model, keeping it exactly where it is, at its size, in its pose and seen from its side. ` +
      `Turn each into this exact figure from the second picture, the same figure, clothes and colours: ${looks}. The bottom-left view shows only its back: ${sentence(family.back)}. ${sentence(family.limbs)}.${face} ` +
      `Painted as ${FIGURE_STYLE}. ${FLAT_LIGHT}`,
    viewsAvoid: avoid(VIEWS_AVOID),
    repaint: `The first picture is a 2x2 grid of one grey clay figure: ${GRID}. The second picture shows the same figure drawn and painted, in the same four views. ` +
      `Paint over each clay figure so it becomes this exact figure: ${looks}, in the colours and clothes of the second picture. ${FLAT_COLOUR} ` +
      `Keep every clay shape exactly where it is and as big as it is: the outline, the pose, the head and its features, the limbs, hands and fingers, the clothes and their folds. ${FEATURES_ON_THE_CLAY}${face} ${FLAT_LIGHT}`,
    repaintAvoid: avoid(REPAINT_AVOID),
  };
}

/** A prompt with a note on what to change put first among its wishes, for another try. */
export function steeredPrompt(prompt: string, note: string): string {
  return note.trim() ? `${prompt} Above all: ${sentence(note)}.` : prompt;
}

/** Words as the middle of a sentence: without the full stop and spaces they may end with. */
function sentence(words: string): string {
  return words.trim().replace(/[.\s]+$/, "");
}
