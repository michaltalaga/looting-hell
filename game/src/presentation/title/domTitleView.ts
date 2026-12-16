import type { TitleCue, TitleInput } from "../../application/title/titleFlow";
import type { TitleEntryModel, TitleView, TitleViewModel } from "../../application/title/titleView";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { RandomSource } from "../../domain/ports/randomSource";
import type { FrameClock, ParticleRules } from "./particleField";
import { ParticleField } from "./particleField";
import { replay } from "./styles/kit";
import type { TitleStyle, TitleStyleCues, TitleStyleHost } from "./titleStyle";
import "./titleScreen.css";

/** What the screen needs from its surroundings, so tests can stand in for the browser's clock and dice. */
export interface TitleScreenEnvironment {
  readonly random: RandomSource;
  readonly frames: FrameClock;
  /** The player asked for less motion. */
  readonly still: boolean;
}

/** Keys that are never a "press any key". */
const IGNORED_KEYS = new Set(["Tab", "Shift", "Control", "Alt", "Meta", "CapsLock"]);
const MENU_KEYS: Readonly<Record<string, TitleInput>> = {
  ArrowDown: { type: "move", by: 1 },
  s: { type: "move", by: 1 },
  ArrowUp: { type: "move", by: -1 },
  w: { type: "move", by: -1 },
  ArrowRight: { type: "turn", by: 1 },
  d: { type: "turn", by: 1 },
  ArrowLeft: { type: "turn", by: -1 },
  a: { type: "turn", by: -1 },
  Enter: { type: "choose" },
  " ": { type: "choose" },
  Escape: { type: "back" },
  Backspace: { type: "back" },
};

interface Mounted {
  readonly style: TitleStyle;
  readonly cues: TitleStyleCues;
  readonly timers: number[];
  readonly fields: ParticleField<unknown>[];
}

/**
 * Draws the title screen: a style's picture over a prompt and a menu. The screen owns the flow's
 * keys, taps and menu; the style (a provider) owns the look and its animations.
 */
export class DomTitleView implements TitleView {
  private readonly root: HTMLElement;
  private readonly styles: ReadonlyMap<string, TitleStyle>;
  private readonly env: TitleScreenEnvironment;
  private readonly listeners = new Set<(input: TitleInput) => void>();
  private screen: HTMLElement | null = null;
  private menu: HTMLElement | null = null;
  private mounted: Mounted | null = null;
  private model: TitleViewModel | null = null;
  /** The tap that opens the menu is followed by a click; it mustn't also choose an entry. */
  private swallowClick = false;

  constructor(root: HTMLElement, styles: readonly TitleStyle[], env: TitleScreenEnvironment) {
    this.root = root;
    this.styles = new Map(styles.map((style) => [style.id, style]));
    this.env = env;
    const view = root.ownerDocument.defaultView;
    root.ownerDocument.addEventListener("keydown", (event) => this.onKey(event));
    view?.addEventListener("resize", () => this.mounted?.fields.forEach((field) => field.fit()));
  }

  render(model: TitleViewModel): void {
    const previous = this.model;
    this.model = model;
    if (this.mounted?.style.id !== model.styleId) this.mount(model);
    else if (previous && !sameEntries(previous.entries, model.entries)) this.fillMenu(model.entries);
    const screen = this.screen as HTMLElement;
    screen.dataset["stage"] = model.stage;
    this.entryButtons().forEach((button, index) => {
      button.classList.toggle("on", model.stage === "menu" && index === model.selected);
      button.setAttribute("aria-current", String(model.stage === "menu" && index === model.selected));
    });
  }

  cue(cue: TitleCue): void {
    const entry = "index" in cue ? (this.entryButtons()[cue.index] ?? null) : null;
    if (cue.type === "skipped") this.screen?.classList.add("is-skipped");
    if (cue.type === "chosen" && entry) replay(entry, "chosen");
    this.mounted?.cues.cue(cue, entry);
  }

  onInput(listener: (input: TitleInput) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(input: TitleInput): void {
    for (const listener of [...this.listeners]) listener(input);
  }

  private mount(model: TitleViewModel): void {
    const style = this.styles.get(model.styleId);
    if (!style) throw new Error(`No title screen "${model.styleId}"`);
    this.unmount();
    const screen = element("div", "title-screen");
    screen.dataset["style"] = style.id;
    screen.dataset["testid"] = "title-screen";
    const back = element("div", "ts-back");
    const front = element("div", "ts-front");
    const stage = element("main", "ts-stage");
    const art = element("div", "ts-art");
    const menu = element("div", "ts-menu");
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Title menu");
    const panel = element("nav", "ts-panel");
    panel.append(prompt(), menu);
    const cell = element("div", "ts-cell");
    cell.append(art);
    stage.append(cell, panel);
    screen.append(back, stage, front);
    screen.addEventListener("pointerdown", (event) => this.onPointerDown(event));
    this.root.replaceChildren(screen);
    this.screen = screen;
    this.menu = menu;
    this.fillMenu(model.entries);

    const timers: number[] = [];
    const fields: ParticleField<unknown>[] = [];
    const view = this.root.ownerDocument.defaultView as Window;
    const host: TitleStyleHost = {
      screen,
      stage,
      art,
      back,
      front,
      random: this.env.random,
      still: this.env.still,
      particles: <P>(rules: ParticleRules<P>, depth: "back" | "front") => {
        const canvas = element("canvas", "ts-canvas");
        (depth === "back" ? back : front).append(canvas);
        const field = new ParticleField(canvas, rules, this.env.frames, this.env.still);
        fields.push(field as ParticleField<unknown>);
        return field;
      },
      after: (ms, task) => {
        if (!this.env.still) timers.push(view.setTimeout(task, ms));
      },
      every: (ms, task) => {
        if (!this.env.still) timers.push(view.setInterval(task, ms));
      },
    };
    this.mounted = { style, cues: style.mount(host), timers, fields };
    timers.push(view.setTimeout(() => this.emit({ type: "introDone" }), this.env.still ? 0 : style.introMs));
  }

  private unmount(): void {
    if (!this.mounted) return;
    const view = this.root.ownerDocument.defaultView as Window;
    this.mounted.timers.forEach((id) => {
      view.clearTimeout(id);
      view.clearInterval(id);
    });
    this.mounted.fields.forEach((field) => field.stop());
    this.mounted = null;
  }

  private fillMenu(entries: readonly TitleEntryModel[]): void {
    const buttons = entries.map((entry, index) => {
      const button = element("button", "ts-entry");
      button.type = "button";
      button.setAttribute("role", "menuitem");
      button.dataset["entry"] = entry.id;
      button.style.setProperty("--i", String(index));
      button.append(element("span", "ts-label", entry.label));
      if (entry.value !== null) button.append(" ", element("span", "ts-value", entry.value));
      button.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse") this.emit({ type: "point", index });
      });
      button.addEventListener("focus", () => this.emit({ type: "point", index }));
      button.addEventListener("click", () => this.onEntryClick(index));
      return button;
    });
    this.entryButtons().forEach((button) => button.remove());
    this.menu?.append(...buttons);
  }

  private entryButtons(): HTMLButtonElement[] {
    return [...(this.menu?.querySelectorAll<HTMLButtonElement>(".ts-entry") ?? [])];
  }

  private onKey(event: KeyboardEvent): void {
    if (!this.model || IGNORED_KEYS.has(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (this.model.stage !== "menu") {
      if (!event.repeat) this.emit({ type: "press" });
      return;
    }
    const input = MENU_KEYS[event.key];
    if (!input) return;
    event.preventDefault();
    this.emit(input);
  }

  private onPointerDown(event: PointerEvent): void {
    this.swallowClick = this.model?.stage !== "menu";
    if (!this.swallowClick) return;
    event.preventDefault();
    this.emit({ type: "press" });
  }

  private onEntryClick(index: number): void {
    if (this.swallowClick || this.model?.stage !== "menu") {
      this.swallowClick = false;
      return;
    }
    this.emit({ type: "choose", index });
  }
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  made.className = className;
  if (text !== undefined) made.textContent = text;
  return made;
}

/** "Press any key" on a keyboard, "Tap to begin" on a touch screen: CSS shows the one that fits. */
function prompt(): HTMLElement {
  const text = element("p", "ts-prompt");
  text.append(element("span", "ts-key", "Press any key"), element("span", "ts-tap", "Tap to begin"));
  return text;
}

function sameEntries(a: readonly TitleEntryModel[], b: readonly TitleEntryModel[]): boolean {
  return a.length === b.length && a.every((entry, i) => entry.id === b[i]?.id && entry.label === b[i]?.label && entry.value === b[i]?.value);
}
