/** How long a canvas waits for its fonts, in ms, before it is written on in others. */
const FONT_PATIENCE_MS = 1500;

/** The font that the page's style sheet has under this name, such as `--print`, for words drawn on a canvas, which knows no variables. */
export function pageFont(name: `--${string}`): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "serif";
}

/** Has the font loaded, in this weight, but waits for it only so long: words can be read in any. */
export async function fontReady(font: string, weight = 400): Promise<void> {
  const loaded = Promise.resolve(document.fonts?.load(`${weight} 20px ${font}`)).catch(() => undefined);
  await Promise.race([loaded, new Promise((resolve) => setTimeout(resolve, FONT_PATIENCE_MS))]);
}
