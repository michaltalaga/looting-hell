import type { BattleFighter, BattleFighterId, BattleState } from "../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../domain/battle/battleState";
import type { Blow } from "../../domain/battle/blow";
import { letGoAt } from "../../domain/battle/blow";
import type { Board } from "../../domain/battle/board";
import type { Gait } from "../../domain/battle/pace";
import type { Point } from "../../domain/battle/point";
import { metresBetween } from "../../domain/battle/point";
import type { TacticalSessionEvent } from "../../domain/battle/tacticalEvents";
import type { PropDefinition, TerrainType } from "../../domain/model/battlefield";
import type { EquipmentDefinition } from "../../domain/model/equipment";
import type { FighterKind } from "../../domain/model/fighterKind";
import type { Soundscape, SoundTheme, WeaponSounds } from "../../domain/model/sound";
import type { TacticalBattle } from "../battle/tactics/tacticalBattle";
import type { SoundPlayer } from "../view/soundPlayer";

/** Metres a fighter gets between two footsteps. */
const STRIDES: Readonly<Record<Gait, number>> = { walking: 0.75, running: 1.5 };
/** Seconds before a blow lands that its weapon is heard cutting the air. */
const SWING_LEAD = 0.2;
/** Seconds from a blow to the cry it draws, and to the body hitting the ground. */
const CRY_AFTER = 0.08;
const FALL_AFTER = 0.55;
/** And to whoever it sent back running into something. */
const CRASH_AFTER = 0.2;
/** And to what they had on their back landing beside them. */
const DROP_AFTER = 0.7;
/** And from a small door flying open to its falling shut behind whoever comes out. */
const SHUT_AFTER = 1.3;
/** And to the shout of those who heard it, once both are over. */
const SHOUT_AFTER = 0.9;
/** Fires on a board that sound as loud together as fires can; fewer are quieter. */
const MANY_FIRES = 6;

/** The battle that is heard. */
export interface HeardBattle {
  readonly battle: Pick<TacticalBattle, "listen" | "shown" | "sideId"> & { kindOf(fighter: BattleFighter): FighterKind | null };
  readonly terrain: TerrainType;
  readonly props: readonly PropDefinition[];
  readonly equipment: readonly EquipmentDefinition[];
}

/** What is heard of a battle once it can be played: its surroundings, each blow, cry and fall, and the footsteps of the fighters in sight. */
export class BattleSounds {
  private readonly player: SoundPlayer;
  private readonly theme: SoundTheme;
  private readonly heard: HeardBattle;
  /** Where each fighter on the move was last, and how far it has walked since its last footstep. */
  private readonly walks = new Map<BattleFighterId, { readonly at: Point; readonly since: number }>();

  constructor(player: SoundPlayer, theme: SoundTheme, heard: HeardBattle) {
    this.player = player;
    this.theme = theme;
    this.heard = heard;
  }

  /** The player comes onto the battlefield, where the camp's music ends. Returns what ends it: whatever music was begun meanwhile and the surroundings stop. */
  start(): () => void {
    const { battle, terrain, props } = this.heard;
    this.player.music([]);
    this.player.surround(surroundingsOf(this.theme, terrain, battle.shown.board, props));
    this.player.prepare(["order", "round-drum", "war-cry", "far-shout", "parchment", "refusal", "fall", "relic-lands", "stamp", this.theme.steps[terrain.soil]]);
    const stopListening = battle.listen((event) => this.hear(event));
    return () => {
      stopListening();
      this.player.music([]);
      this.player.surround(null);
    };
  }

  /** One frame of the battle as the player sees it: fighters going their ways there are heard. */
  follow({ board, fighters }: BattleState): void {
    for (const { id, at, activity } of fighters) {
      if (activity !== "walking" && activity !== "running") {
        this.walks.delete(id);
        continue;
      }
      const stride = STRIDES[activity];
      const last = this.walks.get(id) ?? { at, since: stride / 2 };
      const walked = last.since + metresBetween(last.at, at);
      if (walked >= stride) this.player.play(this.theme.steps[board.soil]);
      this.walks.set(id, { at, since: walked % stride });
    }
  }

  private hear(event: TacticalSessionEvent): void {
    switch (event.type) {
      case "sent":
        this.player.play("order");
        break;
      case "fightBegan":
        this.player.play("war-cry");
        break;
      // They come up as if to fight; then all is quiet but for the paper.
      case "permitAsked":
        this.player.play("war-cry");
        this.player.play("round-drum");
        break;
      case "permitHanded":
        this.player.music([]);
        this.player.play("parchment");
        break;
      case "permitAccepted":
        this.player.play("stamp");
        this.player.music(this.theme.music.battle);
        break;
      case "heard":
        // Whoever heard the blow calls the others of the group from where they are.
        this.player.play("far-shout", { after: SHOUT_AFTER });
        break;
      case "fightEnded":
        // A note is put up that says so.
        this.player.play("parchment");
        break;
      // The same beat warns of an enemy who has come in sight.
      case "sighted":
      case "roundStarted":
        this.player.play("round-drum");
        break;
      case "tacticalRefused":
        this.player.play("refusal");
        break;
      case "activated":
        if (this.fighter(event.fighterId)?.sideId === this.heard.battle.sideId) this.player.play("click");
        break;
      case "swung":
        this.swing(this.weapon(event.weaponId), this.fighter(event.attackerId)?.blow);
        break;
      case "called":
        this.player.play(this.weapon(event.weaponId).asked ?? this.weapon(event.weaponId).hit);
        break;
      case "knockedBack":
        if (event.into === undefined) break;
        this.player.play("fall", { after: CRASH_AFTER });
        if (event.into !== null) this.cry(event.into, CRASH_AFTER);
        break;
      case "hurt":
        // Whoever ran into something cries out at the blow already.
        if (event.how === "bleeding") this.cry(event.fighterId);
        break;
      case "prizeTaken":
        this.player.play("relic-lands");
        break;
      case "prizeDropped":
        this.player.play("relic-lands", { after: DROP_AFTER });
        break;
      case "doorOpened":
        this.player.play("door-opens");
        break;
      case "doorClosed":
        this.player.play("door-shuts");
        break;
      case "battered":
        this.player.play(this.weapon(event.weaponId).hit);
        this.player.play("gate-struck");
        break;
      case "cameOut":
        this.player.play("door-opens");
        this.player.play("door-shuts", { after: SHUT_AFTER });
        break;
      case "brokenDown":
        this.player.play("gate-falls");
        break;
      case "wentBack":
        // From the end of a battle too, whose music is another.
        this.player.music(this.theme.music.battle);
        break;
      case "struck":
        this.land(this.weapon(event.weaponId), event);
        break;
      default:
    }
  }

  /** What is heard on the way to the blow: the weapon cutting the air, or the shot. */
  private swing({ swing, fires }: WeaponSounds, blow: Blow | null | undefined): void {
    if (!blow) return;
    if (swing) this.player.play(swing, { after: Math.max(0, blow.landsAt - blow.swungAt - SWING_LEAD) });
    if (fires) this.player.play(fires, { after: letGoAt(blow) - blow.swungAt });
  }

  private land({ hit, miss, asked }: WeaponSounds, { attackerId, defenderId, result }: Extract<TacticalSessionEvent, { type: "struck" }>): void {
    if (result !== "wounded") {
      if (miss) this.player.play(miss);
      return;
    }
    const isAsked = this.fighter(attackerId)?.blow?.traitId !== undefined;
    this.player.play(isAsked && asked ? asked : hit);
    this.cry(defenderId);
  }

  /** Whoever is hurt cries out, and falls if it was too much for them. */
  private cry(id: BattleFighterId, after = 0): void {
    const hurt = this.fighter(id);
    if (!hurt) return;
    const voice = this.theme.voiceOf(this.heard.battle.kindOf(hurt)?.figure ?? null);
    this.player.play(isStanding(hurt) ? voice.hurt : voice.dies, { after: after + CRY_AFTER });
    if (!isStanding(hurt)) this.player.play("fall", { after: after + FALL_AFTER });
  }

  private weapon(id: string): WeaponSounds {
    const { weapons, usualWeapon } = this.theme;
    const kind = this.heard.equipment.find((item) => item.id === id)?.sound ?? usualWeapon;
    return (weapons[kind] ?? weapons[usualWeapon]) as WeaponSounds;
  }

  private fighter(id: BattleFighterId): BattleFighter | undefined {
    return findBattleFighter(this.heard.battle.shown, id);
  }
}

/** What is heard on a battlefield all the time: what its kind of place sounds like, and what runs, boils and burns on it. */
export function surroundingsOf(theme: SoundTheme, terrain: TerrainType, board: Board, props: readonly PropDefinition[]): Soundscape {
  const { places, usualPlace, scenery } = theme;
  const place = (places[terrain.sound ?? usualPlace] ?? places[usualPlace]) as Soundscape;
  const standing = new Map(props.map((prop) => [prop.id, prop]));
  const pieces = board.pieces.flatMap(({ propId }) => standing.get(propId) ?? []);
  const liquids = pieces.flatMap(({ liquids: held = [] }) => held);
  const fires = pieces.reduce((sum, { fires: burning = [] }) => sum + burning.length, 0);
  return {
    ...place,
    beds: {
      ...place.beds,
      ...(liquids.some(({ form }) => form === "stream") ? { [scenery.running]: 1 } : {}),
      ...(liquids.some(({ boils }) => boils) ? { [scenery.boiling]: 1 } : {}),
      ...(fires > 0 ? { [scenery.burning]: Math.min(1, fires / MANY_FIRES) } : {}),
    },
  };
}
