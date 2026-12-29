// @vitest-environment jsdom
import { expect, it, onTestFinished } from "vitest";
import { Overlay } from "../../../../src/presentation/camp/view/overlay";
import { Pickables } from "../../../../src/presentation/camp/view/pickables";
import { RelicButtons } from "../../../../src/presentation/camp/view/relicButtons";
import type { CampTarget } from "../../../../src/presentation/camp/campScene";
import { PageLayer } from "../../../../src/presentation/dom/ui/pageLayer";
import { campStageOf } from "../../support/campStages";
import { sceneOfModels } from "../../support/sceneOfModels";
import { building, quietCamp, relic } from "./campFixtures";

const KEPT = ["toe-of-st-servatius", "feather-of-gabriel", "arm-of-st-christopher", "coals-of-st-lawrence", "devils-ledger-page"];
const SIZE = { width: 1200, height: 800 };
/** Long enough to walk up to a building and back, in steps of a tenth of a second. */
const WALK = 60;

/** Mad Meg's Reliquary at a level, with relics in it, and what can be picked there. */
async function reliquary(level: number, relics: readonly string[]) {
  let selected: CampTarget = { kind: "building", id: "reliquary" };
  const { stage, drawn } = campStageOf("mad-megs-mob", sceneOfModels(onTestFinished));
  const buildings = [building("reliquary", level, { relics: relics.map(relic) })];
  stage.build(buildings);
  stage.settle(quietCamp({ buildings, band: [] }), false);
  await drawn();
  const picks: CampTarget[] = [];
  const layer = new PageLayer();
  const overlay = new Overlay(layer);
  const pickables = new Pickables(overlay, { pick: (target) => picks.push(target), selected: () => selected, isVisited: (target) => stage.isVisited(target), ring: () => undefined, pointedElsewhere: () => undefined });
  const buttons = new RelicButtons(overlay, pickables);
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
    coverings: () => [...layer.element.querySelectorAll<HTMLElement>(".covering")],
  };
}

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
