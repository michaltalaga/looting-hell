import { onTestFinished, vi } from "vitest";
import { figureOf } from "../../../src/application/presenters/figures";
import { campLooks } from "../../../src/composition/campLooks";
import { babylonCamps } from "../../../src/presentation/camp/babylon/babylonCamp";
import { pixelArt } from "../../../src/presentation/camp/babylon/campArt";
import { neverJumps } from "../../../src/presentation/camp/framePace";
import { CampBand } from "../../../src/presentation/camp/people/campBand";
import type { CastMember } from "../../../src/presentation/camp/people/cast";
import { elementOf } from "../../../src/presentation/dom/ui/pageSurface";
import { pageView } from "../../../src/presentation/dom/ui/pageView";
import type { MeasuringMoment } from "../../../src/presentation/muster/measuring/measuringMoment";
import { musterAtGate } from "../../../src/presentation/muster/musterAtGate";
import type { MusterView } from "../../../src/presentation/muster/musterView";
import { PICTURES } from "../presentation/camp/campFixtures";
import type { NullStage } from "../presentation/camp/nullStage";
import { choice, hurt } from "../presentation/muster/musterModels";
import type { Present } from "./overlaps";
import { placeAt } from "./placeAt";
import { readModel } from "./publicFiles";
import { sceneOfModels } from "./sceneOfModels";
import { DrawnBand, solidOf, surfaceOf } from "./solids";
import { thingsIn } from "./thingsThere";
import { PLAYED_WARBANDS } from "./warbands";

/** A frame, in milliseconds. */
export const FRAME = 100;
/** The mission's sheet grows by a line and shrinks again as the bill on it changes, in pixels. */
const A_LINE = 21;

/** Who a team is picked from, those who are hurt after all others, and the drolleries there. */
interface Mustered {
  readonly warbandId: string;
  readonly many: number;
  readonly hurtOnes: number;
  readonly drolleries?: readonly string[];
}

/** The band before the gate of Hell as a team is picked from it, as it is drawn. */
export interface MusterScene {
  readonly view: MusterView;
  /** Who of them goes, by their places in the band; `showBand` shows it. */
  readonly picked: Set<number>;
  readonly showBand: () => void;
  readonly people: CampBand;
  readonly cast: () => readonly CastMember[];
  readonly inHand: DrawnBand;
  readonly benches: readonly Present[];
  /** What was to be heard of The Undertaker. */
  readonly heard: readonly MeasuringMoment[];
}

/** Sets it up on this stage, and waits until all of it is there. */
export async function musterScene(stage: NullStage, { warbandId, many, hurtOnes, drolleries = [] }: Mustered): Promise<MusterScene> {
  const shown = vi.spyOn(CampBand.prototype, "show");
  const { recruits } = PLAYED_WARBANDS.find(({ id }) => id === warbandId)!;
  const picked = new Set<number>();
  const band = () => Array.from({ length: many }, (_, index) => {
    const recruit = recruits[index % recruits.length]!;
    const about = { recruitId: recruit.id, name: `Name ${index}`, checked: picked.has(index), figure: { ...figureOf(`F ${index}`, { name: "Anybody" }), leader: index === 0 } };
    return index < many - hurtOnes ? choice(`${index} ${recruit.id}`, about) : hurt(`${index} ${recruit.id}`, about);
  });
  const [room, sheet] = [placeAt(() => new DOMRect(24, 84, 1318, 469)), placeAt(() => new DOMRect(18, 12, 316, 270 + (picked.size % 2) * A_LINE))];
  const heard: MeasuringMoment[] = [];
  const makeView = musterAtGate({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read: readModel }, drawn: pixelArt(3).camp }), still: () => false, pace: neverJumps });
  const view = makeView({ look: campLooks().lookFor(warbandId), pictures: PICTURES }, { room, sheet, press: () => undefined, hear: (moment) => heard.push(moment) });
  const page = elementOf(view.piece);
  document.body.replaceChildren(page);
  page.getBoundingClientRect = () => new DOMRect(0, 0, 1366, 633);
  view.show(band(), drolleries);
  while (page.dataset["state"] !== "ready") await stage.draw(1, FRAME);
  const cast = () => shown.mock.lastCall![0];
  const inHand = new DrawnBand(sceneOfModels(onTestFinished).library);
  await inHand.load(cast().flatMap(({ figure: { held, tools = {} } }) => [...held, ...Object.values(tools).flat()]));
  const benches = [...thingsIn(stage.scene.meshes)].flatMap(([name, meshes]) => (name.startsWith("bench") ? [{ name, body: solidOf(surfaceOf(meshes)) }] : []));
  return {
    view,
    picked,
    showBand: () => {
      view.show(band(), drolleries);
      stage.resized();
    },
    people: shown.mock.contexts[0] as CampBand,
    cast,
    inHand,
    benches,
    heard,
  };
}
