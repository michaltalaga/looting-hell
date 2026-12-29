import type { Locator, Page } from "@playwright/test";
import { atRest } from "./atRest.ts";
import { FOR_A_RELIC, KIT_LAYOUT, chooseMission, chooseRaid, funds, hellMap, learnAll, mapInFront, setOut } from "./campPage.ts";
import { expect, test } from "./fixtures.ts";
import { WHOLE } from "./inSight.ts";
import { startGame } from "./newGame.ts";
import { chooseLook, everyLook } from "./optionsTray.ts";
import { hasRelics, hasReliquary } from "./savedGame.ts";

// Choosing where in hell to go looting, on the map behind the gate of Hell. The gate itself is clicked with the rest of the 3D camp (camp3d.spec.ts).
test.use({ draws3d: false });

/** A phone's window, less its browser's address bar. */
const PHONE = { width: 390, height: 700 };
/** The size of pixel art looked at: so many page pixels to an art pixel. */
const PIXEL = 2;
/** So many districts the first level of hell has, and the second. */
const [DISTRICTS, DISTRICTS_BELOW] = [5, 4];
/** Every relic that breaks a seal, from the first level down. */
const RELICS = ["toe-of-st-servatius", "arrow-of-st-sebastian", "bell-of-st-anthony", "candle-of-st-gudula", "tongs-of-st-dunstan", "arm-of-st-christopher", "feather-of-gabriel", "coals-of-st-lawrence"];
/** Where a district of the second level lies on the map's picture, and how wide that is, in its own points. */
const [WINDMILLS, MAP_WIDE] = [{ x: 1205, y: 830 }, 1536];
/** How many page pixels across a district's mark is at most, with the room round it that is clicked too. */
const LARGEST_MARK = 50;
const CLICKED_WITHIN = 15_000;
/** Dice by which the first quick battle of Mad Meg's mob is won, whichever mission it is. */
const FIRST_IS_WON = 7;

/** A seal breaks and the fold behind it comes down in about four seconds. */
const UNFOLDED_WITHIN = 30_000;
/** A level is sketched and painted in about fourteen seconds; a slow machine draws fewer of its frames. */
const DRAWN_WITHIN = 90_000;
/** Less than it takes to be drawn on any machine. */
const SOONER_THAN_DRAWN = 8_000;
/** Tests that go through all the levels, or wait for one to be drawn, take longer than an ordinary test's limit. */
const WHOLE_WALK_WITHIN = 300_000;

const map = (page: Page) => page.getByTestId("map-screen");
const district = (page: Page, name: string) => map(page).locator("[data-district]").filter({ hasText: name });
/** What a district is called and how dangerous it is, which shows over its mark. */
const tip = (page: Page, name: string) => district(page, name).getByRole("tooltip", { includeHidden: true });
const level = (page: Page, name: string) => map(page).locator("[data-level]").filter({ hasText: name });
/** The seal on what of the map is still folded up; the one before the player, as the next map lies ready under it for a while. */
const seal = (page: Page) => mapInFront(page).locator(".hell-map-below");
/** What that is stamped with is seen by nobody but the player: here it is what the page says of it. */
const saysOfSeal = (page: Page, words: RegExp) => expect(seal(page)).toHaveAttribute("aria-label", words);
/** The map as long as a level is being drawn on it. */
const beingDrawn = (page: Page) => map(page).locator(".hell-map-sheet.being-drawn");
/** The sheet beside the map, that tells of what is looked at. */
const told = (page: Page) => map(page).locator(".hell-map-told");
const goThere = (page: Page) => map(page).getByRole("button", { name: "Go there" });
/** Has the page itself note, picture by picture, how solid the map before the player is at its faintest: it once vanished and came back at a click, too briefly to be seen from here. */
const noteFaintestMap = (page: Page) =>
  map(page).evaluate((place) => {
    const solid = (picture: Element) => {
      if (!(picture as HTMLImageElement).complete || getComputedStyle(picture).visibility === "hidden") return 0;
      let opacity = 1;
      for (let part: Element | null = picture; part; part = part.parentElement) opacity *= Number(getComputedStyle(part).opacity);
      return opacity;
    };
    let faintest = 1;
    const look = () => {
      faintest = Math.min(faintest, Math.max(0, ...[...document.querySelectorAll(".hell-map-picture")].map(solid)));
      place.setAttribute("data-faintest", String(faintest));
      if (place.isConnected) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
/** Has the page note, as one map gives way to the next over it, how many pixels apart they show the same thing at the most: it was seen as a blink. */
const noteTwoMaps = (page: Page) =>
  map(page).evaluate((place) => {
    const parts = (of: Element) => [...of.querySelectorAll<HTMLElement>(".hell-map-picture, .hell-map-level, .hell-map-place-mark")].map((part) => ({ name: part.dataset["level"] ?? part.dataset["district"] ?? "map", at: part.getBoundingClientRect() }));
    let apart = 0;
    const look = () => {
      const before = place.querySelector(".hell-map.fading-off");
      const next = place.querySelector(".hell-map:not(.fading-off, .getting-ready)");
      if (before && next) {
        const now = new Map(parts(next).map(({ name, at }) => [name, at]));
        for (const { name, at } of parts(before)) {
          const then = now.get(name);
          if (then) apart = Math.max(apart, ...(["left", "top", "width", "height"] as const).map((side) => Math.abs(then[side] - at[side])));
        }
        place.dataset["apart"] = String(apart);
      }
      if (place.isConnected) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
/** The district that whoever points here would have named and lit up. */
const pointedAt = (page: Page, x: number, y: number) => page.evaluate(([left, top]) => document.elementFromPoint(left as number, top as number)?.closest<HTMLElement>("[data-covers], [data-district]")?.dataset["covers"] ?? null, [x, y]);
/** Fights at once with everybody, and comes home. */
const fightAndComeHome = async (page: Page, tells = "Victory") => {
  await page.getByRole("button", { name: "Quick battle" }).click();
  const afterBattle = await learnAll(page);
  await expect(afterBattle).toContainText("Victory");
  await expect(afterBattle).toContainText(tells);
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
};

test("a band picks a district of hell on the map, learns what goes on there and how dangerous it is, and goes", async ({ page }) => {
  await startGame(page);
  await hellMap(page);
  await expect(map(page).locator("[data-level]")).toHaveCount(1);
  await expect(map(page).locator("[data-district]")).toHaveCount(5);
  const picture = map(page).locator(".hell-map-spread img.hell-map-picture");
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  await expect(told(page)).toContainText("Right behind the gate");
  await expect(goThere(page)).toHaveCount(0);

  await district(page, "Indulgence Market").click();
  await expect(told(page)).toContainText("Indulgence Market");
  await district(page, "Ferry Landing").click();
  await expect(told(page)).not.toContainText("Indulgence Market");
  await expect(told(page)).toContainText("Rob the toll-gate");
  await expect(told(page)).toContainText("Toll-imps, a handful");
  await expect(told(page).getByRole("img", { name: "Danger 1 of 5" })).toBeVisible();
  await expect(told(page).locator(".gold-icon")).toBeVisible();
  // Nobody sends them there, so nobody is named.
  await expect(told(page).locator(".quest-client")).toHaveCount(0);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("map.png", KIT_LAYOUT);

  await goThere(page).click();
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await expect(setOut(page)).toBeDisabled();
  // The way there isn't forgotten when the page is loaded anew.
  await page.reload();
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
  await page.getByRole("button", { name: "Back to camp" }).click();
  await expect(page.getByTestId("camp-screen")).toBeVisible();
  await expect(map(page)).toHaveCount(0);
});

test("a district is a mark on the map, named to whoever points at it or at the thing itself, and either is clicked", async ({ page }) => {
  await startGame(page);
  await hellMap(page);
  const kitchens = map(page).locator('[data-covers="district kitchens"]');
  await page.mouse.move(0, 0);
  // It rises as the map is taken out.
  const { x, y, width, height } = await atRest(kitchens);
  await expect(tip(page, "Kitchens")).toBeHidden();
  // Its middle, clear of the mark at its foot.
  await page.mouse.move(x + width / 2, y + height * 0.4);
  await expect(kitchens).toHaveClass(/pointed/);
  await expect(tip(page, "Kitchens")).toBeVisible();
  await expect(tip(page, "Kitchens")).toContainText("The Kitchens");
  await expect(tip(page, "Kitchens").locator(".danger-marks svg").first()).toBeVisible();
  await page.mouse.click(x + width / 2, y + height * 0.4);
  await expect(district(page, "Kitchens")).toHaveAttribute("aria-pressed", "true");
  await expect(goThere(page)).toBeVisible();

  await district(page, "Ferry Landing").hover();
  await expect(tip(page, "Ferry Landing")).toBeVisible();
  await expect(tip(page, "Kitchens")).toBeHidden();
  await expect(told(page), "only a click tells more").toContainText("The Kitchens");
  await district(page, "Ferry Landing").click();
  await expect(told(page)).toContainText("Rob the toll-gate");
  await page.mouse.move(0, 0);
  await expect(tip(page, "Ferry Landing")).toBeHidden();
});

test("the map is left for the camp by its button, by Escape and by a click beside it", async ({ page }) => {
  await startGame(page);
  const ways = [
    () => map(page).getByRole("button", { name: "Back to camp" }).click(),
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(4, 400),
  ];
  for (const leave of ways) {
    await hellMap(page);
    await leave();
    await expect(map(page)).toHaveCount(0);
    await expect(page.getByTestId("camp-screen")).toBeVisible();
  }
});

test("a raid pays what is carried out of it, and something else goes on in its district after", async ({ page }) => {
  await startGame(page, undefined, FIRST_IS_WON);
  await chooseRaid(page, "Ferry Landing");
  await fightAndComeHome(page);
  await hellMap(page);
  await district(page, "Ferry Landing").click();
  await expect(told(page).locator(".hell-map-raid")).not.toHaveText("Rob the toll-gate");
});

test("what lies deeper is told by nothing until a raid finds the way, its relic is won and pressed to the seal, which unfolds the map", async ({ page }) => {
  test.setTimeout(WHOLE_WALK_WITHIN);
  await startGame(page, undefined, FIRST_IS_WON);
  await hasReliquary(page);
  await hellMap(page);
  await seal(page).click();
  await expect(told(page)).toContainText("The map goes on, but it is folded up");
  await expect(map(page)).not.toContainText("The Storm");
  await page.keyboard.press("Escape");

  // Whoever wins the relic finds where it fits, however little they have raided.
  await chooseMission(page, FOR_A_RELIC);
  await expect(page.getByTestId("muster-mission")).not.toContainText("Opens the way");
  await fightAndComeHome(page, "They found a way further down");
  await hellMap(page);
  await saysOfSeal(page, /Toe of St\. Servatius/);
  await expect(told(page)).toContainText("You have the");
  await expect(told(page).locator(".hell-map-relic img")).toBeVisible();
  await expect(map(page).getByRole("button", { name: "Press the relic to it" })).toBeVisible();
  await expect(map(page).locator("[data-district]")).toHaveCount(DISTRICTS);
  await page.mouse.move(0, 0);
  await atRest(seal(page));
  await expect(page).toHaveScreenshot("map-way-found.png", KIT_LAYOUT);

  const high = async (sheet: Locator) => (await sheet.locator(".hell-map-open").boundingBox())!.height;
  const before = await high(mapInFront(page));
  await noteFaintestMap(page);
  await seal(page).click();
  // The relic is pressed to the seal, which breaks; only then does the fold come down, and the sheet is longer by it.
  await expect(map(page).locator(".seal-breaking .hell-map-pressed img")).toBeVisible();
  await expect.poll(() => high(mapInFront(page)), { timeout: UNFOLDED_WITHIN }).toBeGreaterThan(before * 1.3);
  // A quill sketches the level and writes its name, and nothing gives it away before; then a brush paints it, and its places are marked.
  await expect(map(page).locator(".hell-map-quill")).toBeVisible({ timeout: UNFOLDED_WITHIN });
  const { x, y, width } = (await beingDrawn(page).boundingBox())!;
  expect(await pointedAt(page, x + (WINDMILLS.x / MAP_WIDE) * width, y + (WINDMILLS.y / MAP_WIDE) * width), "a place that isn't drawn yet").toBeNull();
  await expect(map(page).locator(".hell-map-brush")).toBeVisible({ timeout: DRAWN_WITHIN });
  await expect(level(page, "The Storm")).toBeVisible();
  await expect(district(page, "Windmills")).toBeHidden();
  await expect(district(page, "Windmills")).toBeVisible({ timeout: DRAWN_WITHIN });
  await expect(beingDrawn(page)).toHaveCount(0, { timeout: DRAWN_WITHIN });
  await expect(map(page).locator(".hell-map-tool, .hell-map-film, .seal-breaking")).toHaveCount(0);
  expect(Number(await map(page).getAttribute("data-faintest")), "never gone for a moment").toBe(1);
  await expect(level(page, "The Storm")).toHaveAttribute("aria-pressed", "true");
  await expect(map(page).locator("[data-district]:visible")).toHaveCount(DISTRICTS + DISTRICTS_BELOW);
  // The next seal is black with soot.
  await saysOfSeal(page, /^(?!.*St\.)/);
  await page.mouse.move(0, 0);
  await expect(page).toHaveScreenshot("map-second-level.png", KIT_LAYOUT);
  // The keyboard is still at the map, though the button that had it is gone.
  await page.keyboard.press("Escape");
  await expect(map(page)).toHaveCount(0);
  // It is open for good.
  await page.reload();
  await hellMap(page);
  await expect(map(page).locator("[data-level]")).toHaveCount(2);
  await district(page, "Windmills").click();
  await expect(goThere(page)).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.getByTestId("camp-screen").getByRole("button", { name: "Missions", exact: true }).click();
  await expect(page.locator('[data-mission="relic-procession"]')).toHaveCount(0);
});

for (const { look, within } of [{ look: "3d", within: 1 }, { look: `pixel-${PIXEL}`, within: 1.5 * PIXEL }]) {
  test(`all of hell is unfolded, seal by seal, and each time the next map lies just as the one before it did (${look})`, async ({ page }) => {
    test.setTimeout(WHOLE_WALK_WITHIN);
    // So low that the map is longer than the window from the second level on.
    await page.setViewportSize({ width: 1366, height: 633 });
    await startGame(page);
    await hasRelics(page, RELICS);
    await chooseLook(page, look);
    await hellMap(page);
    // It arrives as it is taken out, and a way opened before the end of that has no map to compare with.
    await atRest(seal(page));
    await noteTwoMaps(page);
    for (const opened of RELICS.map((_, index) => index + 2)) {
      await seal(page).click();
      await expect(map(page).locator(".seal-breaking canvas")).toBeVisible();
      await expect(map(page).locator("[data-level]"), "once the seal is gone").toHaveCount(opened, { timeout: UNFOLDED_WITHIN });
      await expect(beingDrawn(page)).toBeVisible();
      expect(Number((await map(page).getAttribute("data-apart")) ?? 0)).toBeLessThanOrEqual(within);
      // A key has the level there at once, and does nothing besides.
      await page.keyboard.press("Escape");
      await expect(beingDrawn(page)).toHaveCount(0, { timeout: SOONER_THAN_DRAWN });
    }
    await expect.poll(async () => Number((await map(page).getAttribute("data-apart")) ?? Infinity), "one map did fade into the next").toBeLessThanOrEqual(within);
    await expect(seal(page)).toHaveCount(0);

    // All of it is far longer than the window: what is out of sight is brought there by the wheel.
    const [first, last] = [level(page, "The Outskirts"), level(page, "The Ice")];
    await expect(last).toBeInViewport(WHOLE);
    await expect(first).not.toBeInViewport();
    const { x, y } = (await mapInFront(page).locator(".hell-map-table").boundingBox())!;
    await page.mouse.move(x + 200, y + 200);
    await page.mouse.wheel(0, -9000);
    await expect(first).toBeInViewport(WHOLE);
    await expect(last).not.toBeInViewport();
    await page.mouse.move(0, 0);
    await atRest(first);
    await expect(page).toHaveScreenshot(`map-moved-up-${look}.png`, KIT_LAYOUT);
  });
}

test("in pixel art the map is pixel art too, in the same pixels", async ({ page }) => {
  await startGame(page);
  await chooseLook(page, `pixel-${PIXEL}`);
  await hellMap(page);
  const size = () => map(page).locator(".hell-map-spread canvas.hell-map-picture").evaluate((canvas: HTMLCanvasElement) => canvas.clientWidth / canvas.width);
  await expect.poll(size).toBeCloseTo(PIXEL, 1);
  await district(page, "Kitchens").click();
  await expect(page).toHaveScreenshot("map-in-pixels.png", KIT_LAYOUT);
});

test("in every look each district has a mark of its own, clear of the others", async ({ page }) => {
  await startGame(page);
  for (const look of await everyLook(page)) {
    await chooseLook(page, look);
    await hellMap(page);
    const marks = map(page).locator("[data-district]");
    await expect(marks).toHaveCount(DISTRICTS);
    for (const mark of await marks.all()) {
      // The very middle of each is its own to click.
      await mark.click({ trial: true, timeout: CLICKED_WITHIN });
      expect((await mark.boundingBox())?.width, look).toBeLessThan(LARGEST_MARK);
    }
    await page.keyboard.press("Escape");
    await expect(map(page)).toHaveCount(0);
  }
});

test("on a phone the map, what is told of a district and the way there are all to be had", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await startGame(page);
  await hellMap(page);
  await expect(map(page).locator(".hell-map-open")).toBeInViewport(WHOLE);
  await expect(seal(page)).toBeInViewport(WHOLE);
  for (const name of ["Ferry Landing", "Mammon's Diggings"]) {
    await district(page, name).hover();
    await expect(tip(page, name)).toBeInViewport(WHOLE);
  }
  await district(page, "Ferry Landing").click();
  await expect(goThere(page)).toBeInViewport(WHOLE);
  await expect(funds(page)).toBeInViewport(WHOLE);
  await told(page).getByText("Toll-imps").scrollIntoViewIfNeeded();
  await expect(told(page).getByText("Toll-imps")).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await goThere(page).click();
  await expect(page.getByTestId("muster-mission")).toContainText("Rob the toll-gate");
});
