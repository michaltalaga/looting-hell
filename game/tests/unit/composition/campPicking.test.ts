// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { inPlace } from "../../../src/presentation/camp/onFoot/going/goer";
import { highUp, upOn } from "../../../src/presentation/camp/onFoot/ladders";
import { standing } from "../../../src/presentation/camp/onFoot/walking";
import type { CampFighter } from "../../../src/presentation/camp/road/arrangeBand";
import { arrangeBand } from "../../../src/presentation/camp/road/arrangeBand";
import { arrangeVillagers } from "../../../src/presentation/camp/road/arrangeVillagers";
import { layCemetery } from "../../../src/presentation/camp/road/cemetery";
import { POSES } from "../../../src/presentation/camp/road/poses";
import { asRoadsideBuilding } from "../../../src/presentation/camp/road/gathering";
import { lookIn } from "../../../src/presentation/camp/road/lookIn";
import type { RoadPlan } from "../../../src/presentation/camp/road/roadPlan";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { pointAt } from "../../../src/presentation/camp/road/thing";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import type { PersonsPlace } from "../../../src/presentation/camp/stage/people";
import { placeAt } from "../../../src/presentation/camp/stage/people";
import { Overlay } from "../../../src/presentation/camp/view/overlay";
import { RoadCamera } from "../../../src/presentation/camp/view/roadCamera";
import { PageLayer } from "../../../src/presentation/dom/ui/pageLayer";
import { box } from "../../../src/presentation/ui/pieces";
import type { Vector3 } from "../../../src/presentation/space/vector3";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { BEFORE_ANY_CAMP, wholeCampOf } from "../support/campPlaces";

/** All of them at once: whoever comes with one has to be clear of the others too. */
const DROLLERIES = (LOOTING_HELL.drolleries ?? []).map(({ id }) => id);
const SCREENS = [{ width: 1366, height: 633 }, { width: 390, height: 844 }];
const BANDS = [4, 7, 10, 14, 20];
const HURT = [1, 2, 3, 4];
/** At least this share of a fighter's button is clear of the buttons before it, in the fullest camp. */
const CLEAR = 1 / 3;
/** The room the Hire button takes, in pixels: it is as large wherever it hangs. */
const HIRE = { wide: 52, high: 62 };
/** A button is looked at in this many spots across and down. */
const SPOTS = 10;

interface Box {
  readonly id: string;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly order: number;
}

/** Where the game lays everybody's button, and the one to hire, for a viewer who has just come into the camp. */
function buttonsOf(places: readonly PersonsPlace[], hire: Vector3, plan: RoadPlan, { width, height }: { readonly width: number; readonly height: number }): readonly Box[] {
  const viewer = new RoadCamera(plan, new Whereabouts());
  viewer.update(1, width / height);
  const layer = new PageLayer();
  const overlay = new Overlay(layer);
  const ids = places.map(({ id, ground, tall, wide }) => {
    overlay.lay(box({ name: "button" }), ground, tall, wide);
    return id;
  });
  overlay.lay(box({ name: "button" }), hire, 0);
  overlay.arrange(viewer.eye, width, height);
  const laid = [...layer.element.querySelectorAll<HTMLElement>(".button")];
  Object.assign(laid.at(-1)!.style, { width: `${HIRE.wide}px`, height: `${HIRE.high}px` });
  const boxes = [...ids, "hire"].map((id, index) => {
    const { style } = laid[index]!;
    const [middle = NaN, bottom = NaN] = [...style.transform.matchAll(/(-?[\d.]+)px/g)].map(([, pixels]) => Number(pixels));
    const [wide, high] = [parseFloat(style.width), parseFloat(style.height)];
    return { id, left: middle - wide / 2, right: middle + wide / 2, top: bottom - high, bottom, order: Number(style.zIndex) };
  });
  return boxes;
}

/** The share of a button that no nearer button covers. */
function clearOf(box: Box, others: readonly Box[]): number {
  const steps = Array.from({ length: SPOTS }, (_, index) => (index + 0.5) / SPOTS);
  const spots = steps.flatMap((across) => steps.map((down) => ({ x: box.left + across * (box.right - box.left), y: box.top + down * (box.bottom - box.top) })));
  const covered = spots.filter(({ x, y }) => others.some((other) => other !== box && other.order >= box.order && x > other.left && x < other.right && y > other.top && y < other.bottom));
  return 1 - covered.length / spots.length;
}

/** Every warband in its whole camp, and right before the gate of Hell while it has none. */
const WHERE = LOOTING_HELL.warbandTypes.flatMap(({ id: warbandId, recruits }) => [
  { warbandId, recruits, where: "in its camp", ...wholeCampOf(warbandId) },
  { warbandId, recruits, where: "before there is any camp", improvements: [], place: BEFORE_ANY_CAMP },
]);

describe("picking fighters in the camp", () => {
  it.each(WHERE)("leaves everybody of $warbandId $where clear enough to click, the wounded in their beds too", ({ warbandId, recruits, improvements: buildings, place }) => {
    const whole = campLooks().lookFor(warbandId);
    const plan = layRoad(buildings.map(({ id }) => asRoadsideBuilding(id, whole.lifeAt(id))), place);
    const look = lookIn(whole, plan);
    const hidden = new Set<string>();
    for (const screen of SCREENS)
      for (const size of BANDS)
        for (const hurt of HURT)
          for (const places of [[], plan.plots.map((plot) => ({ plot, level: 1, life: look.lifeAt(plot.id), isWhole: true }))]) {
            const band = Array.from({ length: size }, (_, index): CampFighter => ({ id: `f${index}`, recruitId: recruits[index % recruits.length]?.id ?? "", leads: index === 0, recovering: index > 0 && index <= Math.min(hurt, size - 2), owed: false }));
            const { fighters, bedsides } = arrangeBand(band, look.gathering, places);
            const everybody = [...fighters, ...arrangeVillagers(look, { buildings: places, cemetery: layCemetery(0), bedsides, drolleries: DROLLERIES })];
            const boxes = buttonsOf(everybody.map((person) => placeAt({ ...inPlace(person), id: person.id }, plan)), pointAt(look.gathering.hire, plan.heightAt(look.gathering.hire)), plan, screen);
            for (const box of boxes) {
              const clear = clearOf(box, boxes);
              const { doing = "" } = everybody.find(({ id }) => id === box.id) ?? {};
              if (clear < CLEAR) hidden.add(`${box.id}, ${doing}, ${Math.round(clear * 100)}% clear, ${size} fighters, ${hurt} hurt, ${places.length} buildings, ${screen.width} px`);
            }
          }
    expect([...hidden]).toEqual([]);
  });

  it("has somebody up on a loft picked and named up there, not on the ground under it", () => {
    const plan = layRoad([]);
    const [ladder, at] = [{ x: 4, z: -3, turn: 30, rungs: 14, scale: 1 }, { x: 4, z: -2, turn: 30 }];
    const [above, below] = [upOn(ladder, at, POSES["keep-watch"]), standing(at, POSES.stand)].map((stance) => placeAt({ ...stance, id: "watchman" }, plan));
    expect(above!.ground.y - below!.ground.y).toBeCloseTo(highUp(ladder));
    expect({ ...above, ground: null }).toEqual({ ...below, ground: null, climbed: highUp(ladder) });
  });
});
