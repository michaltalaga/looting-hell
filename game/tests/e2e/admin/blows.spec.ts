import { expect, test } from "../fixtures.ts";
import { LOOSE_EDGES } from "../screenshots.ts";
import { ADMIN_URL } from "./adminContent.ts";

// What is shown beside whoever a blow is struck at, on a page of the editor's server, which hands out the game's code as it is: in a battle it is there for two seconds, and no two machines see the same ones.

test.use({ baseURL: ADMIN_URL, draws3d: false });

/** The script that lays them out, run in the page. */
const BENCH = `/@fs${new URL("./blowBench.ts", import.meta.url).pathname}`;
/** Where a letter's edge falls just between two colours, a square of pixel art, four pixels of the page, may come out in the other. */
const EDGES = { ...LOOSE_EDGES, maxDiffPixels: 400 };

test("a blow's wounds are written in a splash of blood, or of bone, larger for a critical and a deadly one, and a miss is a word, in 3D and in pixel art", async ({ page }) => {
  // The page with the least on it.
  await page.goto("/gallery.html");
  await page.evaluate(async (bench) => {
    const { layOutBlows } = (await import(bench)) as typeof import("./blowBench.ts");
    await layOutBlows();
  }, BENCH);
  await expect(page.getByRole("img", { name: "9 wounds" })).toHaveCount(2);
  await expect(page.getByRole("img", { name: "Miss" })).toHaveCount(2);
  await expect(page.getByTestId("blow-bench")).toHaveScreenshot("blows.png", EDGES);
});
