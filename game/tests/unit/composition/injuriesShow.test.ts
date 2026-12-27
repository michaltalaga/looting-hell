import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { previewMuster } from "../../../src/application/queries";
import { campLooks } from "../../../src/composition/campLooks";
import { composeTactics } from "../../../src/composition/composeTactics";
import { trialLooks } from "../../../src/composition/composeTrial";
import { TRIAL_FIGURES } from "../../../src/composition/trialFigures";
import type { BattleFighter } from "../../../src/domain/battle/battleState";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { injured } from "../../../src/presentation/battle/injuredFigure";
import { openingOnBand } from "../../../src/presentation/battle/tactics/openingView";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { DRESSED_MODELS } from "../../../src/themes/trialBattle/dressedModels";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";
import { context, mustered, updateFighter } from "../support/fixtures";

const PUBLIC = join(import.meta.dirname, "../../../public");
const LASTING = context().ruleset.injuries.filter(({ outcome }) => outcome.kind === "lasting").map(({ id }) => id);
const LOOKS = [["ordinary 3D", TRIAL_FIGURES.smooth, DRESSED_MODELS.smooth], ["pixel art", TRIAL_FIGURES.pixel, DRESSED_MODELS.sculpted], ["pixel art clearer from near", TRIAL_FIGURES.clear, DRESSED_MODELS.clear]] as const;
/** Where a GLB's description of itself begins, after the lengths of the file and of it. */
const [LENGTH_AT, JSON_AT] = [12, 20];

/** The meshes a model has, by name. */
function meshesIn(url: string): ReadonlySet<string> {
  const file = readFileSync(join(PUBLIC, url));
  const { nodes } = JSON.parse(file.toString("utf8", JSON_AT, JSON_AT + file.readUInt32LE(LENGTH_AT))) as { readonly nodes: readonly { readonly name: string; readonly mesh?: number }[] };
  return new Set(nodes.filter(({ mesh }) => mesh !== undefined).map(({ name }) => name));
}

describe("the lasting injuries of the rules", () => {
  it.each(LOOKS)("all show on every dressed figure that fights in %s, by meshes its model has", (_look, figures, models) => {
    for (const [id, { body }] of Object.entries(models).filter(([kind]) => DRESSED_FIGHTERS.includes(kind))) {
      const whole = figures(id)!;
      const meshes = meshesIn(body);
      for (const injury of LASTING) {
        const hurt = injured(whole, [injury]);
        expect(hurt.show, `${id}, ${injury}`).not.toEqual(whole.show);
        for (const mesh of hurt.show) expect(meshes, `${id}, ${injury}`).toContain(mesh);
      }
    }
  });

  it("show on nobody whose model has nothing for them, such as hell's creatures", () => {
    for (const [, figures] of LOOKS) {
      const hound = figures("hellhound")!;
      expect(injured(hound, LASTING)).toBe(hound);
    }
  });

  it("show in every camp, on whoever stands in for a deleted fighter type too", () => {
    for (const [, figures] of LOOKS) {
      const looks = campLooks(figures);
      for (const { id, recruits } of LOOTING_HELL.warbandTypes) {
        const look = looks.lookFor(id);
        for (const recruitId of [...recruits.map((recruit) => recruit.id), "deleted-since"]) expect(look.figureOf({ recruitId, lastingInjuries: LASTING })?.injuries, recruitId).toEqual(LASTING);
      }
    }
  });

  it("go with a fighter into battle, and show there in every look that has marks for them", () => {
    const ctx = context();
    const camp = mustered(ctx);
    const [first] = camp.musterSelection;
    const { roster } = previewMuster(ctx, updateFighter(camp, first!, { lastingInjuries: LASTING }));
    const { battle } = composeTactics({ roster, view: { show: () => undefined }, random: new SeededRandom(1), finish: () => undefined });
    const byId = new Map(battle.state.battle.fighters.map((fighter) => [fighter.id, fighter]));
    const hurt = byId.get(first!) as BattleFighter;
    expect(hurt.lastingInjuries).toEqual(LASTING);
    expect([...byId.values()].filter(({ lastingInjuries = [] }) => lastingInjuries.length > 0)).toEqual([hurt]);
    const { grimdark } = trialLooks({ read: () => Promise.reject(new Error("not drawn")), modelUrl: () => null }, openingOnBand(1280, 800));
    for (const look of grimdark) {
      const shown = look.figureOf({ fighter: hurt, warbandTypeId: roster.warbandTypeId, figure: battle.kindOf(hurt)?.figure ?? null, look: null, fitOf: () => null });
      expect(shown?.injuries ?? [], look.id).toEqual(look.id.endsWith("old-figures") ? [] : LASTING);
    }
  });
});
