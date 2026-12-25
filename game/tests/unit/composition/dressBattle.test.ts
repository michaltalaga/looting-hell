// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { dressBattle } from "../../../src/composition/dressBattle";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

/** What a battle's boxes and buttons are made of. */
const PIECES = ["card", "note", "button", "main-button", "token"].map((piece) => `kit-${piece}`);

describe("a battle's screen", () => {
  it.each([...LOOTING_HELL.warbandTypes.map(({ id }) => id), undefined])("wears every piece it needs, whoever fights: %s", async (warband) => {
    const screen = document.createElement("div");
    dressBattle(screen, warband);
    await expect.poll(() => [...screen.classList]).toEqual(expect.arrayContaining(PIECES));
  });
});
