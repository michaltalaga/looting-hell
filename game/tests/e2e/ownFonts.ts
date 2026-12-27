import type { CDPSession, Page } from "@playwright/test";
import { expect } from "./fixtures.ts";

// All that a screen says is in the game's own fonts (src/presentation/dom/fonts/fonts.css). What a style names proves little:
// a letter that font lacks, or a control that keeps the browser's own, is drawn in another. So the browser is asked what it
// really drew with.

/** The fonts as they call themselves; a weight of one adds its name after it, such as "Grenze SemiBold". */
const OWN = ["Grenze", "Jim Nightshade", "Quill in pixels"];
const isOwn = (family: string) => OWN.some((own) => family === own || family.startsWith(`${own} `));

type PageNode = Awaited<ReturnType<typeof tree>>;

const tree = async (browser: CDPSession) => (await browser.send("DOM.getDocument", { depth: -1 })).root;

/** Every element with words straight in it, or made for it by a style. */
function written(node: PageNode): readonly { readonly nodeId: number; readonly words: string }[] {
  const inside = (node.children ?? []).flatMap(written);
  const words = (node.children ?? []).filter(({ nodeType }) => nodeType === 3).map(({ nodeValue }) => nodeValue.trim()).join(" ").trim();
  return words || node.pseudoElements ? [{ nodeId: node.nodeId, words }, ...inside] : inside;
}

/** What is drawn in a font that isn't the game's: which font, and the words, or what stands beside them by a style. */
async function strangers(browser: CDPSession): Promise<readonly string[]> {
  const root = await tree(browser);
  const used = await Promise.all(
    written(root).map(async ({ nodeId, words }) => {
      // Whatever was taken off the page meanwhile isn't there to be read.
      const { fonts } = await browser.send("CSS.getPlatformFontsForNode", { nodeId }).catch(() => ({ fonts: [] }));
      return fonts.filter(({ familyName, isCustomFont }) => !isCustomFont || !isOwn(familyName)).map(({ familyName }) => `${familyName}: ${words}`);
    }),
  );
  return [...new Set(used.flat())];
}

/** Checks that every word on the page is drawn in one of the game's own fonts, once they have come. */
export async function expectOwnFonts(page: Page, screen: string): Promise<void> {
  const browser = await page.context().newCDPSession(page);
  await browser.send("DOM.enable");
  await browser.send("CSS.enable");
  await expect.poll(() => strangers(browser), `${screen}: in another font`).toEqual([]);
  await browser.detach();
}
