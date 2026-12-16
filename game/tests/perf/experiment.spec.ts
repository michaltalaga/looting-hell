// EXPERIMENT: what makes the 100-fighter battle slower in CI. Not for main.
import { test } from "../e2e/fixtures.ts";
import { measure } from "./measure.ts";

const VARIANTS = ["", "&nofalls", "&flat", "&nofalls&flat", "", "&nofalls"];
for (const [index, variant] of VARIANTS.entries()) {
  test(`variant ${index} ${variant || "as is"}`, async ({ page }) => {
    const measured = await measure(page, {
      name: `x${index}`,
      open: async (opened) => {
        await opened.goto(`/battle.html?seed=1&terrain=street&south=landsknechts&north=mad-megs-mob&fighters=100${variant}`);
        await opened.locator('.skirmish[data-state="ready"]').waitFor({ timeout: 120_000 });
        await opened.getByRole("button", { name: "Fight" }).click();
      },
    });
    console.log(`EXPERIMENT ${variant || "as is"}: frameCpuMs ${measured.frameCpuMs.toFixed(2)} speed ${measured.speedTestMs.toFixed(1)} ratio ${(measured.frameCpuMs / measured.speedTestMs).toFixed(3)} draws ${measured.drawCalls} shaders ${measured.shaderPrograms}`);
  });
}
