/** What the content editor, open in a frame over the game, tells the game: that the player is done with it, and whether they saved anything. */
export interface EditorNews {
  readonly closedEditor: { readonly saved: boolean };
}

export function tellGame(frame: Window, news: EditorNews): void {
  frame.parent.postMessage(news, frame.location.origin);
}

/** The news in a message, or null for a message of anything else. */
export function newsIn(message: unknown): EditorNews | null {
  const closed = isObject(message) ? message["closedEditor"] : undefined;
  return isObject(closed) && typeof closed["saved"] === "boolean" ? { closedEditor: { saved: closed["saved"] } } : null;
}

const isObject = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === "object" && value !== null;
