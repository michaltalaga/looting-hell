import type { Locator } from "@playwright/test";
import { expect } from "./fixtures.ts";

/** The file a CSS picture value names, without its folder; null for none. */
const fileOf = (value: string) => /url\("?([^")]+)"?\)/.exec(value)?.[1]?.split("/").pop() ?? null;

/** Checks that this wears a look of a piece of the UI kit its screen is dressed in, such as `button-hover`. */
export async function expectToWear(worn: Locator, look: string): Promise<void> {
  const kitPicture = () => worn.evaluate((element, variable) => getComputedStyle(element).getPropertyValue(variable), `--kit-${look}`).then(fileOf);
  await expect.poll(kitPicture, { message: `the kit has ${look}` }).not.toBeNull();
  const picture = await kitPicture();
  await expect.poll(() => worn.evaluate((element) => getComputedStyle(element).borderImageSource).then(fileOf), { message: look }).toBe(picture);
}
