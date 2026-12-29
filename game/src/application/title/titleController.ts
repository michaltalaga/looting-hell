import type { AccountStatus } from "../../domain/ports/accountStatus";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { GamePage, PageNavigator } from "../../domain/ports/pageNavigator";
import type { SettingStore } from "../../domain/ports/settingStore";
import type { OptionsView, TitleCue, TitleEntryId, TitleEntryModel, TitleInput, TitleView } from "../view/titleView";
import type { GameRelease } from "./gameRelease";
import { releaseLabel } from "./gameRelease";
import type { TitleFlowState } from "./titleFlow";
import { ARRIVAL, stepTitle } from "./titleFlow";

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
  readonly account: AccountStatus;
  readonly options: OptionsView;
  /** The release of the game that is shown. */
  readonly release: GameRelease;
  /** A title screen asked for by name, such as from the page's address; otherwise the one last picked. */
  readonly requestedStyle?: string | null;
}

/** Where the picked title screen is kept. */
export const TITLE_STYLE_SETTING = "titleStyle";

/** The page each menu entry opens; the options and the title screen entry open none. */
const PAGE_OF: Readonly<Partial<Record<TitleEntryId, GamePage>>> = { campaign: "games", account: "account" };

/** Connects the title screen's view to its rules: inputs become steps, and its menu opens pages or changes the screen. */
export class TitleController {
  private readonly deps: TitleDependencies;
  private flow: TitleFlowState = ARRIVAL;
  private styleIndex: number;
  private signedIn = false;

  constructor(deps: TitleDependencies) {
    if (deps.styles.length === 0) throw new Error("A title screen needs at least one style");
    this.deps = deps;
    this.styleIndex = this.indexOf(deps.requestedStyle ?? null) ?? this.indexOf(deps.settings.read(TITLE_STYLE_SETTING)) ?? 0;
  }

  start(): Unsubscribe {
    const stop = this.deps.view.onInput((input) => this.handle(input));
    this.render();
    void this.deps.account.signedIn().then((signedIn) => {
      this.signedIn = signedIn;
      this.render();
    });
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
    if (entry?.id === "options" && cue.type === "chosen") this.deps.options.open();
    const page = entry && cue.type === "chosen" ? PAGE_OF[entry.id] : undefined;
    if (page) this.deps.navigator.open(page);
  }

  /** Shows the next (or previous) title screen from its opening, and keeps the choice. */
  private restyle(by: number): void {
    const count = this.deps.styles.length;
    this.styleIndex = (((this.styleIndex + by) % count) + count) % count;
    this.deps.settings.write(TITLE_STYLE_SETTING, this.style().id);
    this.flow = { stage: "intro", selected: this.flow.selected };
    this.render();
  }

  private render(): void {
    this.deps.view.render({ styleId: this.style().id, stage: this.flow.stage, selected: this.flow.selected, entries: this.entries(), release: releaseLabel(this.deps.release) });
  }

  private entries(): readonly TitleEntryModel[] {
    return [
      { id: "campaign", label: "Campaign", value: null },
      { id: "options", label: "Options", value: null },
      { id: "account", label: this.signedIn ? "Account" : "Sign in", value: null },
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
