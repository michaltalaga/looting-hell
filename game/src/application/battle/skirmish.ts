import type { Board, QuarterTurns } from "../../domain/battle/board";
import { withoutPieceAt, withPiece } from "../../domain/battle/board";
import type { BattleFighter, BattleFighterId, BattleSide, BattleState, SideId } from "../../domain/battle/battleState";
import { findBattleFighter, isStanding } from "../../domain/battle/battleState";
import type { BattleFlow } from "../../domain/battle/ports/battleFlow";
import type { BattleRules } from "../../domain/battle/ports/battleRules";
import type { SpaceFactory } from "../../domain/battle/ports/battleSpace";
import type { BoardGenerator } from "../../domain/battle/ports/boardMaking";
import type { SideController } from "../../domain/battle/ports/sideController";
import type { Point } from "../../domain/battle/point";
import type { BattlefieldContent, PropDefinition, TerrainType } from "../../domain/model/battlefield";
import type { FighterLook, PartDefinition } from "../../domain/model/look";
import type { StatDefinition, Stats } from "../../domain/model/stats";
import type { RecruitType, WarbandType } from "../../domain/model/warband";
import type { EventBus, Unsubscribe } from "../../domain/ports/eventBus";
import type { RandomSource } from "../../domain/ports/randomSource";
import type { BattleContext } from "./battleCommands";
import type { BattleSessionEvent } from "./battleSession";
import { BattleSession } from "./battleSession";
import { deploymentSpot, formationSpot } from "./deployment";
import { FixedStep } from "./fixedStep";
import { PlayerController } from "./playerController";
import type { Commander, SkirmishIntent } from "./skirmishIntent";
import type { SkirmishSetup } from "./skirmishSetup";
import { describeBattleRefusal, skirmishModel } from "./skirmishModel";
import type { SkirmishView } from "./skirmishView";

/** The two sides of a skirmish, in the order they set up: south, near the camera at first, then north. */
const SIDE_IDS: readonly SideId[] = ["south", "north"];
/** Seconds of real time between redraws of the screen's panels while the battle runs. */
const PANEL_REFRESH_SECONDS = 0.25;
const SEED_RANGE = 4_294_967_296;

export interface SkirmishContent extends BattlefieldContent {
  readonly warbandTypes: readonly WarbandType[];
  /** The ruleset's stats, which the fighter cards show. */
  readonly stats: readonly StatDefinition[];
  /** The parts fighters' looks name. */
  readonly parts: readonly PartDefinition[];
}

/** What a skirmish is made from: content, the providers a battle runs on, and who plays the computer. */
export interface SkirmishDeps {
  readonly content: SkirmishContent;
  readonly generator: BoardGenerator;
  readonly spaceFor: SpaceFactory;
  readonly flow: BattleFlow;
  readonly rules: BattleRules;
  readonly bus: EventBus<BattleSessionEvent>;
  /** The battle's dice, which also choose each new board's seed. */
  readonly random: RandomSource;
  /** Dice for making a board from its seed, so the same seed gives the same board. */
  readonly randomFor: (seed: number) => RandomSource;
  /** Makes the computer player for a side. */
  readonly computer: () => SideController;
  readonly view: SkirmishView;
}

/**
 * A free-for-all battle to try fighters and boards: choose a terrain, set fighters of two warbands
 * down, and fight, each side commanded by a player on this screen or by the computer.
 */
export class Skirmish {
  private readonly deps: SkirmishDeps;
  private readonly clock = new FixedStep();
  private readonly commanders = new Map<SideId, Commander>([
    ["south", "player"],
    ["north", "computer"],
  ]);
  private readonly controllers = new Map<SideId, SideController>();
  private readonly warbandOf = new Map<SideId, string>();
  private terrainId: string;
  private seed: number;
  private session!: BattleSession;
  private chosen: ReadonlySet<BattleFighterId> = new Set();
  private paused = true;
  private bombArmed = false;
  private notice: string | null = null;
  private sinceRedraw = 0;
  private dirty = true;

  constructor(deps: SkirmishDeps) {
    this.deps = deps;
    const [firstTerrain] = deps.content.terrains;
    const [firstType, secondType] = deps.content.warbandTypes;
    if (!firstTerrain || !firstType) throw new Error("A skirmish needs a terrain type and a warband type");
    this.terrainId = firstTerrain.id;
    this.warbandOf.set("south", firstType.id);
    this.warbandOf.set("north", (secondType ?? firstType).id);
    this.seed = this.newSeed();
    this.rebuild();
  }

  get state(): BattleState {
    return this.session.state;
  }

  get selection(): ReadonlySet<BattleFighterId> {
    return this.chosen;
  }

  get props(): readonly PropDefinition[] {
    return this.deps.content.props;
  }

  get parts(): readonly PartDefinition[] {
    return this.deps.content.parts;
  }

  get stats(): readonly StatDefinition[] {
    return this.deps.content.stats;
  }

  /** The warband type a side fields now. */
  sideWarband(sideId: SideId): WarbandType {
    return this.warbandType(sideId);
  }

  /** How a fighter on the board looks: its kind's look in its side's warband. */
  lookOf(fighter: BattleFighter): FighterLook | null {
    const side = this.state.sides.find((candidate) => candidate.id === fighter.sideId);
    const type = this.deps.content.warbandTypes.find((candidate) => candidate.id === side?.warbandTypeId);
    return type?.recruits.find((recruit) => recruit.id === fighter.recruitId)?.look ?? null;
  }

  /** Where a side stands in the order of sides, which the view colours them by. */
  sideIndex(sideId: SideId): number {
    return SIDE_IDS.indexOf(sideId);
  }

  /** Hears everything the battle announces, until unsubscribed: the board shows blows landing and bombs going off. */
  listen(listener: (event: BattleSessionEvent) => void): Unsubscribe {
    return this.deps.bus.subscribe(listener);
  }

  start(): Unsubscribe {
    const stop = this.deps.bus.subscribe((event) => {
      this.dirty = true;
      // A bomb is the player's, whichever side it hurts.
      if (event.type === "battleRefused" && (!("sideId" in event.command) || this.commanders.get(event.command.sideId) === "player")) this.notice = describeBattleRefusal(event.refusal);
      if (event.type === "fighterDown") this.unchoose([event.fighterId]);
    });
    this.redraw();
    return stop;
  }

  /** Sets the skirmish up as a link asks for, the way a player would: board, warbands, then fighters of each kind in turn. */
  setUp(setup: SkirmishSetup): void {
    if (setup.terrainId) this.handle({ type: "chooseTerrain", terrainId: setup.terrainId });
    for (const [sideId, warbandTypeId] of setup.warbands) this.handle({ type: "chooseWarband", sideId, warbandTypeId });
    for (const [index, sideId] of SIDE_IDS.entries()) {
      const recruits = this.warbandType(sideId).recruits;
      const count = Math.ceil((setup.fighters - index) / SIDE_IDS.length);
      for (let n = 0; n < count && recruits.length > 0; n += 1) this.addFighter(sideId, (recruits[n % recruits.length] as RecruitType).id);
    }
    this.redraw();
  }

  handle(intent: SkirmishIntent): void {
    this.notice = null;
    switch (intent.type) {
      case "chooseTerrain":
        this.terrainId = intent.terrainId;
        this.seed = this.newSeed();
        this.rebuild();
        break;
      case "newBoard":
        this.seed = this.newSeed();
        this.rebuild();
        break;
      case "chooseWarband":
        this.warbandOf.set(intent.sideId, intent.warbandTypeId);
        this.rebuild();
        break;
      case "addFighter":
        this.addFighter(intent.sideId, intent.recruitId);
        break;
      case "clearSide":
        this.unchoose(this.state.fighters.filter((fighter) => fighter.sideId === intent.sideId).map((fighter) => fighter.id));
        this.session.dispatch({ type: "clearSide", sideId: intent.sideId });
        break;
      case "setCommander":
        this.commanders.set(intent.sideId, intent.commander);
        this.controllers.set(intent.sideId, this.controllerFor(intent.sideId));
        this.unchoose(this.state.fighters.filter((fighter) => fighter.sideId === intent.sideId).map((fighter) => fighter.id));
        break;
      case "selectSide":
        if (this.commanders.get(intent.sideId) === "player") this.chosen = new Set(this.state.fighters.filter((fighter) => fighter.sideId === intent.sideId && isStanding(fighter)).map((fighter) => fighter.id));
        break;
      case "deselect":
        this.chosen = new Set();
        break;
      case "pointAtGround":
        if (this.bombArmed) this.session.dispatch({ type: "bomb", at: intent.at });
        else this.moveChosen(intent.at);
        break;
      case "pointAtFighter":
        this.pointAtFighter(intent.fighterId, intent.add);
        break;
      case "togglePause":
        this.paused = !this.paused;
        break;
      case "armBomb":
        this.bombArmed = !this.bombArmed;
        break;
      case "placeFighterAt":
        this.session.dispatch({ type: "place", sideId: intent.sideId, recruitId: intent.recruitId, at: intent.at });
        break;
      case "placePropAt":
        this.placeProp(intent.propId, intent.at, intent.turn);
        break;
      case "removePropAt":
        this.reshape(withoutPieceAt(this.state.board, intent.at));
        break;
      case "setStats":
        this.setStats(intent.fighterId, intent.stats);
        break;
    }
    this.consult();
    this.redraw();
  }

  /** Moves the battle on by the time since the last frame, while it isn't paused. */
  frame(realSeconds: number): void {
    this.consult();
    if (!this.paused) {
      this.clock.run(realSeconds, (seconds) => {
        this.session.advance(seconds);
        this.consult();
      });
      this.sinceRedraw += realSeconds;
    }
    // While the battle runs, fighters' doings change all the time: the panels catch up a few times a second.
    if (this.dirty && (this.paused || this.sinceRedraw >= PANEL_REFRESH_SECONDS)) this.redraw();
  }

  private consult(): void {
    this.session.consult((sideId) => this.controllers.get(sideId));
  }

  private redraw(): void {
    this.sinceRedraw = 0;
    this.dirty = false;
    this.deps.view.show(skirmishModel({
      content: this.deps.content,
      terrainId: this.terrainId,
      state: this.state,
      commanders: this.commanders,
      chosen: this.chosen,
      paused: this.paused,
      bombArmed: this.bombArmed,
      notice: this.notice,
    }));
  }

  private placeProp(propId: string, at: Point, turn: QuarterTurns): void {
    const prop = this.deps.content.props.find((candidate) => candidate.id === propId);
    if (prop) this.reshape(withPiece(this.state.board, prop, at, turn));
  }

  private setStats(fighterId: BattleFighterId, stats: Stats): void {
    const fighter = findBattleFighter(this.state, fighterId);
    if (fighter) this.session.dispatch({ type: "setStats", sideId: fighter.sideId, fighterId, stats });
  }

  private addFighter(sideId: SideId, recruitId: string): void {
    const index = SIDE_IDS.indexOf(sideId);
    const area = this.state.board.deployment[index];
    if (!area) return;
    const fielded = this.state.fighters.filter((fighter) => fighter.sideId === sideId).length;
    this.session.dispatch({ type: "place", sideId, recruitId, at: deploymentSpot(area, fielded) });
  }

  private pointAtFighter(fighterId: BattleFighterId, add: boolean): void {
    const fighter = findBattleFighter(this.state, fighterId);
    if (!fighter || !isStanding(fighter)) return;
    if (this.bombArmed) {
      this.session.dispatch({ type: "bomb", at: fighter.at });
      return;
    }
    const chosen = this.chosenFighters();
    if (chosen.length > 0 && chosen.every((one) => one.sideId !== fighter.sideId)) {
      for (const one of chosen) this.playerOf(one.sideId)?.give(one.id, { type: "attack", targetId: fighter.id });
      return;
    }
    if (this.commanders.get(fighter.sideId) !== "player") return;
    const others = add ? [...this.chosen].filter((id) => findBattleFighter(this.state, id)?.sideId === fighter.sideId) : [];
    this.chosen = add && this.chosen.has(fighter.id) ? new Set(others.filter((id) => id !== fighter.id)) : new Set([...others, fighter.id]);
  }

  private moveChosen(at: Point): void {
    const chosen = this.chosenFighters();
    for (const [index, one] of chosen.entries()) this.playerOf(one.sideId)?.give(one.id, { type: "moveTo", to: formationSpot(at, index, chosen.length) });
  }

  private chosenFighters(): BattleFighter[] {
    return this.state.fighters.filter((fighter) => this.chosen.has(fighter.id) && isStanding(fighter));
  }

  private unchoose(ids: readonly BattleFighterId[]): void {
    if (ids.some((id) => this.chosen.has(id))) this.chosen = new Set([...this.chosen].filter((id) => !ids.includes(id)));
  }

  private playerOf(sideId: SideId): PlayerController | null {
    const controller = this.controllers.get(sideId);
    return controller instanceof PlayerController ? controller : null;
  }

  private controllerFor(sideId: SideId): SideController {
    return this.commanders.get(sideId) === "computer" ? this.deps.computer() : new PlayerController();
  }

  private newSeed(): number {
    return Math.floor(this.deps.random.next() * SEED_RANGE);
  }

  /** Goes on with the battle as it stands on a changed board, its space made anew for it. */
  private reshape(board: Board): void {
    if (board === this.state.board) return;
    this.session = new BattleSession(this.contextFor(board), this.deps.bus, { ...this.state, board });
    this.dirty = true;
  }

  private contextFor(board: Board): BattleContext {
    return { flow: this.deps.flow, rules: this.deps.rules, space: this.deps.spaceFor(board), random: this.deps.random, warbandTypes: this.deps.content.warbandTypes };
  }

  /** Starts a battle on a fresh board made from the chosen terrain and seed, setting the fighters of the battle before up again. */
  private rebuild(): void {
    const terrain = this.terrain();
    const board = this.deps.generator.generate(terrain, this.deps.content.props, this.deps.randomFor(this.seed));
    const context = this.contextFor(board);
    const sides: BattleSide[] = SIDE_IDS.map((id) => {
      const type = this.warbandType(id);
      return { id, name: type.name, warbandTypeId: type.id };
    });
    const before = this.session as BattleSession | undefined;
    this.session = new BattleSession(context, this.deps.bus, { board, sides, fighters: [], clock: 0, nextSerial: 1, winner: null });
    this.chosen = new Set();
    for (const sideId of SIDE_IDS) this.controllers.set(sideId, this.controllerFor(sideId));
    for (const fighter of before?.state.fighters ?? []) {
      // A side whose warband changed starts empty: its old fighters belong to another warband.
      if (before?.state.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId === this.warbandOf.get(fighter.sideId)) this.addFighter(fighter.sideId, fighter.recruitId);
    }
  }

  private terrain(): TerrainType {
    return this.deps.content.terrains.find((terrain) => terrain.id === this.terrainId) ?? (this.deps.content.terrains[0] as TerrainType);
  }

  private warbandType(sideId: SideId): WarbandType {
    const id = this.warbandOf.get(sideId);
    return this.deps.content.warbandTypes.find((type) => type.id === id) ?? (this.deps.content.warbandTypes[0] as WarbandType);
  }
}
