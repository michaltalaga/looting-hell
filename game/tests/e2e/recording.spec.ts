import type { Page } from "@playwright/test";
import { building } from "./campPage.ts";
import { fakePostHog } from "./fakePostHog.ts";
import type { FakePostHog } from "./fakePostHog.ts";
import { expectToFit } from "./fit.ts";
import { expect, test } from "./fixtures.ts";
import { startGame } from "./newGame.ts";
import { openOptions } from "./optionsTray.ts";
import { passForPerson, PERSONS_BROWSER } from "./personsBrowser.ts";
import { layoutOnly } from "./screenshots.ts";

// How a player who agrees to it is recorded. PostHog's servers are stood in for, and a browser driven by a program is never asked, so these pass for a person's.
test.use({ ...PERSONS_BROWSER, draws3d: false });

const question = (page: Page) => page.getByTestId("recording-question");
/** The option that says whether the player is recorded, wherever the options are open. */
const recordMe = (page: Page, said: "On" | "Off") => page.getByRole("group", { name: "Record my play" }).getByRole("button", { name: said, exact: true });
const namesOf = (postHog: FakePostHog) => postHog.events().map(({ event }) => event);

test("a player is asked once whether they may be recorded, and without a yes nothing is sent, nor any code of PostHog's fetched", async ({ page }) => {
  const postHog = await fakePostHog(page);
  const fetched: string[] = [];
  page.on("request", (request) => fetched.push(request.url()));
  await passForPerson(page, null);
  await page.goto("/games");
  await expect(question(page)).toBeVisible();
  await expectToFit(page, "the question whether the player may be recorded");
  await expect(page).toHaveScreenshot("recording-question.png", layoutOnly("textHidden.css"));

  // Closed without an answer it is asked again.
  await page.keyboard.press("Escape");
  await expect(question(page)).toHaveCount(0);
  await page.reload();
  await question(page).getByRole("button", { name: "No, thanks" }).click();
  await expect(question(page)).toHaveCount(0);

  await startGame(page);
  await expect(question(page)).toHaveCount(0);
  await openOptions(page);
  await expect(recordMe(page, "Off")).toHaveAttribute("aria-pressed", "true");
  await expectToFit(page, "the options with that of being recorded");
  expect(postHog.asked).toEqual([]);
  expect(fetched.filter((url) => /recordedByPostHog/.test(url))).toEqual([]);
});

test("what a player who agrees does is sent with their screen, under the game's number and no name, until they have had enough", async ({ page }) => {
  const postHog = await fakePostHog(page);
  await passForPerson(page, null);
  await page.goto("/games");
  await question(page).getByRole("button", { name: "Yes, record me" }).click();
  const gameId = await startGame(page);

  await building(page, "bell-of-alarms");
  await page.getByRole("button", { name: /^Build/ }).click();
  await expect.poll(() => namesOf(postHog)).toEqual(expect.arrayContaining(["$pageview", "$autocapture", "building raised"]));
  await expect.poll(() => postHog.pieces().length).toBeGreaterThan(0);
  const raised = postHog.events().find(({ event }) => event === "building raised")!;
  expect(raised.properties).toMatchObject({ gameId, warband: "mad-megs-mob", building: "bell-of-alarms", $geoip_disable: true });
  expect(raised.properties["cost"]).toBeGreaterThan(0);
  expect(await page.context().cookies(), "the only cookie is the one of games without an account").toHaveLength(1);

  await openOptions(page);
  await recordMe(page, "Off").click();
  await expect(recordMe(page, "Off")).toHaveAttribute("aria-pressed", "true");
  await page.goto("/games");
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
  const until = postHog.asked.length;
  await page.getByRole("button", { name: "New game" }).click();
  await page.goto(`/camp?game=${gameId}`);
  await openOptions(page);
  await expect(recordMe(page, "Off")).toHaveAttribute("aria-pressed", "true");
  expect(postHog.asked.slice(until)).toEqual([]);
});

test.describe("where the browser draws 3D", () => {
  test.use({ draws3d: true });

  test("the picture that the graphics card draws is recorded too, as it is seen", async ({ page }) => {
    const postHog = await fakePostHog(page);
    await passForPerson(page, "on");
    await page.goto("/games");
    await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
    await page.evaluate(() => {
      const canvas = document.body.appendChild(Object.assign(document.createElement("canvas"), { width: 64, height: 64 }));
      const gl = canvas.getContext("webgl2")!;
      const draw = () => {
        gl.clearColor(1, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        requestAnimationFrame(draw);
      };
      draw();
    });
    // Nothing of the screen is sent until the player does something.
    const lastPicture = () => JSON.stringify(postHog.pieces()).match(/"base64":"([^"]+)"/)?.[1] ?? null;
    // A slow machine may take the first click before the recording is ready for it, so the player goes on acting until a picture has come.
    await expect.poll(async () => {
      await page.mouse.click(5, 300);
      return lastPicture();
    }).not.toBeNull();
    const colour = await page.evaluate(async (base64) => {
      const picture = await createImageBitmap(await (await fetch(`data:image/webp;base64,${base64}`)).blob());
      const context = new OffscreenCanvas(1, 1).getContext("2d")!;
      context.drawImage(picture, 0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data];
    }, lastPicture()!);
    expect(colour[0]).toBeGreaterThan(200);
    expect(colour[1]).toBeLessThan(60);
  });
});
