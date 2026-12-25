// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placeFromHash } from "../../../../admin/editor/places.ts";
import type { RosterRowModel } from "../../../../src/application/view/viewModel";
import { strategicViewModel } from "../../../../src/application/view/strategicViewModel";
import type { CampScreenModel } from "../../../../src/application/view/viewModel";
import { localEditing } from "../../../../src/localEditing";
import { EditorFrame, fighterTypePage } from "../../../../src/presentation/editorFrame/editorFrame";
import { newsIn, tellGame } from "../../../../src/presentation/editorFrame/editorNews";
import { context, newCampaign } from "../../support/fixtures";

const ctx = context();
const { screen: camp } = strategicViewModel(newCampaign(ctx), ctx, { notice: null, busy: false }) as { screen: CampScreenModel };
const FIGHTER = camp.roster[0]!;

let host: HTMLElement;
const overlay = () => host.querySelector('[role="dialog"]');
const frame = () => host.querySelector("iframe")!;
/** What a message from a window, the editor's unless told otherwise, says to the game. */
const hears = (data: unknown, source: MessageEventSource | null = frame().contentWindow) => window.dispatchEvent(new MessageEvent("message", { data, source }));

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
});
afterEach(() => host.remove());

describe("the content editor over the game", () => {
  it("opens on the fighter type's own page, at an address the editor knows", () => {
    const page = fighterTypePage("mad-megs-mob", "rioter");
    expect(placeFromHash(new URL(page, "http://game").hash)).toEqual({ kind: "record", collection: "warbands", id: "mad-megs-mob", item: { list: "recruits", id: "rioter" } });
    new EditorFrame(host, () => undefined).open("mad-megs-mob", FIGHTER);
    expect(frame().getAttribute("src")).toBe(fighterTypePage("mad-megs-mob", FIGHTER.recruitId));
  });

  it("goes when the editor says it is closed, giving the focus back, and tells of the fighter only if something was saved", () => {
    const saved: RosterRowModel[] = [];
    const editor = new EditorFrame(host, (fighter) => saved.push(fighter));
    const opener = document.createElement("button");
    host.append(opener);
    opener.focus();
    const closed = vi.fn();
    editor.open("mad-megs-mob", FIGHTER, closed);
    expect(closed).not.toHaveBeenCalled();
    hears({ closedEditor: { saved: false } });
    expect(overlay()).toBeNull();
    expect(closed).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(opener);
    expect(saved).toEqual([]);
    editor.open("mad-megs-mob", FIGHTER);
    hears({ closedEditor: { saved: true } });
    expect(overlay()).toBeNull();
    expect(saved).toEqual([FIGHTER]);
  });

  it("stays for what isn't the editor's word: another message, or another window", () => {
    const saved = vi.fn();
    new EditorFrame(host, saved).open("mad-megs-mob", FIGHTER);
    for (const other of ["closedEditor", null, { closedEditor: true }, { closedEditor: { saved: "yes" } }]) hears(other);
    hears({ closedEditor: { saved: true } }, window);
    expect(overlay()).not.toBeNull();
    expect(saved).not.toHaveBeenCalled();
  });

  it("is told of by the page in the frame in words the game knows, and to the game's own address alone", () => {
    const posted: unknown[][] = [];
    const page = { parent: { postMessage: (...message: unknown[]) => posted.push(message) }, location: { origin: "http://127.0.0.1:5174" } } as unknown as Window;
    tellGame(page, { closedEditor: { saved: true } });
    expect(newsIn(posted[0]?.[0])).toEqual({ closedEditor: { saved: true } });
    expect(posted[0]?.[1]).toBe("http://127.0.0.1:5174");
  });
});

describe("editing on the developer's own machine", () => {
  it("opens the camp again after a save, with the card of the fighter whose type was changed", () => {
    let state: unknown = null;
    const reload = vi.fn();
    const page = {
      document,
      history: {
        get state() {
          return state;
        },
        replaceState: (next: unknown) => (state = next),
      },
      location: { reload },
    } as unknown as Window;
    const { opensOn, typeEditor } = localEditing(page);
    expect(opensOn).toBeNull();
    typeEditor?.open("mad-megs-mob", FIGHTER);
    const source = document.querySelector("iframe")!.contentWindow;
    window.dispatchEvent(new MessageEvent("message", { data: { closedEditor: { saved: true } }, source }));
    expect(reload).toHaveBeenCalledOnce();
    expect(localEditing(page).opensOn).toEqual({ kind: "fighter", id: FIGHTER.fighterId });
  });
});
