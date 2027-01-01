import { describe, expect, it } from "vitest";
import { BattleSounds, surroundingsOf } from "../../../../src/application/sound/battleSounds";
import type { HeardBattle } from "../../../../src/application/sound/battleSounds";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { StrikeTiming } from "../../../../src/domain/battle/blow";
import { swinging } from "../../../../src/domain/battle/blow";
import type { Gait } from "../../../../src/domain/battle/pace";
import type { TacticalSessionEvent } from "../../../../src/domain/battle/tacticalEvents";
import type { PropDefinition, TerrainType } from "../../../../src/domain/model/battlefield";
import type { EquipmentDefinition } from "../../../../src/domain/model/equipment";
import type { Missile } from "../../../../src/domain/model/missile";
import { LOOTING_HELL_SOUNDS } from "../../../../src/themes/lootingHell/sounds";
import { BLADE, battleOf, boardOf, fighterOf } from "../../support/battleFixtures";
import { RecordingPlayer } from "../../support/recordingPlayer";

const LANDS_AFTER = 0.6;
const BY_HAND: StrikeTiming = { landsAfter: LANDS_AFTER, endsAfter: 1 };
const shotOf = (missile: Missile): StrikeTiming => ({ landsAfter: 1.5, endsAfter: 2, shot: { missile, leavesAfter: 0.9 } });
const PLAYER = "south";
const RIVAL = "north";
const EQUIPMENT = [{ id: "cleaver", sound: "blade" }, { id: "arquebus", sound: "gun" }, { id: "bow", sound: "bow" }, { id: "pan", sound: "pan" }, { id: "handbell", sound: "bell" }, { id: "stick" }, { id: "relic", sound: "a sound nobody made" }] as unknown as readonly EquipmentDefinition[];
const TERRAIN = { id: "plain", soil: "grass", sound: "country" } as unknown as TerrainType;
const { weapons, places, usualPlace, scenery } = LOOTING_HELL_SOUNDS;

function setUp({ figure = null as string | null } = {}) {
  const player = new RecordingPlayer();
  let fighters: readonly BattleFighter[] = [fighterOf("meg", PLAYER, { at: { x: 5, z: 5 } }), fighterOf("guard", RIVAL, { at: { x: 5, z: 7 } })];
  const listeners = new Set<(event: TacticalSessionEvent) => void>();
  const battle: HeardBattle["battle"] = {
    sideId: PLAYER,
    get shown() {
      return battleOf(fighters);
    },
    kindOf: () => (figure ? { figure } : null) as never,
    listen(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const sounds = new BattleSounds(player, LOOTING_HELL_SOUNDS, { battle, terrain: TERRAIN, props: [], equipment: EQUIPMENT });
  const tell = (event: TacticalSessionEvent) => listeners.forEach((listener) => listener(event));
  return {
    player,
    sounds,
    change: (id: string, more: Partial<BattleFighter>) => void (fighters = fighters.map((fighter) => (fighter.id === id ? { ...fighter, ...more } : fighter))),
    follow: () => sounds.follow(battle.shown),
    tell,
    /** Meg starts a strike at the guard. */
    swing: (weaponId: string, strike: StrikeTiming) => {
      const [meg, guard, ...rest] = fighters;
      fighters = [swinging(meg!, guard!, BLADE, 0, strike), guard!, ...rest];
      tell({ type: "swung", attackerId: "meg", defenderId: "guard", weaponId });
    },
  };
}
const FIGHT_BEGAN: TacticalSessionEvent = { type: "fightBegan", cause: { type: "noticed", by: "guard", whom: "meg" }, aware: ["guard"], places: [] };
const blow = (weaponId: string, result: "missed" | "wounded"): TacticalSessionEvent => ({ type: "struck", attackerId: "meg", defenderId: "guard", weaponId, result, wounds: result === "wounded" ? 2 : 0 });

describe("a battle's sounds", () => {
  it("are a blow on a shut gate, by what it was struck with, and the gate falling", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "battered", fighterId: "meg", weaponId: "pan", harm: 8 });
    expect(player.heard()).toEqual([weapons["pan"]!.hit, "gate-struck"]);
    tell({ type: "brokenDown", fighterId: "meg" });
    expect(player.heard().at(-1)).toBe("gate-falls");
  });

  it("are a door flying open for whoever comes out of it, and falling shut behind them", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "cameOut", fighterId: "guard", from: { x: 0, z: 2 }, at: { x: 0, z: 0 } });
    expect(player.heard()).toEqual(["door-opens", "door-shuts"]);
  });

  it("are those of its place until it is left, the camp's music ending, and nothing after", () => {
    const { player, sounds, tell } = setUp();
    const stop = sounds.start();
    expect(player.pieces.at(-1)?.pieces).toEqual([]);
    expect(player.places.at(-1)?.beds).toEqual(places["country"]!.beds);
    player.music(LOOTING_HELL_SOUNDS.music.battle);
    stop();
    expect(player.pieces.at(-1)?.pieces).toEqual([]);
    expect(player.places.at(-1)).toBeNull();
    tell(FIGHT_BEGAN);
    expect(player.heard()).toEqual([]);
  });

  it("go quiet as the band's permit is read, and sound as before once it is stamped", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "permitAsked", cause: { type: "noticed", by: "guard", whom: "meg" }, who: ["guard"], ways: [] });
    expect(player.heard()).toContain("war-cry");
    tell({ type: "permitHanded", by: "guard", to: "meg" });
    expect(player.pieces.at(-1)?.pieces).toEqual([]);
    expect(player.heard()).not.toContain("stamp");
    tell({ type: "permitAccepted", by: "guard", who: ["guard"], ways: [] });
    expect(player.heard()).toContain("stamp");
    expect(player.pieces.at(-1)?.pieces).toEqual(LOOTING_HELL_SOUNDS.music.battle);
  });

  it("turn from the end's music back to the battle's when it is taken back", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "battleWon", sideId: RIVAL });
    player.music(["music-defeat"], "once");
    tell({ type: "wentBack", to: 2 });
    expect(player.pieces.at(-1)?.pieces).toEqual(LOOTING_HELL_SOUNDS.music.battle);
  });

  it("have a weapon cut the air just before its blow lands, then hit and draw a cry", () => {
    const { player, sounds, tell, swing: strike } = setUp();
    sounds.start();
    strike("cleaver", BY_HAND);
    const [swing] = player.played.splice(0);
    expect(swing).toMatchObject({ sound: weapons["blade"]!.swing });
    expect(swing!.after).toBeGreaterThan(0);
    expect(swing!.after).toBeLessThan(LANDS_AFTER);
    tell(blow("cleaver", "wounded"));
    expect(player.heard()).toEqual([weapons["blade"]!.hit, "man-hurt"]);
  });

  it.each([["arquebus", "gun", "ball"], ["bow", "bow", "arrow"]] as const)("have a %s let go as its shot leaves, whatever it hits, and no wound no cry", (weapon, sound, missile) => {
    const { player, sounds, tell, swing } = setUp();
    sounds.start();
    swing(weapon, shotOf(missile));
    expect(player.played.splice(0)).toMatchObject([{ sound: weapons[sound]!.fires, after: 0.9 }]);
    tell(blow(weapon, "missed"));
    expect(player.heard()).toEqual([weapons[sound]!.miss]);
    tell(blow(weapon, "wounded"));
    expect(player.heard()).toEqual([weapons[sound]!.hit, "man-hurt"]);
  });

  it("have a blow asked for ring out in its weapon's own way, where it hits, and a plain one not", () => {
    const { player, sounds, tell, change } = setUp();
    sounds.start();
    const [meg, guard] = [fighterOf("meg", PLAYER), fighterOf("guard", RIVAL)];
    change("meg", swinging(meg, guard, { id: "pan" }, 0, BY_HAND, "boing"));
    tell(blow("pan", "wounded"));
    expect(player.heard()).toEqual([weapons["pan"]!.asked, "man-hurt"]);
    tell(blow("pan", "missed"));
    expect(player.heard()).toEqual([weapons["pan"]!.miss]);
    change("meg", { blow: swinging(meg, guard, { id: "pan" }, 0, BY_HAND).blow });
    tell(blow("pan", "wounded"));
    expect(player.heard()).toEqual([weapons["pan"]!.hit, "man-hurt"]);
  });

  it("have a bell heard as it is rung, whoever runs into something fall against it, with a cry from who was in the way, and somebody bleeding cry out", () => {
    const { player, sounds, tell, change } = setUp();
    sounds.start();
    tell({ type: "called", fighterId: "meg", weaponId: "handbell", trait: "ring" });
    expect(player.heard()).toEqual([weapons["bell"]!.asked]);
    const sentBack = { type: "knockedBack", fighterId: "guard", by: "meg", to: { x: 5, z: 9 } } as const;
    tell(sentBack);
    expect(player.heard()).toEqual([]);
    tell({ ...sentBack, into: null });
    expect(player.heard()).toEqual(["fall"]);
    tell({ ...sentBack, into: "meg" });
    expect(player.heard()).toEqual(["fall", "man-hurt"]);
    tell({ type: "hurt", fighterId: "guard", by: "meg", wounds: 5, how: "crashed" });
    expect(player.heard()).toEqual([]);
    change("guard", { activity: "down", woundsLeft: 0 });
    tell({ type: "hurt", fighterId: "guard", by: "meg", wounds: 2, how: "bleeding" });
    expect(player.heard()).toEqual(["man-dies", "fall"]);
  });

  it("give a weapon that names no sound, or one there isn't, the usual one", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    for (const weapon of ["stick", "relic", "a weapon since deleted"]) {
      tell(blow(weapon, "wounded"));
      expect(player.heard()[0], weapon).toBe(weapons[LOOTING_HELL_SOUNDS.usualWeapon]!.hit);
    }
  });

  it("have the one it kills cry out for the last time, in the voice of its kind, and fall", () => {
    const { player, sounds, tell, change } = setUp({ figure: "hellhound" });
    sounds.start();
    change("guard", { activity: "down", woundsLeft: 0 });
    tell(blow("cleaver", "wounded"));
    expect(player.played.map(({ sound }) => sound)).toEqual([weapons["blade"]!.hit, "hound-dies", "fall"]);
    expect(player.played.map(({ after }) => after)).toEqual([...player.played.map(({ after }) => after)].sort((a, b) => a - b));
  });

  it("answer the player's own moves, not whom the enemy picks", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "activated", fighterId: "guard" });
    expect(player.heard()).toEqual([]);
    tell({ type: "activated", fighterId: "meg" });
    tell({ type: "sent", ways: [{ fighterId: "meg", route: [{ x: 1, z: 1 }] }], targetId: null });
    tell({ type: "sighted", by: "meg", whom: ["guard"], ways: [] });
    tell(FIGHT_BEGAN);
    tell({ type: "roundStarted", round: 2, sideId: "south" });
    tell({ type: "tacticalRefused", refusal: "notYourTurn" as never });
    tell({ type: "fightEnded" });
    expect(player.heard()).toEqual(["click", "order", "round-drum", "war-cry", "round-drum", "refusal", "parchment"]);
  });

  it("have those who heard a blow shout from afar, once the cry it drew is over", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell(blow("cleaver", "wounded"));
    tell({ type: "heard", by: "guard", whom: "meg", who: ["guard"], from: { x: 0, z: 0 } });
    const [cry, shout] = player.played.slice(-2);
    expect(shout!.sound).toBe("far-shout");
    expect(shout!.after).toBeGreaterThan(cry!.after ?? 0);
  });

  it("have what a band came for heard as it is taken up, and as it lands once whoever had it is down", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "prizeTaken", fighterId: "meg" });
    tell({ type: "prizeDropped", fighterId: "meg", at: { x: 0, z: 0 } });
    const [taken, dropped] = player.played;
    expect(taken!.sound).toBe(dropped!.sound);
    expect(dropped!.after).toBeGreaterThan(taken!.after ?? 0);
  });

  it("have a door heard as it opens and as it shuts, whoever does it", () => {
    const { player, sounds, tell } = setUp();
    sounds.start();
    tell({ type: "doorOpened", doorId: "a door", by: "guard" });
    tell({ type: "doorClosed", doorId: "a door", by: "meg" });
    expect(player.heard()).toEqual(["door-opens", "door-shuts"]);
  });

  it("have a footstep every stride a fighter walks or runs, on the ground it goes on, and none while it stands", () => {
    const { player, change, follow } = setUp();
    follow();
    expect(player.heard()).toEqual([]);
    const FRAMES = 60;
    const METRES = 6;
    const stepsOf = (gait: Gait) => {
      for (let frame = 0; frame <= FRAMES; frame++) {
        change("meg", { activity: gait, at: { x: 5 + (METRES * frame) / FRAMES, z: 5 } });
        follow();
      }
      change("meg", { activity: "idle" });
      follow();
      return player.heard();
    };
    const steps = stepsOf("walking");
    expect(new Set(steps)).toEqual(new Set([LOOTING_HELL_SOUNDS.steps[boardOf().soil]]));
    expect(steps.length).toBeGreaterThanOrEqual(METRES);
    expect(steps.length).toBeLessThanOrEqual(METRES * 2);
    const running = stepsOf("running");
    expect(running.length).toBeGreaterThan(0);
    expect(running.length, "a run's steps are longer").toBeLessThan(steps.length);
    change("meg", { at: { x: 30, z: 30 } });
    follow();
    expect(player.heard(), "set down somewhere else, it walked nowhere").toEqual([]);
  });
});

describe("what is always heard on a battlefield", () => {
  const props = [
    { id: "river", liquids: [{ form: "stream" }] },
    { id: "vat", liquids: [{ form: "pool", boils: true }], fires: [{}] },
    { id: "brazier", fires: [{}] },
    { id: "puddle", liquids: [{ form: "pool" }] },
    { id: "rock" },
  ] as unknown as readonly PropDefinition[];
  const heardWith = (...ids: readonly string[]) => surroundingsOf(LOOTING_HELL_SOUNDS, TERRAIN, boardOf({ pieces: ids.map((propId) => ({ propId, at: { x: 0, z: 0 }, turn: 0 as const })) }), props).beds;

  it("is a river that runs, a cauldron that boils and fires, the louder the more there are", () => {
    expect(heardWith("rock", "puddle", "a prop since deleted")).toEqual(places["country"]!.beds);
    expect(heardWith("river")).toHaveProperty(scenery.running);
    const one = heardWith("brazier")[scenery.burning]!;
    const many = heardWith("vat", ...Array.from({ length: 20 }, () => "brazier"));
    expect(many).toHaveProperty(scenery.boiling);
    expect(many[scenery.burning]).toBeGreaterThan(one);
    expect(many[scenery.burning]).toBeLessThanOrEqual(1);
  });

  it("is the usual place's where a battlefield names none, or one there isn't", () => {
    const { sound: _, ...unnamed } = TERRAIN;
    for (const terrain of [unnamed, { ...TERRAIN, sound: "the moon" }]) expect(surroundingsOf(LOOTING_HELL_SOUNDS, terrain, boardOf(), []).name).toBe(places[usualPlace]!.name);
  });
});
