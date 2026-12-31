import type { Mesh } from "@babylonjs/core";
import { Matrix, Vector3 } from "@babylonjs/core";
import { afterAll, describe, expect, it } from "vitest";
import type { FigureSet } from "../../../src/composition/figureSets";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { DRAWN_FIGURES } from "../../../src/composition/gameLooks";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import type { Blow } from "../../../src/domain/battle/blow";
import { doneStriking, followingThrough, letGoAt, swinging } from "../../../src/domain/battle/blow";
import type { Weapon } from "../../../src/domain/battle/weapon";
import { BabylonFigures } from "../../../src/presentation/battle/babylon/babylonFigures";
import { FighterCrowd } from "../../../src/presentation/battle/crowd/fighterCrowd";
import type { Loosed } from "../../../src/presentation/battle/crowd/shots/loosed";
import type { FighterFigure } from "../../../src/presentation/battle/fighterFigure";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { fighterOf, USUAL_PLAYBACK } from "../support/battleFixtures";
import { asShown, shownBoard, shownFighter } from "../support/battleShown";
import { sceneOfModels } from "../support/sceneOfModels";
import { PLAYED_WARBANDS } from "../support/warbands";

const FRAME = 1 / 60;
const SPOT = { x: 10, z: 4 };
const FAR = 9;
/** How far apart two on neighbouring hexes stand, in metres. */
const NEXT = 1.2;
/** How near to where it should be a missile is, in metres: its hexes and its frames are no finer. */
const NEAR = 0.5;
/** A limb bent this far, in rows of its bends, is plainly seen to be. */
const BENT = 30;
/** Longer than anybody takes to load a weapon again, in seconds. */
const AFTERWARDS = 6;
/** Every weapon that shoots, with a fighter type that carries it. */
const SHOOTERS = PLAYED_WARBANDS.flatMap((band) => band.recruits).flatMap((recruit) => LOOTING_HELL.equipment.filter((item) => item.shoots && recruit.equipment.includes(item.id)).map((item) => ({ id: recruit.id, figure: figureIdOf(recruit), weapon: item as unknown as Weapon, missile: item.shoots })));
/** Those whose shot is seen on its way. */
const SEEN = SHOOTERS.filter(({ missile }) => missile !== "ball");
/** What is shot at: somebody with nothing to shoot. */
const TARGET = "rioter";
const LOOKS = DRAWN_FIGURES;

function figureIdOf({ figure }: { readonly figure?: unknown }): string {
  return typeof figure === "string" ? figure : (figure as { readonly id: string }).id;
}

/** The meshes of arrows and bolts, by their models. */
const MISSILES = new Map<string, Mesh>();

const { scene, library } = sceneOfModels(afterAll);
const crowd = new FighterCrowd(new BabylonFigures(scene, library));
afterAll(() => crowd.dispose());

/** A moment of a shot, in seconds from its start: what has just left the weapon, where arrows and bolts are to be seen, how far the weapon's limbs are bent, how far the shooter has stepped toward the target, and which of its moves they are in. */
interface Moment {
  readonly at: number;
  readonly loosed: readonly Loosed[];
  readonly missiles: readonly Vector3[];
  readonly bends: readonly number[];
  readonly stepped: number;
  readonly clip: string;
}

/** Plays a shot at a target this far off to its end, and on until whoever shot stands idle again. */
async function shotOf(look: FigureSet, figure: FighterFigure, weapon: Weapon, wounds: number, far = FAR): Promise<{ readonly blow: Blow; readonly moments: readonly Moment[] }> {
  const board = shownBoard({});
  const target = fighterOf("t", "north", { at: { x: SPOT.x, z: SPOT.z + far }, facing: { x: 0, z: -1 } });
  const idle = fighterOf("a", "south", { at: SPOT, facing: { x: 0, z: 1 } });
  const show = (fighter: BattleFighter, time: number) => crowd.draw([fighter, target].map(asShown), ({ id }) => (id === "a" ? figure : FIGURE_SETS[look](TARGET)), time, { board });
  crowd.draw([], () => null, 0);
  await loadMissile(figure);
  for (let round = 0; round < 3; round += 1) {
    show(idle, 0);
    await crowd.settled();
  }
  const moments: Moment[] = [];
  let fighter = swinging(idle, target, weapon, 0, USUAL_PLAYBACK.strike(weapon, far));
  const blow = fighter.blow as Blow;
  for (let time = 0; time < blow.endsAt + AFTERWARDS; time += FRAME) {
    if (fighter.blow && !fighter.blow.landed && time >= blow.landsAt) {
      crowd.announce({ type: "blowLanded", attackerId: "a", defenderId: "t", wounds, isCritical: false });
      fighter = followingThrough(fighter, time);
    }
    fighter = fighter.blow ? doneStriking(fighter, time) : fighter;
    show(fighter, time);
    const { body, row, position } = crowd.poseOf("a", figure)!;
    const clip = [...body.clips].find(([, { start, end }]) => row >= start && row <= end)?.[0] ?? "";
    moments.push({ at: time, loosed: crowd.loosed, missiles: missilesOf(figure), bends: bendsNow(), stepped: position.z - SPOT.z, clip });
  }
  return { blow, moments };
}

/** Has the crowd load what this figure shoots, on its own, so that its mesh can be told from the others'. */
async function loadMissile({ held, ...figure }: FighterFigure): Promise<void> {
  const loaded = held.find((part) => part.loaded);
  if (!loaded || MISSILES.has(loaded.model)) return;
  const before = new Set(scene.meshes);
  crowd.draw([shownFighter("a", "south")], () => ({ ...figure, held: [loaded] }), 0);
  await crowd.settled();
  MISSILES.set(loaded.model, scene.meshes.find((mesh) => mesh.name.startsWith("held") && !before.has(mesh) && mesh.getTotalVertices() > 0) as Mesh);
}

/** The middle of each arrow or bolt of this figure's that is drawn. */
function missilesOf({ held }: FighterFigure): Vector3[] {
  const mesh = MISSILES.get(held.find((part) => part.loaded)?.model ?? "");
  if (!mesh) return [];
  const { center } = mesh.getRawBoundingInfo().boundingBox;
  const drawn = mesh.isVisible ? mesh.thinInstanceCount : 0;
  return Array.from({ length: drawn }, (_, index) => Vector3.TransformCoordinates(center, mesh.computeWorldMatrix(true).multiply(Matrix.FromArray(mesh._thinInstanceDataStorage.matrixData as Float32Array, index * 16))));
}

/** The row that each limb of a bow or a crossbow now drawn is shown in: 0 as made, and further on the more it is bent. */
const bendsNow = (): readonly number[] => scene.meshes.filter((mesh) => mesh.name.startsWith("held limb-") && mesh.isVisible).map((mesh) => (mesh as Mesh)._userThinInstanceBuffersStorage.data["bakedVertexAnimationSettingsInstanced"]![1]!);

describe.each(LOOKS)("a shot in the look %s", (look) => {
  it.each(SHOOTERS)("leaves $id's weapon once, as the battle says, from its end", async ({ figure, weapon, missile }) => {
    const { blow, moments } = await shotOf(look, FIGURE_SETS[look](figure)!, weapon, 2);
    const left = moments.filter(({ loosed }) => loosed.length > 0);
    expect(left).toHaveLength(1);
    expect(left[0]!.at).toBeGreaterThanOrEqual(letGoAt(blow));
    expect(left[0]!.at).toBeLessThan(letGoAt(blow) + 2 * FRAME);
    const [{ missile: shot, from, way }] = left[0]!.loosed as [Loosed];
    expect(shot).toBe(missile);
    expect(way.z).toBeCloseTo(1);
    expect(from.z).toBeGreaterThan(SPOT.z + 0.3);
    expect(from.y).toBeGreaterThan(1);
  });

  it.each(SHOOTERS)("is made from where $id stands, however near the target is", async ({ figure, weapon }) => {
    for (const hexes of [1, Math.sqrt(3), 2, 3]) {
      const { moments } = await shotOf(look, FIGURE_SETS[look](figure)!, weapon, 0, hexes * NEXT);
      expect(Math.max(...moments.map(({ stepped }) => stepped)), `${hexes} hexes off`).toBeLessThan(0.01);
    }
  });

  it.each(SEEN)("takes $id's arrow or bolt from the weapon to the target, and into it where it wounds", async ({ figure, weapon }) => {
    const { blow, moments } = await shotOf(look, FIGURE_SETS[look](figure)!, weapon, 2);
    const ready = moments.findLast(({ at }) => at < letGoAt(blow))!;
    expect(ready.missiles).toHaveLength(1);
    expect(Math.abs(ready.missiles[0]!.z - SPOT.z)).toBeLessThan(1);
    const flying = moments.filter(({ at }) => at >= letGoAt(blow) && at < blow.landsAt);
    expect(flying.length).toBeGreaterThan(10);
    for (const [index, { missiles: [missile, ...others] }] of flying.entries()) {
      expect(others).toEqual([]);
      if (index > 0) expect(missile!.z).toBeGreaterThan(flying[index - 1]!.missiles[0]!.z);
      expect(missile!.y).toBeGreaterThan(0.5);
    }
    expect(Math.abs(flying.at(-1)!.missiles[0]!.z - SPOT.z - FAR)).toBeLessThan(NEAR + 0.5);
    const after = moments.find(({ at }) => at >= blow.landsAt + FRAME)!;
    expect(after.missiles).toEqual([]);
  });

  it.each(SEEN)("leaves $id's weapon as its bent limbs spring back, a crossbow's until it is spanned again", async ({ figure, weapon, missile }) => {
    const { blow, moments } = await shotOf(look, FIGURE_SETS[look](figure)!, weapon, 2);
    const bendsAt = (seconds: number) => moments.find(({ at }) => at >= seconds)!.bends;
    // A bow is drawn for each shot; a crossbow is carried spanned.
    const spanned = missile === "bolt";
    for (const seconds of [0, moments.at(-1)!.at]) expect(bendsAt(seconds).map((bend) => bend > BENT)).toEqual([spanned, spanned]);
    expect(bendsAt(letGoAt(blow) - 2 * FRAME).every((bend) => bend > BENT)).toBe(true);
    expect(bendsAt(letGoAt(blow) + 2 * FRAME)).toEqual([0, 0]);
  });

  it.each(SEEN)("leaves $id's arrow or bolt lying by a target it doesn't wound", async ({ figure, weapon }) => {
    const { moments } = await shotOf(look, FIGURE_SETS[look](figure)!, weapon, 0);
    const lying = moments.at(-1)!.missiles.filter(({ y }) => y < 0.1);
    expect(lying).toHaveLength(1);
    expect(Math.abs(lying[0]!.z - SPOT.z - FAR)).toBeLessThan(3);
  });

  it.each(SHOOTERS)("is followed by $id loading again, where the weapon takes it, and then standing", async ({ figure, weapon, missile }) => {
    const { blow, moments } = await shotOf(look, FIGURE_SETS[look](figure)!, weapon, 2);
    const clips = [...new Set(moments.filter(({ at }) => at > blow.endsAt).map(({ clip }) => clip))];
    expect(clips.includes("reload")).toBe(missile !== "arrow");
    expect(clips.at(-1)).toMatch(/^idle/);
  });
});
