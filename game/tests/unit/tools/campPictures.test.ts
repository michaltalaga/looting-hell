import { describe, expect, it, vi } from "vitest";
import { campLooks } from "../../../src/composition/campLooks";
import { campPicturesAhead, everyCampPicture, isPicturedAhead } from "../../../src/composition/everyCampPicture";
import { everyPortrait } from "../../../src/composition/everyPortrait";
import { GAME_LOOKS, PUT_AWAY_LOOKS } from "../../../src/composition/gameLooks";
import { FIGURE_SETS } from "../../../src/composition/figureSets";
import { TRIAL_WEAPONS } from "../../../src/composition/theme";
import { everyWeaponIcon, weaponIconName } from "../../../src/composition/weaponIcons";
import { injured } from "../../../src/presentation/battle/injuredFigure";
import { portraitName } from "../../../src/presentation/battle/portraitName";
import { ICON_RECIPE, PORTRAIT_RECIPE, STUDIO_RECIPE } from "../../../src/presentation/camp/babylon/campStudio";
import type { Likeness } from "../../../src/presentation/camp/road/campLook";
import { CAMP_PICTURES } from "../../../src/themes/lootingHell/campPictures";
import MADE from "../../../src/themes/lootingHell/campPictures/3d/made.json";
import { PORTRAITS } from "../../../src/themes/lootingHell/portraits";
import PORTRAITS_MADE from "../../../src/themes/lootingHell/portraits/made.json";
import { WEAPON_ICONS } from "../../../src/themes/lootingHell/weaponIcons";
import ICONS_MADE from "../../../src/themes/lootingHell/weaponIcons/made.json";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { whoIsIn } from "../presentation/camp/campFixtures";
import { fingerprint } from "../../../tools/campPictures/madeFrom.ts";
import { PUBLIC } from "../support/publicFiles";

const pictures = campPicturesAhead(LOOTING_HELL);

describe("the camp's pictures made ahead", () => {
  it("has every picture a camp may show, and none that no camp shows any more", () => {
    expect([...CAMP_PICTURES.keys()].sort()).toEqual(pictures.map(({ name }) => name).sort());
  });

  it("shows the models as they are now: after changing one, run npm run bake:pictures", () => {
    const outOfDate = pictures.filter(({ name, models, posed }) => (MADE as Readonly<Record<string, string>>)[name] !== fingerprint({ models, posed, recipe: STUDIO_RECIPE }, PUBLIC));
    expect(outOfDate.map(({ name }) => name)).toEqual([]);
  });

  it("are of the looks that show them alone, as pixel art takes its own as they are needed", () => {
    expect(GAME_LOOKS.filter(isPicturedAhead)).toEqual([]);
    expect(PUT_AWAY_LOOKS.filter(isPicturedAhead)).toEqual(PUT_AWAY_LOOKS);
  });

  it("has every portrait a battle may show, none that none shows, each of its model as it is now", () => {
    const wanted = everyPortrait(LOOTING_HELL, TRIAL_BANDS);
    expect([...PORTRAITS.keys()].sort()).toEqual(wanted.map(({ name }) => name).sort());
    const outOfDate = wanted.filter(({ name, models, posed }) => (PORTRAITS_MADE as Readonly<Record<string, string>>)[name] !== fingerprint({ models, posed, recipe: PORTRAIT_RECIPE }, PUBLIC));
    expect(outOfDate.map(({ name }) => name)).toEqual([]);
  });

  it("has a portrait for every fighter type of the player's in every look of the game, whole and with an eye lost", () => {
    const kinds = [...LOOTING_HELL.warbandTypes, ...TRIAL_BANDS].flatMap(({ recruits }) => recruits);
    for (const { figures } of GAME_LOOKS) {
      for (const { figure } of kinds) {
        const drawn = figure ? FIGURE_SETS[figures](figure) : null;
        if (!drawn) continue;
        const [whole, hurt] = [portraitName(drawn), portraitName(injured(drawn, ["lost-eye", "smashed-leg"]))];
        expect(PORTRAITS.has(whole), whole).toBe(true);
        expect(PORTRAITS.has(hurt), hurt).toBe(true);
        expect(hurt).toBe(drawn.marks ? `${whole}-lost-eye` : whole);
      }
    }
  });

  it("has every weapon's icon for a battle's portraits, none that none shows, each of its model as it is now", () => {
    const wanted = everyWeaponIcon([...LOOTING_HELL.equipment, ...TRIAL_WEAPONS]);
    expect([...WEAPON_ICONS.keys()].sort()).toEqual(wanted.map(({ name }) => name).sort());
    const outOfDate = wanted.filter(({ name, models, posed }) => (ICONS_MADE as Readonly<Record<string, string>>)[name] !== fingerprint({ models, posed, recipe: ICON_RECIPE }, PUBLIC));
    expect(outOfDate.map(({ name }) => name)).toEqual([]);
  });

  it("has an icon in every look of the game for each weapon that anybody fights with, held or their own teeth", () => {
    const fighters = [...LOOTING_HELL.warbandTypes, ...TRIAL_BANDS].flatMap(({ recruits }) => recruits);
    const weapons = new Set([...LOOTING_HELL.equipment, ...TRIAL_WEAPONS].filter(({ weapon }) => weapon).map(({ id }) => id));
    const used = new Set([...fighters, ...LOOTING_HELL.foes].flatMap(({ equipment }) => equipment).filter((id) => weapons.has(id)));
    expect([...used]).toEqual(expect.arrayContaining(["cleaver", "jaws", "maw"]));
    for (const { figures } of GAME_LOOKS) {
      for (const id of used) expect(WEAPON_ICONS.has(weaponIconName(figures, id) ?? ""), `${figures} ${id}`).toBe(true);
      expect(weaponIconName(figures, "bare-fists")).toBeNull();
    }
  });

  it("is made again when a model, the way a fighter holds things or the studio changes", () => {
    const now = { models: ["models/camp/bench.glb"], posed: "[]", recipe: 1 };
    const print = fingerprint(now, PUBLIC);
    expect(fingerprint({ ...now }, PUBLIC)).toBe(print);
    for (const change of [{ models: ["models/camp/kegs.glb"] }, { posed: "[1]" }, { recipe: 2 }]) expect(fingerprint({ ...now, ...change }, PUBLIC)).not.toBe(print);
  });

  it("asks the studio for what the picture is named for", async () => {
    const taker = { fighter: vi.fn((_look, likeness: Likeness, wounded: boolean) => Promise.resolve(`${whoIsIn(likeness)} ${wounded}`)), relic: vi.fn((_look, lootId: string) => Promise.resolve(lootId)), weapon: vi.fn((_look, equipmentId: string) => Promise.resolve(equipmentId)), turned: () => Promise.resolve(), rest: () => undefined };
    const every = everyCampPicture(LOOTING_HELL, campLooks());
    const take = (name: string) => every.find((picture) => picture.name === name)?.take(taker);
    expect(await take("trial/dressed/sculpted/hag")).toBe("hag false");
    expect(await take("trial/dressed/sculpted/rioter-wounded")).toBe("rioter true");
    // The camp has no card of somebody who isn't of the band, so there is no picture of them.
    expect(take("trial/dressed/sculpted/undertaker")).toBeUndefined();
    expect(await take("camp/toe-reliquary")).toBe("toe-of-st-servatius");
    expect(await take("trial/dressed/sculpted/held/ladle")).toBe("ladle");
  });
});
