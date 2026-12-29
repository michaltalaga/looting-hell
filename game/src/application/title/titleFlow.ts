import type { TitleCue, TitleInput, TitleStage } from "../view/titleView";

export interface TitleFlowState {
  readonly stage: TitleStage;
  /** The menu entry the player is on. */
  readonly selected: number;
}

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
