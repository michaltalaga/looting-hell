import type { CampTarget } from "./presentation/camp/campScene";
import type { CampScreenParts } from "./presentation/camp/campScreen";
import { EditorFrame } from "./presentation/dom/editorFrame/editorFrame";

/** What a page opened again keeps in its history: the fighter whose card it opens with. */
interface Kept {
  readonly editedFighter?: string;
}

/**
 * Editing from the camp, for the game run on the developer's own machine (`npm start`), where the content editor is
 * beside it. What a save changes is built into the page, so the camp is opened again, on the same game and the same fighter.
 */
export function localEditing(window: Window): Pick<CampScreenParts, "typeEditor" | "opensOn"> {
  const kept = (window.history.state ?? {}) as Kept;
  const opensOn: CampTarget | null = kept.editedFighter ? { kind: "fighter", id: kept.editedFighter } : null;
  const typeEditor = new EditorFrame(window.document.body, ({ fighterId }) => {
    window.history.replaceState({ ...kept, editedFighter: fighterId } satisfies Kept, "");
    window.location.reload();
  });
  return { typeEditor, opensOn };
}
