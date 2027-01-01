import { expect } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import type { CampPlaceModel } from "../../../src/application/view/campGrowthModel";
import type { FigureSource } from "../../../src/presentation/battle/figureSource";
import { BabylonCamp } from "../../../src/presentation/camp/babylon/babylonCamp";
import type { CampDrawing } from "../../../src/presentation/camp/babylon/campDrawing";
import type { CampBand } from "../../../src/presentation/camp/people/campBand";
import type { CampLook } from "../../../src/presentation/camp/road/campLook";
import { asRoadsideBuilding } from "../../../src/presentation/camp/road/gathering";
import { layRoad } from "../../../src/presentation/camp/road/roadPlan";
import { NOTHING_SEEN } from "../../../src/presentation/camp/road/seenBand";
import { Whereabouts } from "../../../src/presentation/camp/road/whereabouts";
import { CampStage } from "../../../src/presentation/camp/stage/campStage";
import type { MoveSource } from "../../../src/presentation/figures/moves/recordedMove";
import type { PicturePart } from "../../../src/presentation/camp/view/roadCamera";
import { arrived } from "./arrived";
import { wholeCampOf } from "./campPlaces";
import type { sceneOfModels } from "./sceneOfModels";
import { thingsIn } from "./thingsThere";

const NOTHING = (): void => undefined;
/** Draws nothing: neither light nor paint. */
const UNDRAWN: CampDrawing = { fighters: { body: NOTHING, held: NOTHING }, footSpot: null, still: NOTHING, paper: NOTHING, isReady: () => true, openGround: NOTHING, shine: NOTHING, ring: NOTHING, spotlight: NOTHING, shafts: NOTHING, vapour: NOTHING, strike: NOTHING, stir: NOTHING, update: NOTHING, stand: NOTHING, draw: NOTHING };
const ALL_OF_IT: PicturePart = { right: 0, up: 0, wide: 1, high: 1 };
const ASPECT = 1;

/** How a camp differs from one the player has never seen, whole and in its last place, in which everybody is where they belong at once. */
interface Setting {
  /** Whether everybody is where they belong at once now, instead of walking there. */
  readonly still?: () => boolean;
  /** Who the player saw dead and hurt there last, by their ids. */
  readonly seen?: { readonly dead?: Iterable<string>; readonly hurt?: Iterable<string> };
  readonly chance?: number;
  /** Whom its people are drawn as: as the game shows them unless told otherwise. */
  readonly figures?: FigureSource;
  /** What everybody looks like, where that has no part in what is looked at. */
  readonly figureOf?: CampLook["figureOf"];
  /** What else is otherwise in it than in the warband's own, such as what stands there. */
  readonly changed?: (usual: CampLook) => Partial<CampLook>;
  /** The part of the picture that nothing is laid over. */
  readonly clear?: PicturePart;
  /** Told whenever something of a building moves. */
  readonly stir?: () => void;
  /** Told what shines there by itself. */
  readonly shine?: CampDrawing["shine"];
  /** Whoever has recorded how its people move; recorded in the scene itself, a little in each picture, unless told otherwise. */
  readonly moves?: MoveSource;
  /** Where on its way down the road it is, and how many of what it may have are there by then. */
  readonly grown?: { readonly place: CampPlaceModel; readonly here: number };
}

/** A warband's camp as the game sets it up, only never drawn, and what may be built there. */
export function campStageOf(warbandId: string, { scene, library }: ReturnType<typeof sceneOfModels>, { still = () => true, seen, chance, figures, figureOf, changed = () => ({}), clear = ALL_OF_IT, stir = NOTHING, shine = NOTHING, moves, grown }: Setting = {}) {
  const usual = campLooks(figures).lookFor(warbandId);
  const look: CampLook = { ...usual, ...changed(usual), ...(figureOf && { figureOf }) };
  const whole = wholeCampOf(warbandId);
  const improvements = whole.improvements.slice(0, grown?.here);
  const plan = layRoad(improvements.map(({ id }) => asRoadsideBuilding(id, look.lifeAt(id))), grown?.place ?? whole.place);
  const whereabouts = new Whereabouts(seen && { buildings: new Map(), seen: { band: { ...NOTHING_SEEN, fallen: { dead: new Set(seen.dead), hurt: new Set(seen.hurt) } } } }, chance);
  const camp = new BabylonCamp(scene, library, { ...UNDRAWN, stir, shine }, moves);
  const stage = new CampStage(() => camp, plan, look, whereabouts, { changed: NOTHING, rested: NOTHING, hear: NOTHING, clear: () => clear, still });
  let [cast, litters]: Parameters<CampBand["show"]> = [[], []];
  const show = stage.band.show.bind(stage.band);
  stage.band.show = (...shown) => {
    [cast, litters] = shown;
    show(...shown);
  };
  return {
    stage,
    plan,
    look,
    improvements,
    whereabouts,
    /** What stands in the scene, that which isn't shown just now among it, and what of this camp is shown. */
    things: () => thingsIn(scene.meshes),
    shown: () => thingsIn(camp.things.drawn),
    /** Who is in the camp now, and who is carried on a stretcher there. */
    cast: () => cast,
    litters: () => litters ?? [],
    /** Waits until everybody is drawn, and all that stands there. `seen`: whether the player sees it, as some things wait for that. */
    drawn: (isSeen = true): Promise<void> =>
      expect.poll(async () => {
        await arrived(library);
        stage.update(0, ASPECT, isSeen);
        return !stage.loading && stage.band.poses.length === cast.length;
      }, { interval: 1 }).toBe(true),
  };
}

/**
 * Has everybody looked at in their places: first all of them, then whoever goes round several places in each of the others,
 * the rest staying as they were. `settled` sets the camp up again and waits until everybody is there.
 */
export async function atEachStop({ rounds }: Pick<Whereabouts, "rounds">, settled: () => Promise<void>, look: (stop: number, isLookedAt: (id: string) => boolean) => Promise<void> | void): Promise<void> {
  for (let stop = 0; stop === 0 || [...rounds.values()].includes(stop); stop += 1) {
    await look(stop, (id) => stop === 0 || rounds.get(id) === stop);
    for (const id of rounds.keys()) rounds.set(id, stop + 1);
    await settled();
  }
}
