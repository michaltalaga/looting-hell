/** Where the title screen is: playing its opening, or showing its menu, which the opening leads to by itself. */
export type TitleStage = "intro" | "menu";

export interface TitleFlowState {
  readonly stage: TitleStage;
  /** The menu entry the player is on. */
  readonly selected: number;
}

/** What the player (or the opening's end) did, as the view reports it. */
export type TitleInput =
  | { readonly type: "introDone" }
  | { readonly type: "press" }
  | { readonly type: "move"; readonly by: number }
  | { readonly type: "point"; readonly index: number }
  | { readonly type: "turn"; readonly by: number }
  | { readonly type: "choose"; readonly index?: number };

/** What just happened, for the view to animate and the controller to act on. */
export type TitleCue =
  | { readonly type: "skipped" }
  | { readonly type: "opened"; readonly index: number }
  | { readonly type: "moved"; readonly index: number }
  | { readonly type: "turned"; readonly index: number; readonly by: number }
  | { readonly type: "chosen"; readonly index: number };

export interface TitleStep {
  readonly state: TitleFlowState;
  readonly cues: readonly TitleCue[];
}

export const ARRIVAL: TitleFlowState = { stage: "intro", selected: 0 };

const unchanged = (state: TitleFlowState): TitleStep => ({ state, cues: [] });
const wrap = (index: number, count: number) => ((index % count) + count) % count;

/** The title screen's rules: a pure step from one state and input to the next state and its cues. */
export function stepTitle(state: TitleFlowState, input: TitleInput, entryCount: number): TitleStep {
  switch (state.stage) {
    case "intro":
      return fromIntro(state, input);
    case "menu":
      return fromMenu(state, input, entryCount);
  }
}

function fromIntro(state: TitleFlowState, input: TitleInput): TitleStep {
  if (input.type !== "introDone" && input.type !== "press") return unchanged(state);
  const skipped: TitleCue[] = input.type === "press" ? [{ type: "skipped" }] : [];
  return { state: { ...state, stage: "menu" }, cues: [...skipped, { type: "opened", index: state.selected }] };
}

function fromMenu(state: TitleFlowState, input: TitleInput, entryCount: number): TitleStep {
  switch (input.type) {
    case "move": {
      const selected = wrap(state.selected + input.by, entryCount);
      return { state: { ...state, selected }, cues: [{ type: "moved", index: selected }] };
    }
    case "point":
      if (input.index === state.selected || input.index < 0 || input.index >= entryCount) return unchanged(state);
      return { state: { ...state, selected: input.index }, cues: [{ type: "moved", index: input.index }] };
    case "turn":
      return { state, cues: [{ type: "turned", index: state.selected, by: input.by }] };
    case "choose": {
      const selected = input.index ?? state.selected;
      return { state: { ...state, selected }, cues: [{ type: "chosen", index: selected }] };
    }
    default:
      return unchanged(state);
  }
}
