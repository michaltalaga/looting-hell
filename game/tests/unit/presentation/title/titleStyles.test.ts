// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TitleCue } from "../../../../src/application/title/titleFlow";
import type { TitleEntryModel, TitleViewModel } from "../../../../src/application/title/titleView";
import { TITLE_STYLES } from "../../../../src/composition/composeTitle";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { DomTitleView } from "../../../../src/presentation/title/domTitleView";
import type { ParticleField, ParticleRules } from "../../../../src/presentation/title/particleField";
import type { TitleStyle } from "../../../../src/presentation/title/titleStyle";
import { ManualFrames, stubCanvases } from "./titleTestKit";

const ENTRIES: readonly TitleEntryModel[] = [
  { id: "campaign", label: "Campaign", value: null },
  { id: "account", label: "Account", value: null },
  { id: "style", label: "Title screen", value: "Any" },
];
/** Long enough for every style's opening, its timed effects and several of its repeating ones. */
const A_WHILE_MS = 12_000;
const FRAME_MS = 16;

/** Wraps a style so the test sees the particle fields it makes. */
function watched(style: TitleStyle) {
  const fields: ParticleField<unknown>[] = [];
  const wrapped: TitleStyle = {
    ...style,
    mount: (host) =>
      style.mount({
        ...host,
        particles: <P>(rules: ParticleRules<P>, depth: "back" | "front") => {
          const field = host.particles(rules, depth);
          fields.push(field as ParticleField<unknown>);
          return field;
        },
      }),
  };
  return { style: wrapped, fields };
}

let root: HTMLElement;
let frames: ManualFrames;
let drawCalls: () => number;

function show(style: TitleStyle, still = false) {
  const view = new DomTitleView(root, [style], { random: new SeededRandom(7), frames, still });
  const model = (stage: TitleViewModel["stage"]): TitleViewModel => ({ styleId: style.id, stage, selected: 0, entries: ENTRIES, release: "v1.2.3" });
  view.render(model("intro"));
  return { view, model, screen: root.querySelector<HTMLElement>(".title-screen") as HTMLElement };
}

/** Plays time forward: timers and frames together. */
function play(ms: number) {
  for (let t = 0; t < ms; t += FRAME_MS) {
    vi.advanceTimersByTime(FRAME_MS);
    frames.tick(FRAME_MS);
  }
}

const particles = (fields: readonly ParticleField<unknown>[]) => fields.reduce((sum, field) => sum + field.particleCount, 0);
const fire = (target: Element, animationName: string) => target.dispatchEvent(Object.assign(new Event("animationend"), { animationName }));

beforeEach(() => {
  vi.useFakeTimers();
  drawCalls = stubCanvases();
  root = document.createElement("div");
  document.body.append(root);
  frames = new ManualFrames();
});

afterEach(() => {
  root.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe.each(TITLE_STYLES.map((style) => [style.id, style] as const))("the %s title screen", (_id, original) => {
  it("shows the game's name", () => {
    show(original);
    const named = root.querySelector('[alt="Looting Hell"], [aria-label="Looting Hell"]');
    expect(named).not.toBeNull();
  });

  it("keeps drawing while it plays, through its opening, its menu and its repeating effects", () => {
    const { view, model } = show(original);
    play(original.introMs);
    view.render(model("menu"));
    view.cue({ type: "opened", index: 0 });
    const before = drawCalls();
    play(A_WHILE_MS);
    expect(drawCalls()).toBeGreaterThan(before);
  });

  it("throws particles when an entry is chosen", () => {
    const { style, fields } = watched(original);
    const { view, model } = show(style);
    view.render(model("menu"));
    const before = particles(fields);
    view.cue({ type: "chosen", index: 1 });
    expect(particles(fields)).toBeGreaterThan(before);
    play(A_WHILE_MS);
  });

  it("answers every cue, about an entry or not", () => {
    const { view, model } = show(original);
    view.render(model("menu"));
    const cues: TitleCue[] = [{ type: "skipped" }, { type: "opened", index: 2 }, { type: "moved", index: 1 }, { type: "turned", index: 2, by: 1 }, { type: "chosen", index: 0 }];
    for (const cue of cues) expect(() => view.cue(cue)).not.toThrow();
    play(A_WHILE_MS);
  });

  it("stands still for a player who asks for less motion: nothing is thrown or timed", () => {
    const { style, fields } = watched(original);
    const { view, model } = show(style, true);
    view.render(model("menu"));
    const before = particles(fields);
    view.cue({ type: "chosen", index: 0 });
    expect(particles(fields)).toBe(before);
    expect(frames.waiting).toBe(0);
  });
});

describe("style details", () => {
  const style = (id: string) => TITLE_STYLES.find((candidate) => candidate.id === id) as TitleStyle;

  it("molten gold: the letters' landing throws embers, unless the opening was skipped", () => {
    const molten = watched(style("molten"));
    show(molten.style);
    const before = particles(molten.fields);
    vi.advanceTimersByTime(style("molten").introMs);
    expect(particles(molten.fields)).toBeGreaterThan(before);

    const skipped = watched(style("molten"));
    const { view } = show(skipped.style);
    view.cue({ type: "skipped" });
    const atSkip = particles(skipped.fields);
    vi.advanceTimersByTime(style("molten").introMs);
    expect(particles(skipped.fields)).toBe(atSkip);
  });

  it("molten gold: every entry has its fire, those made anew as the menu changes too", () => {
    const { view, model } = show(style("molten"));
    const fires = () => [...root.querySelectorAll(".ts-entry")].map((entry) => entry.querySelectorAll(".mg-fire").length);
    expect(fires()).toEqual(ENTRIES.map(() => 1));
    view.render({ ...model("menu"), entries: ENTRIES.map((entry) => (entry.id === "style" ? { ...entry, value: "Molten gold" } : entry)) });
    expect(fires()).toEqual(ENTRIES.map(() => 1));
  });

  it("cartoon: the sack spills coins once the opening is over, not during it", () => {
    const cartoon = watched(style("cartoon"));
    const { view, model } = show(cartoon.style);
    const before = particles(cartoon.fields);
    vi.advanceTimersByTime(1000);
    expect(particles(cartoon.fields)).toBe(before);
    view.render(model("menu"));
    vi.advanceTimersByTime(1000);
    expect(particles(cartoon.fields)).toBeGreaterThan(before);
  });

  it("cartoon and emblem: a jump or a flip ends when its animation does, so it can play again", () => {
    for (const [id, selector, className] of [["cartoon", ".ct-bob", "ct-jump"], ["emblem", ".em-sway", "em-flip"]] as const) {
      const { view, model } = show(style(id));
      view.render(model("menu"));
      view.cue({ type: "opened", index: 0 });
      const moving = root.querySelector(selector) as HTMLElement;
      expect(moving.classList.contains(className)).toBe(true);
      fire(moving, "something-else");
      expect(moving.classList.contains(className)).toBe(true);
      fire(moving, className);
      expect(moving.classList.contains(className)).toBe(false);
    }
  });

  it("emblem: crumbs fall from the bite now and then", () => {
    const emblem = watched(style("emblem"));
    show(emblem.style);
    expect(particles(emblem.fields)).toBe(0);
    vi.advanceTimersByTime(1400);
    expect(particles(emblem.fields)).toBeGreaterThan(0);
  });
});
