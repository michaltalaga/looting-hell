/** How a camera is asked to move by the keys held: to the right and forward, turned to the left, and nearer; each 1, or -1 the other way, or 0. */
export interface CameraMove {
  readonly right: number;
  readonly forward: number;
  readonly turn: number;
  readonly zoom: number;
}

const STAYS: CameraMove = { right: 0, forward: 0, turn: 0, zoom: 0 };
const CAMERA_KEYS: Readonly<Record<string, Partial<CameraMove>>> = {
  KeyW: { forward: 1 },
  ArrowUp: { forward: 1 },
  KeyS: { forward: -1 },
  ArrowDown: { forward: -1 },
  KeyA: { right: -1 },
  ArrowLeft: { right: -1 },
  KeyD: { right: 1 },
  ArrowRight: { right: 1 },
  KeyQ: { turn: 1 },
  KeyE: { turn: -1 },
  Equal: { zoom: 1 },
  NumpadAdd: { zoom: 1 },
  Minus: { zoom: -1 },
  NumpadSubtract: { zoom: -1 },
};
const AXES = ["right", "forward", "turn", "zoom"] as const;

/** Whether a key moves the camera, the same ones in every 3D view of the game. */
export function movesCamera(code: string): boolean {
  return code in CAMERA_KEYS;
}

/** The keys that are down, and how those of the camera move it. */
export class HeldKeys {
  private readonly held = new Set<string>();
  /** Keys pressed since the camera last moved: one let go before a slow frame comes still moves it for that frame. */
  private readonly pressed = new Set<string>();

  press(code: string): void {
    this.held.add(code);
    this.pressed.add(code);
  }

  /** Says whether the key was down. */
  letGo(code: string): boolean {
    return this.held.delete(code);
  }

  /** Lets go of every key, or of those of a kind, as if none had been pressed: the page doesn't always hear that one was let go. */
  letGoOfAll(isOfKind: (code: string) => boolean = () => true): void {
    for (const keys of [this.held, this.pressed]) for (const code of [...keys].filter(isOfKind)) keys.delete(code);
  }

  isHeld(code: string): boolean {
    return this.held.has(code);
  }

  /** How the camera moves in this frame; null when it stays where it is. */
  takeMove(): CameraMove | null {
    const moves = [...new Set([...this.held, ...this.pressed])].flatMap((code) => CAMERA_KEYS[code] ?? []);
    this.pressed.clear();
    if (moves.length === 0) return null;
    const move = { ...STAYS };
    for (const axis of AXES) move[axis] = Math.sign(moves.reduce((sum, each) => sum + (each[axis] ?? 0), 0));
    return move;
  }
}

/** Where keys are typed or pick something, so they aren't the camera's. */
const TAKES_KEYS = "input, textarea, select, [contenteditable], [role=slider], [role=dialog]";

/** Has the camera's keys heard wherever on the page they are pressed, but not where they do something else, nor together with others, as those are the browser's. Returns what stops it. */
export function hearCameraKeys(view: Window, keys: HeldKeys): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  view.addEventListener("keydown", ({ code, target, altKey, ctrlKey, metaKey, defaultPrevented }) => {
    const isTaken = defaultPrevented || altKey || ctrlKey || metaKey || (target instanceof Element && target.closest(TAKES_KEYS));
    if (movesCamera(code) && !isTaken) keys.press(code);
  }, { signal });
  view.addEventListener("keyup", ({ code }) => keys.letGo(code), { signal });
  view.addEventListener("blur", () => keys.letGoOfAll(), { signal });
  return () => listening.abort();
}
