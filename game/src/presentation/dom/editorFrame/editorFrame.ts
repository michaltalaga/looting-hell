import type { RosterRowModel } from "../../../application/view/viewModel";
import type { FighterTypeEditor } from "../../camp/typeEditor";
import { el } from "../elements";
import "./editorFrame.css";
import { newsIn } from "./editorNews";

/** Where the content editor shows a fighter type of a warband on a page of its own. */
export const fighterTypePage = (warbandTypeId: string, recruitId: string): string => `/admin/#record/warbands/${encodeURIComponent(warbandTypeId)}/recruits/${encodeURIComponent(recruitId)}`;

/** The content editor's own page of a fighter type, laid over the game in a frame until the player saves or closes it there. */
export class EditorFrame implements FighterTypeEditor {
  private readonly host: HTMLElement;
  private readonly onSaved: (fighter: RosterRowModel) => void;

  /** `onSaved` is told of the fighter whose type was changed, once the content and the models made of it are ready. */
  constructor(host: HTMLElement, onSaved: (fighter: RosterRowModel) => void) {
    this.host = host;
    this.onSaved = onSaved;
  }

  open(warbandTypeId: string, fighter: RosterRowModel, onClosed?: () => void): void {
    const window = this.host.ownerDocument.defaultView;
    const opener = this.host.ownerDocument.activeElement;
    const name = `Edit ${fighter.figure.role}`;
    const frame = el("iframe", { attrs: { src: fighterTypePage(warbandTypeId, fighter.recruitId), "aria-label": name } });
    const overlay = el("div", { className: "editor-frame", attrs: { role: "dialog", "aria-modal": "true", "aria-label": name } }, el("p", { className: "muted" }, "Opening the editor…"), frame);
    const hear = (event: MessageEvent) => {
      const news = event.source === frame.contentWindow ? newsIn(event.data) : null;
      if (!news) return;
      window?.removeEventListener("message", hear);
      overlay.remove();
      if (opener instanceof HTMLElement) opener.focus();
      onClosed?.();
      if (news.closedEditor.saved) this.onSaved(fighter);
    };
    window?.addEventListener("message", hear);
    // Keys go to the editor at once, such as Escape, which closes it.
    frame.addEventListener("load", () => frame.contentWindow?.focus());
    this.host.append(overlay);
  }
}
