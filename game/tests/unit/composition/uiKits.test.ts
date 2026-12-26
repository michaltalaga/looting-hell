// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { CAMPAIGN_KITS, dressBattle, dressButtons } from "../../../src/composition/uiKits";
import type { ButtonMeaning } from "../../../src/presentation/dom/button";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

const MEANINGS: Readonly<Record<ButtonMeaning, true>> = { onward: true, make: true, destroy: true, other: true };
const BUTTONS = Object.keys(MEANINGS).map((meaning) => `button-${meaning}`);
const worn = (pieces: readonly string[]) => pieces.map((piece) => `kit-${piece}`);
const WARBANDS = LOOTING_HELL.warbandTypes.map(({ id }) => id);

describe("a battle's screen", () => {
  it.each([...WARBANDS, undefined])("wears every piece it needs, whoever fights: %s", async (warband) => {
    const screen = document.createElement("div");
    dressBattle(screen, warband);
    await expect.poll(() => [...screen.classList]).toEqual(expect.arrayContaining(worn(["card", "note", "token", ...BUTTONS])));
  });
});

describe("buttons", () => {
  it.each(WARBANDS)("have a strip for everything one may do, in the campaign of %s", async (warband) => {
    expect([...(await CAMPAIGN_KITS.kitFor(warband)).keys()]).toEqual(expect.arrayContaining(BUTTONS));
  });

  it("are all that is dressed on a page that is no warband's", async () => {
    const page = document.createElement("div");
    dressButtons(page);
    await expect.poll(() => [...page.classList].sort()).toEqual(worn(BUTTONS).sort());
  });
});
