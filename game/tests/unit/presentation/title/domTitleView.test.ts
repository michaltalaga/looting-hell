// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TitleCue, TitleInput } from "../../../../src/application/title/titleFlow";
import type { TitleEntryModel, TitleViewModel } from "../../../../src/application/title/titleView";
import { DomTitleView } from "../../../../src/presentation/title/domTitleView";
import type { TitleStyle, TitleStyleHost } from "../../../../src/presentation/title/titleStyle";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { ManualFrames, stubCanvases } from "./titleTestKit";

const ENTRIES: readonly TitleEntryModel[] = [
  { id: "campaign", label: "Campaign", value: null },
  { id: "account", label: "Account", value: null },
  { id: "style", label: "Title screen", value: "Plain" },
];
const INTRO_MS = 1000;

/** A style that records what the screen lends it and tells it. */
function recordingStyle(id: string) {
  const record = { hosts: [] as TitleStyleHost[], cues: [] as { cue: TitleCue; entry: HTMLElement | null }[], ran: [] as string[] };
  const style: TitleStyle = {
    id,
    name: id,
    introMs: INTRO_MS,
    mount(host) {
      record.hosts.push(host);
      host.art.innerHTML = '<img alt="Looting Hell">';
      host.screen.querySelector(".ts-menu")?.insertAdjacentHTML("afterbegin", '<span class="ornament"></span>');
      host.particles({ count: 1, spawn: () => ({}), step: () => true, draw: () => {} }, "back");
      host.particles({ count: 1, spawn: () => ({}), step: () => true, draw: () => {} }, "front");
      host.after(500, () => record.ran.push("after"));
      host.every(300, () => record.ran.push("every"));
      return { cue: (cue, entry) => record.cues.push({ cue, entry }) };
    },
  };
  return { style, record };
}

let root: HTMLElement;
let frames: ManualFrames;
let inputs: TitleInput[];

function setUp(still = false) {
  const plain = recordingStyle("plain");
  const other = recordingStyle("other");
  const view = new DomTitleView(root, [plain.style, other.style], { random: new SeededRandom(1), frames, still });
  // Views from earlier tests still listen to the document, so each view reports into its own list.
  const heard: TitleInput[] = [];
  inputs = heard;
  view.onInput((input) => heard.push(input));
  return { view, plain: plain.record, other: other.record };
}

const model = (overrides: Partial<TitleViewModel> = {}): TitleViewModel => ({ styleId: "plain", stage: "intro", selected: 0, entries: ENTRIES, release: "v1.2.3", ...overrides });
const screen = () => root.querySelector<HTMLElement>(".title-screen") as HTMLElement;
const entries = () => [...root.querySelectorAll<HTMLButtonElement>(".ts-entry")];
const key = (name: string, options: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent("keydown", { key: name, cancelable: true, ...options });
  document.dispatchEvent(event);
  return event;
};
const pointer = (target: Element, type: string, pointerType = "mouse") => target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true }), { pointerType }));

beforeEach(() => {
  vi.useFakeTimers();
  stubCanvases();
  root = document.createElement("div");
  document.body.append(root);
  frames = new ManualFrames();
  inputs = [];
});

afterEach(() => {
  root.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("DOM title view", () => {
  it("draws the style's picture over a menu of the entries, and marks the stage", () => {
    const { view } = setUp();
    view.render(model());
    expect(screen().dataset["style"]).toBe("plain");
    expect(screen().dataset["stage"]).toBe("intro");
    expect(root.querySelector(".ts-art img")).not.toBeNull();
    expect(entries().map((entry) => entry.dataset["entry"])).toEqual(["campaign", "account", "style"]);
    expect(entries()[2]?.querySelector(".ts-value")?.textContent).toBe("Plain");
    expect(root.querySelectorAll(".ts-back canvas, .ts-front canvas")).toHaveLength(2);
  });

  it("shows which release the game is while the opening plays, and after a change of style", () => {
    const { view } = setUp();
    for (const styleId of ["plain", "other"]) {
      view.render(model({ styleId }));
      expect(root.querySelector(".ts-release")?.textContent).toBe("v1.2.3");
    }
  });

  it("marks the picked entry only while the menu is open", () => {
    const { view } = setUp();
    view.render(model({ selected: 1 }));
    expect(root.querySelectorAll(".ts-entry.on")).toHaveLength(0);
    view.render(model({ stage: "menu", selected: 1 }));
    expect(entries().map((entry) => entry.classList.contains("on"))).toEqual([false, true, false]);
    expect(entries()[1]?.getAttribute("aria-current")).toBe("true");
  });

  it("reports the end of the style's opening, at once when the player asks for less motion", () => {
    setUp().view.render(model());
    vi.advanceTimersByTime(INTRO_MS - 1);
    expect(inputs).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(inputs).toEqual([{ type: "introDone" }]);

    setUp(true).view.render(model());
    vi.advanceTimersByTime(0);
    expect(inputs).toEqual([{ type: "introDone" }]);
  });

  it("runs a style's timed tasks, but none when the player asks for less motion", () => {
    const moving = setUp();
    moving.view.render(model());
    vi.advanceTimersByTime(900);
    expect(moving.plain.ran).toEqual(["every", "after", "every", "every"]);

    const still = setUp(true);
    still.view.render(model());
    vi.advanceTimersByTime(900);
    expect(still.plain.ran).toEqual([]);
  });

  it("turns any key into a press during the opening, but not a held key or a modifier", () => {
    const { view } = setUp();
    view.render(model());
    key("x");
    key("x", { repeat: true });
    key("Shift");
    key("r", { ctrlKey: true });
    expect(inputs).toEqual([{ type: "press" }]);
  });

  it("maps the menu's keys to moves, turns, choices and back", () => {
    const { view } = setUp();
    view.render(model({ stage: "menu" }));
    const pressed = ["ArrowDown", "w", "ArrowRight", "a", "Enter"].map((name) => key(name));
    expect(inputs).toEqual([{ type: "move", by: 1 }, { type: "move", by: -1 }, { type: "turn", by: 1 }, { type: "turn", by: -1 }, { type: "choose" }]);
    expect(pressed.every((event) => event.defaultPrevented)).toBe(true);
    expect(key("q").defaultPrevented).toBe(false);
  });

  it("ignores keys before anything is drawn", () => {
    setUp();
    key("x");
    expect(inputs).toEqual([]);
  });

  it("turns a tap into a press during the opening, without the click that follows choosing an entry", () => {
    const { view } = setUp();
    view.render(model());
    const entry = entries()[0] as HTMLButtonElement;
    pointer(entry, "pointerdown", "touch");
    view.render(model({ stage: "menu" }));
    entry.click();
    expect(inputs).toEqual([{ type: "press" }]);
    entry.click();
    expect(inputs).toEqual([{ type: "press" }, { type: "choose", index: 0 }]);
  });

  it("picks an entry under the mouse or in focus, and chooses the one clicked", () => {
    const { view } = setUp();
    view.render(model({ stage: "menu" }));
    const [first, second, third] = entries() as [HTMLButtonElement, HTMLButtonElement, HTMLButtonElement];
    pointer(second, "pointerdown");
    pointer(second, "pointerenter");
    pointer(first, "pointerenter", "touch");
    third.focus();
    third.click();
    expect(inputs).toEqual([{ type: "point", index: 1 }, { type: "point", index: 2 }, { type: "choose", index: 2 }]);
  });

  it("ignores a click on an entry while the menu is closed", () => {
    const { view } = setUp();
    view.render(model());
    entries()[0]?.click();
    expect(inputs).toEqual([]);
  });

  it("passes cues to the style with the entry they are about, and marks a skip and a choice", () => {
    const { view, plain } = setUp();
    view.render(model({ stage: "menu" }));
    view.cue({ type: "chosen", index: 1 });
    view.cue({ type: "skipped" });
    expect(plain.cues.map(({ cue, entry }) => [cue.type, entry?.dataset["entry"] ?? null])).toEqual([["chosen", "account"], ["skipped", null]]);
    expect(entries()[1]?.classList.contains("chosen")).toBe(true);
    expect(screen().classList.contains("is-skipped")).toBe(true);
  });

  it("keeps the style's own ornaments when only the menu's words change", () => {
    const { view, plain } = setUp();
    view.render(model());
    view.render(model({ entries: [...ENTRIES.slice(0, 2), { id: "style", label: "Title screen", value: "Other" }] }));
    expect(plain.hosts).toHaveLength(1);
    expect(root.querySelector(".ts-menu .ornament")).not.toBeNull();
    expect(entries()).toHaveLength(3);
    expect(entries()[2]?.querySelector(".ts-value")?.textContent).toBe("Other");
  });

  it("swaps in another style whole, stopping the old one's timers and particles", () => {
    const { view, plain, other } = setUp();
    view.render(model());
    view.render(model({ styleId: "other" }));
    expect(screen().dataset["style"]).toBe("other");
    expect(other.hosts).toHaveLength(1);
    vi.advanceTimersByTime(900);
    expect(plain.ran).toEqual([]);
    frames.tick();
    expect(frames.waiting, "only the new style's two fields ask for frames").toBe(2);
  });

  it("refuses a style it doesn't have", () => {
    expect(() => setUp().view.render(model({ styleId: "missing" }))).toThrow();
  });

  it("stops passing input to a listener that left", () => {
    const { view } = setUp();
    const heard: TitleInput[] = [];
    const leave = view.onInput((input) => heard.push(input));
    view.render(model());
    leave();
    key("x");
    expect(heard).toEqual([]);
  });

  it("resizes the particles' canvases with the window", () => {
    const { view } = setUp();
    view.render(model());
    const canvas = root.querySelector("canvas") as HTMLCanvasElement;
    canvas.width = 1;
    window.dispatchEvent(new Event("resize"));
    expect(canvas.width).not.toBe(1);
  });
});
