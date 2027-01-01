// @vitest-environment jsdom
import { expect, it, onTestFinished } from "vitest";
import { Overlay } from "../../../../src/presentation/camp/view/overlay";
import { Pickables } from "../../../../src/presentation/camp/view/pickables";
import { SmallThingButtons } from "../../../../src/presentation/camp/view/smallThingButtons";
import type { CampSceneModel, CampTarget } from "../../../../src/presentation/camp/campScene";
import { PageLayer } from "../../../../src/presentation/dom/ui/pageLayer";
import { campStageOf } from "../../support/campStages";
import { sceneOfModels } from "../../support/sceneOfModels";
import { strayFind } from "../../support/strayFinds";
import { building, quietCamp, relic } from "./campFixtures";

const KEPT = ["toe-of-st-servatius", "feather-of-gabriel", "arm-of-st-christopher", "coals-of-st-lawrence", "devils-ledger-page"];
const SIZE = { width: 1200, height: 800 };
/** Long enough to walk up to a building and back, in steps of a tenth of a second. */
const WALK = 60;

/** Mad Meg's Reliquary at a level, with relics in it, and what can be picked there. */
const reliquary = (level: number, relics: readonly string[]) => campWith({ buildings: [building("reliquary", level, { relics: relics.map(relic) })] });

/** Mad Meg's camp with such things in it, and what can be picked there. */
async function campWith(things: Partial<CampSceneModel> & Pick<CampSceneModel, "buildings">) {
  let selected: CampTarget = { kind: "building", id: "reliquary" };
  const { stage, drawn } = campStageOf("mad-megs-mob", sceneOfModels(onTestFinished));
  stage.build(things.buildings);
  stage.settle(quietCamp({ band: [], ...things }), false);
  await drawn();
  const picks: CampTarget[] = [];
  const layer = new PageLayer();
  const overlay = new Overlay(layer);
  const pickables = new Pickables(overlay, { pick: (target) => picks.push(target), selected: () => selected, isVisited: (target) => stage.isVisited(target), ring: () => undefined, pointedElsewhere: () => undefined });
  const buttons = new SmallThingButtons(overlay, pickables);
  const lay = () => {
    buttons.show(stage);
    pickables.mark();
    pickables.cover(stage);
    overlay.arrange(stage.camera.eye, SIZE.width, SIZE.height);
  };
  return {
    stage,
    picks,
    /** Has the player pick what they clicked on last. */
    select: () => (selected = picks.at(-1)!),
    /** Lays the buttons for the camp as it is now. */
    lay,
    /** Has some time go by, and then the buttons laid. */
    look: () => {
      for (let step = 0; step < WALK; step += 1) stage.update(0.1, SIZE.width / SIZE.height, true);
      lay();
    },
    buttons: () => [...layer.element.querySelectorAll<HTMLElement>("button[data-relic]")],
    finds: () => [...layer.element.querySelectorAll<HTMLElement>("button[data-find]")],
    coverings: () => [...layer.element.querySelectorAll<HTMLElement>(".covering")],
  };
}

const lengthsIn = (style: string) => (style.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);

/** Where an element laid over the picture is, and how large. */
function placeOf({ style }: HTMLElement) {
  const [x = 0, y = 0] = lengthsIn(style.transform);
  return { x, y, width: parseFloat(style.width), height: parseFloat(style.height) };
}

/** How large the light in a covering is, and where its middle is in that. */
function litIn({ style }: HTMLElement) {
  const [wide = Number.NaN, high = Number.NaN, x = Number.NaN, y = Number.NaN] = lengthsIn(style.getPropertyValue("--lit-part"));
  return { wide: wide * 2, high: high * 2, x, y };
}

type Place = ReturnType<typeof placeOf>;
const shared = (from: number, long: number, other: number, otherLong: number) => Math.max(0, Math.min(from + long, other + otherLong) - Math.max(from, other));
const overlap = (one: Place, other: Place) => shared(one.x, one.width, other.x, other.width) * shared(one.y, one.height, other.y, other.height);

it.each([1, 2])("tells the relics apart for whoever has come up to their building at level %i, each named with what it opens, and for nobody else", async (level) => {
  const { stage, look, buttons } = await reliquary(level, KEPT);
  look();
  expect(buttons()).toEqual([]);
  stage.onlooker.visit("reliquary");
  look();
  const { seen } = stage.relics;
  expect(seen.length).toBeGreaterThan(3);
  expect(buttons().map((button) => button.dataset["relic"])).toEqual(seen.map(({ relic: { lootId } }) => lootId));
  for (const [index, { relic: { name, opens } }] of seen.entries()) {
    expect(buttons()[index]?.textContent).toBe(`${name}${opens}`);
    expect(buttons()[index]?.getAttribute("aria-label")).toContain(name);
  }
  stage.onlooker.leave();
  look();
  expect(buttons()).toEqual([]);
});

it("lights up the one relic that is pointed at, and a click on it picks that relic of its building, with the viewer still there", async () => {
  const { stage, picks, select, look, buttons, coverings } = await reliquary(1, KEPT.slice(0, 3));
  stage.onlooker.visit("reliquary");
  look();
  const [, second] = coverings();
  second!.dispatchEvent(new MouseEvent("pointerenter"));
  look();
  expect(coverings().map(({ classList }) => classList.contains("pointed") && !classList.contains("unlit"))).toEqual([false, true, false]);
  expect(buttons().map(({ classList }) => classList.contains("pointed"))).toEqual([false, true, false]);
  expect(coverings().some(({ classList }) => classList.contains("selected"))).toBe(false);
  second!.click();
  expect(picks).toEqual([{ kind: "relic", id: stage.relics.seen[1]!.relic.lootId, building: "reliquary" }]);
  expect(stage.isVisited(picks[0]!)).toBe(true);
  select();
  second!.dispatchEvent(new MouseEvent("pointerleave"));
  look();
  expect(coverings().map(({ classList }) => classList.contains("selected"))).toEqual([false, true, false]);
});

it.each([1, 2])("is pointed at anywhere in a relic's window at level %i, a far larger place than the relic, and it is the relic that lights up there", async (level) => {
  const { stage, look, buttons, coverings } = await reliquary(level, KEPT.slice(0, 4));
  stage.onlooker.visit("reliquary");
  look();
  const windows = coverings().map(placeOf);
  expect(windows).toHaveLength(4);
  for (const [index, window] of windows.entries()) {
    const relic = placeOf(buttons()[index]!);
    const { wide, high, x, y } = litIn(coverings()[index]!);
    expect(window.width * window.height).toBeGreaterThan(relic.width * relic.height * 2);
    expect(wide * high).toBeLessThan(window.width * window.height * 0.75);
    // The light goes round the relic, which stands on the floor of its window and in the middle of it.
    expect(window.x + x).toBeGreaterThan(window.x + window.width * 0.35);
    expect(window.x + x).toBeLessThan(window.x + window.width * 0.65);
    expect(y).toBeGreaterThan(window.height / 2);
    for (const other of windows) if (other !== window) expect(overlap(window, other)).toBeLessThan(1);
  }
});

it("keeps the buttons it has made for as long as nothing changes, and has none for a relic that is still on its way", async () => {
  const { stage, look, lay, buttons } = await reliquary(1, KEPT.slice(0, 2));
  stage.onlooker.visit("reliquary");
  look();
  const before = buttons();
  look();
  expect(buttons().every((button, index) => button === before[index])).toBe(true);
  stage.relics.keepOut(KEPT[1]!);
  lay();
  expect(buttons()).toEqual([before[0]]);
});

it("tells what the stray has brought to whoever stands near his den, by name, and to nobody further off; a click on it picks that very thing", async () => {
  const { stage, picks, look, finds, coverings } = await campWith({ buildings: [building("fences-stall", 1)], finds: [strayFind("table-goose")] });
  const [goose] = stage.residents.thieving.seen;
  expect(goose).toBeDefined();
  look();
  expect(finds().map((button) => button.textContent)).toEqual([expect.stringContaining(goose!.find.name)]);
  coverings()[0]!.click();
  expect(picks).toEqual([{ kind: "find", id: goose!.find.id }]);
  stage.onlooker.visit("fences-stall");
  look();
  expect(finds()).toEqual([]);
});
