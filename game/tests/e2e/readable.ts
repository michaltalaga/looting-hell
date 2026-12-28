import { expect, type Locator } from "@playwright/test";

/** How much words have to differ from their ground: what the web's accessibility rules (WCAG) ask of ordinary text. */
const READABLE = 4.5;

/** Checks that these words can be told from the plain colour they stand on, such as names on a card. Layout screenshots leave words out, so they never show it. */
export async function expectReadable(words: Locator): Promise<void> {
  await expect(words.first()).toBeVisible();
  for (const each of await words.all()) expect(await each.evaluate(contrastWithItsGround), await each.innerText()).toBeGreaterThanOrEqual(READABLE);
}

/** Runs in the page. The ground is the nearest thing round the words that has a colour of its own. */
function contrastWithItsGround(words: Element): number {
  const channels = (colour: string): number[] => (colour.match(/[\d.]+/g) ?? []).map(Number);
  const lightness = (colour: string): number => {
    const [red = 0, green = 0, blue = 0] = channels(colour).map((channel) => (channel / 255 <= 0.04045 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const isPlain = (colour: string): boolean => (channels(colour)[3] ?? 1) === 1;
  let ground: Element | null = words;
  while (ground !== null && !isPlain(getComputedStyle(ground).backgroundColor)) ground = ground.parentElement;
  if (ground === null) return 0;
  const [dark = 0, light = 0] = [lightness(getComputedStyle(words).color), lightness(getComputedStyle(ground).backgroundColor)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}
