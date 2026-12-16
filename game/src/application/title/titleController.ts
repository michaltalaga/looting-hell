import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { PageNavigator } from "../../domain/ports/pageNavigator";
import type { SettingStore } from "../../domain/ports/settingStore";
import type { TitleCue, TitleFlowState, TitleInput } from "./titleFlow";
import { ARRIVAL, stepTitle } from "./titleFlow";
import type { TitleEntryModel, TitleView } from "./titleView";

/** A title screen the player can pick: its id, and the name the menu shows. */
export interface TitleStyleChoice {
  readonly id: string;
  readonly name: string;
}

export interface TitleDependencies {
  readonly view: TitleView;
  readonly styles: readonly TitleStyleChoice[];
  readonly settings: SettingStore;
  readonly navigator: PageNavigator;
  /** A title screen asked for by name, such as from the page's address; otherwise the one last picked. */
  readonly requestedStyle?: string | null;
}

/** Where the picked title screen is kept. */
export const TITLE_STYLE_SETTING = "titleStyle";

/** Connects the title screen's view to its rules: inputs become steps, and its menu opens pages or changes the screen. */
export class TitleController {
  private readonly deps: TitleDependencies;
  private flow: TitleFlowState = ARRIVAL;
  private styleIndex: number;

  constructor(deps: TitleDependencies) {
    if (deps.styles.length === 0) throw new Error("A title screen needs at least one style");
    this.deps = deps;
    this.styleIndex = this.indexOf(deps.requestedStyle ?? null) ?? this.indexOf(deps.settings.read(TITLE_STYLE_SETTING)) ?? 0;
  }

  start(): Unsubscribe {
    const stop = this.deps.view.onInput((input) => this.handle(input));
    this.render();
    return stop;
  }

  handle(input: TitleInput): void {
    const { state, cues } = stepTitle(this.flow, input, this.entries().length);
    this.flow = state;
    this.render();
    for (const cue of cues) {
      this.deps.view.cue(cue);
      this.act(cue);
    }
  }

  private act(cue: TitleCue): void {
    if (cue.type !== "chosen" && cue.type !== "turned") return;
    const entry = this.entries()[cue.index];
    if (entry?.id === "style") this.restyle(cue.type === "turned" ? cue.by : 1);
    else if (entry && cue.type === "chosen") this.deps.navigator.open(entry.id === "campaign" ? "camp" : "skirmish");
  }

  /** Shows the next (or previous) title screen from its opening, and keeps the choice. */
  private restyle(by: number): void {
    const count = this.deps.styles.length;
    this.styleIndex = (((this.styleIndex + by) % count) + count) % count;
    this.deps.settings.write(TITLE_STYLE_SETTING, this.style().id);
    this.flow = { stage: "intro", selected: this.flow.selected, afterIntro: "menu" };
    this.render();
  }

  private render(): void {
    this.deps.view.render({ styleId: this.style().id, stage: this.flow.stage, selected: this.flow.selected, entries: this.entries() });
  }

  private entries(): readonly TitleEntryModel[] {
    return [
      { id: "campaign", label: "Campaign", value: null },
      { id: "skirmish", label: "Skirmish", value: null },
      { id: "style", label: "Title screen", value: this.style().name },
    ];
  }

  private style(): TitleStyleChoice {
    return this.deps.styles[this.styleIndex] as TitleStyleChoice;
  }

  private indexOf(id: string | null): number | null {
    const index = this.deps.styles.findIndex((style) => style.id === id);
    return index >= 0 ? index : null;
  }
}
