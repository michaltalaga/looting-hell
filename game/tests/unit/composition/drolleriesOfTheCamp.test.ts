import { expect, it } from "vitest";
import { DROLLERIES } from "../../../src/presentation/camp/onFoot/home/whatGoesWrong";
import { SAME_EULOGY } from "../../../src/presentation/camp/stage/sameEulogy";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";

it("every drollery that the camp shows is one of the content, so that chance and an admin know of it", () => {
  const known = (LOOTING_HELL.drolleries ?? []).map(({ id }) => id);
  expect([...Object.values(DROLLERIES), SAME_EULOGY].filter((id) => !known.includes(id))).toEqual([]);
});
