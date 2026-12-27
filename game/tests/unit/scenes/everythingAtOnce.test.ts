import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ModelLibrary } from "../../../src/presentation/battle/babylon/modelLibrary";
import { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import type { PersonsPlace } from "../../../src/presentation/camp/babylon/campStage";
import { fractionOf } from "../../../src/presentation/battle/fraction";
import type { CampSceneModel } from "../../../src/presentation/camp/campScene";
import { CEMETERY_GATE } from "../../../src/presentation/camp/road/cemetery";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { building, fighter, YET_TO_FIGHT } from "../presentation/camp/campFixtures";
import { arrived } from "../support/arrived";
import { campStageOf } from "../support/campStages";
import { CampWatch } from "../support/campWatch";
import { DrawnBand } from "../support/solids";

const PUBLIC = join(import.meta.dirname, "../../../public");
const readModel = (url: string) => Promise.resolve(new Uint8Array(readFileSync(join(PUBLIC, url))));
/** How often everybody is looked at, in seconds. */
const LOOK = 0.2;
const ASPECT = 1;
/** Whoever is in the cemetery, or this near to its gate, in metres, is watched whatever they do. */
const BY_THE_GATE = 4;
/** All of them together go at least so far, in metres. */
const GO_FAR = 100;
/** Something happens at least and at most so many seconds after what happened before: long before everybody is back in their place. */
const NEXT = { least: 1, most: 15 } as const;
/** How many there are at first, at most, and at least, and how many are hurt at once at most. */
const BAND = { first: 8, most: 16, least: 4, hurt: 3 } as const;
/** How likely each of them is healed when some are. */
const HEALED = 0.6;
const HAPPENS = ["hire", "hurt", "heal", "die", "build", "hurt", "heal"] as const;
/** What happens in a camp, and when, comes of its number alone. More of them, and for longer, are worth a try after a change to how people go about: `CAMPS=11,12,13 CAMP_SECONDS=260`. */
const CAMPS = (process.env["CAMPS"] ?? "4,7").split(",").map(Number);
const SECONDS = Number(process.env["CAMP_SECONDS"] ?? 80);

let scene: Scene;
let library: ModelLibrary;
beforeEach(() => {
  scene = new Scene(new NullEngine());
  library = new ModelLibrary(scene, readModel);
});
afterEach(() => {
  vi.restoreAllMocks();
  scene.getEngine().dispose();
});

/** Numbers from 0 to 1 that look drawn by lot, the same ones for a number every time. */
function drawnBy(number: number): () => number {
  let state = number * 7919 + 13;
  return () => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state / 2 ** 31;
  };
}

interface Member {
  readonly id: string;
  readonly recruitId: string;
  isHurt: boolean;
}

/** A camp where anything may happen: people are hired, hurt, healed and killed, and buildings put up. */
class Troubled {
  private readonly people: Member[] = [];
  /** The dead, in the order they died, which is that of their graves. */
  private readonly died: string[] = [];
  private readonly built = new Set<string>();
  private readonly recruits: readonly { readonly id: string }[];
  private readonly buildings: readonly { readonly id: string }[];
  private readonly random: () => number;

  constructor(recruits: Troubled["recruits"], buildings: Troubled["buildings"], random: () => number) {
    this.recruits = recruits;
    this.buildings = buildings;
    this.random = random;
    for (let count = 0; count < BAND.first; count += 1) this.hire();
  }

  get everybody() {
    return this.people.map((one, index) => fighter(one.id, { recruitId: one.recruitId, leader: index === 0, recovering: one.isHurt && !this.died.includes(one.id) }));
  }

  get model(): CampSceneModel {
    const band = this.everybody.filter(({ id }) => !this.died.includes(id));
    const dead = this.died.map((id) => this.everybody.find((one) => one.id === id)!);
    return { buildings: this.buildings.map(({ id }) => building(id, this.built.has(id) ? 1 : 0)), band, dead, lastBattle: YET_TO_FIGHT, missions: [], selected: null };
  }

  /** Something happens. The leader stays as they are. */
  goOn(): void {
    const alive = this.people.filter(({ id }) => !this.died.includes(id));
    const one = () => this.oneOf(alive.slice(1));
    const what = this.oneOf(HAPPENS);
    if (what === "hire" && alive.length < BAND.most) this.hire();
    if (what === "hurt") { for (let count = Math.ceil(this.random() * BAND.hurt); count > 0; count -= 1) one().isHurt = true; }
    if (what === "heal") { for (const each of alive) if (this.random() < HEALED) each.isHurt = false; }
    if (what === "die" && alive.length > BAND.least) this.died.push(one().id);
    if (what === "build") this.built.add(this.oneOf(this.buildings).id);
  }

  private hire(): void {
    const count = this.people.length;
    this.people.push({ id: `f${count}`, recruitId: this.recruits[count % this.recruits.length]!.id, isHurt: false });
  }

  private oneOf<T>(all: readonly T[]): T {
    return all[Math.floor(this.random() * all.length)]!;
  }
}

it.each(CAMPS)("nobody goes through anybody or anything, or slides over the ground, however much happens while they are still on their way: camp %i", { timeout: 1_000_000 }, async (number) => {
  const { id: warbandId, recruits } = LOOTING_HELL.warbandTypes[number % LOOTING_HELL.warbandTypes.length]!;
  const shown = vi.spyOn(CampBand.prototype, "show");
  const cast = () => shown.mock.lastCall![0];
  const { stage, plan, look, improvements } = campStageOf(warbandId, scene, library, false, { buildings: new Map(), seen: { battles: 0, fallen: { hurt: new Set(), dead: new Set() } } }, fractionOf(`camp ${number}`));
  const random = drawnBy(number);
  const camp = new Troubled(recruits, improvements, random);
  const watch = new CampWatch(stage, plan, look, new DrawnBand(library));
  // A building going up flies about in pieces.
  const takeIn = () => watch.takeIn(camp.everybody.flatMap((each) => look.figureOf(each) ?? []).concat(cast().map(({ figure }) => figure)), (name) => ["building", "grave"].some((left) => name.startsWith(left)));
  const settleAs = (isLookedAt: boolean) => {
    stage.build(camp.model.buildings);
    stage.settle(camp.model, isLookedAt);
    stage.bury(look);
  };
  settleAs(false);
  const isLoaded = async () => {
    await arrived(library);
    stage.update(0, ASPECT, false);
    return !stage.loading && stage.band.poses.length === cast().length;
  };
  await expect.poll(isLoaded, { interval: 1 }).toBe(true);

  let next = 0;
  for (let now = 0; now < SECONDS; now += LOOK) {
    if (now >= next) {
      next = now + NEXT.least + random() * (NEXT.most - NEXT.least);
      camp.goOn();
      settleAs(true);
    }
    // The moves of whoever is to go somewhere are made ready meanwhile.
    await arrived(library);
    stage.update(LOOK, ASPECT, true);
    stage.bury(look);
    await takeIn();
    const isWatched = ({ id, ground }: PersonsPlace) => ground.x < CEMETERY_GATE.x + BY_THE_GATE || stage.walkers.some((walker) => walker.id === id);
    watch.look(`after ${now.toFixed(1)} s`, cast(), stage.places.filter(isWatched).map(({ id }) => id), shown.mock.lastCall![1]);
    // A picture shown is a lot to remember, and only the last is asked for.
    shown.mock.calls.splice(0, shown.mock.calls.length - 1);
  }
  expect(watch.overlaps.all).toEqual([]);
  expect(watch.treads.all).toEqual([]);
  expect(watch.slides.all).toEqual([]);
  expect(watch.slides.metres).toBeGreaterThan(GO_FAR);
});
