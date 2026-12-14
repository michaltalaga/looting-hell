// Two warbands skirmishing in the street: some patrol, some take cover, some
// shoot. Tap a fighter to select it, tap the ground to move it.
//
// This is battle behaviour only. How fighters look and animate is up to the
// FighterRenderer it is given (see crowd/ for the Babylon provider).

import { Color3, type Mesh, MeshBuilder, type Scene, StandardMaterial, Vector3 } from "@babylonjs/core";
import type { Atmosphere } from "./atmosphere";
import { Effects } from "./effects";
import type { FighterPose, FighterRenderer, FighterVisual } from "./fighterView";
import { makeRng } from "./noise";

const WALK_SPEED = 1.45;
const RUN_SPEED = 3.7;
/** Moves longer than this are run, shorter ones walked. */
const RUN_DISTANCE = 4;
const MOVE_RANGE = 6;
const TURN_RATE = 10;
const AIM_TURN_RATE = 6;
const SHOOT_RANGE = 32;
const ARRIVE_DISTANCE = 0.06;
const MARKER_LIFE = 1.2;
/** The street's walkable area. */
const STREET_HALF_LENGTH = 21.5;
const STREET_HALF_WIDTH = 8.5;
/** Which end of the street each team starts at (-1 west, +1 east). */
const TEAM_HOME = [-1, 1];
/** Starting formation: rows across the street, counted from the middle outward. */
const SPAWN_FIRST_ROW = 7.5;
const SPAWN_ROW_SPACING = 1.7;
const SPAWN_ROWS = Math.floor((STREET_HALF_LENGTH - SPAWN_FIRST_ROW) / SPAWN_ROW_SPACING) + 1;
const SPAWN_MIN_COLUMNS = 3;
const SPAWN_COLUMN_SPACING = 2.4;
const SPAWN_HALF_WIDTH = 7;

interface Fighter {
  id: number;
  team: number;
  visual: FighterVisual;
  pos: Vector3;
  yaw: number;
  rest: FighterPose;
  target: Vector3 | null;
  running: boolean;
  patrol: Vector3[] | null;
  patrolIdx: number;
  wait: number;
  shooter: boolean;
  shotTimer: number;
  aimAt: Fighter | null;
  aimTime: number;
}

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

function glowRing(name: string, scene: Scene, diameter: number, colour: Color3, alpha = 1): Mesh {
  const mat = new StandardMaterial(name, scene);
  mat.emissiveColor = colour;
  mat.disableLighting = true;
  mat.alpha = alpha;
  const ring = MeshBuilder.CreateTorus(name, { diameter, thickness: 0.05, tessellation: Math.max(40, diameter * 10) }, scene);
  ring.material = mat;
  ring.isPickable = false;
  ring.setEnabled(false);
  return ring;
}

export class Fighters {
  private fighters: Fighter[] = [];
  private selected: Fighter | null = null;
  private nextId = 0;
  private rng = makeRng(777);
  private effects: Effects;
  private rangeRing: Mesh;
  private marker: Mesh;
  private markerLife = 0;

  constructor(
    scene: Scene,
    atmo: Atmosphere,
    private renderer: FighterRenderer,
  ) {
    this.effects = new Effects(scene, atmo);
    this.rangeRing = glowRing("rangeRing", scene, MOVE_RANGE * 2, new Color3(0.9, 0.75, 0.5), 0.55);
    this.marker = glowRing("marker", scene, 0.7, new Color3(2, 1.8, 1.4));
  }

  get count(): number {
    return this.fighters.length;
  }

  setCount(total: number): void {
    this.select(null);
    for (const f of this.fighters) f.visual.dispose();
    this.fighters = [];
    const perTeam = Math.round(total / 2);
    // Three files of fighters, widened for big warbands so everyone stays in the street.
    const columns = Math.max(SPAWN_MIN_COLUMNS, Math.ceil(perTeam / SPAWN_ROWS));
    for (let i = 0; i < perTeam; i++) {
      this.fighters.push(this.spawn(0, i, columns));
      this.fighters.push(this.spawn(1, i, columns));
    }
  }

  private spawn(team: number, slot: number, columns: number): Fighter {
    const rng = this.rng;
    const id = this.nextId++;
    const home = TEAM_HOME[team];
    const col = slot % columns;
    const row = Math.floor(slot / columns);
    const colSpacing = Math.min(SPAWN_COLUMN_SPACING, (2 * SPAWN_HALF_WIDTH) / (columns - 1));
    const x = home * (SPAWN_FIRST_ROW + row * SPAWN_ROW_SPACING + (rng() - 0.5) * 0.4);
    const z = (col - (columns - 1) / 2) * colSpacing + (rng() - 0.5) * 0.5;
    const shooter = slot % 3 === 2;
    const rest: FighterPose = !shooter && rng() < 0.25 ? "crouch" : "idle";
    const f: Fighter = {
      id,
      team,
      visual: this.renderer.create({ team, weapon: shooter ? "gun" : "sword" }, id, rest),
      pos: new Vector3(x, 0, z),
      yaw: home < 0 ? Math.PI / 2 : -Math.PI / 2,
      rest,
      target: null,
      running: false,
      patrol: null,
      patrolIdx: 0,
      wait: rng() * 3,
      shooter,
      shotTimer: 1 + rng() * 4,
      aimAt: null,
      aimTime: 0,
    };
    f.visual.place(x, z, f.yaw);
    if (!shooter && rng() < 0.55) {
      const p2 = new Vector3(x - home * (3 + rng() * 3), 0, clamp(z + (rng() - 0.5) * 3, -3.4, 3.4));
      f.patrol = [f.pos.clone(), p2];
    }
    return f;
  }

  /** A tap landed on the fighter with this id. */
  tapFighter(id: number): void {
    const f = this.fighters.find((x) => x.id === id) ?? null;
    this.select(f === this.selected ? null : f);
  }

  /** A tap landed on the ground at (x, z). */
  tapGround(x: number, z: number): void {
    if (this.selected) this.moveTo(this.selected, new Vector3(x, 0, z));
  }

  private select(f: Fighter | null): void {
    this.selected?.visual.setSelected(false);
    this.selected = f;
    f?.visual.setSelected(true);
    this.rangeRing.setEnabled(!!f);
  }

  private moveTo(f: Fighter, p: Vector3): void {
    const target = new Vector3(clamp(p.x, -STREET_HALF_LENGTH, STREET_HALF_LENGTH), 0, clamp(p.z, -STREET_HALF_WIDTH, STREET_HALF_WIDTH));
    f.target = target;
    f.running = Vector3.Distance(target, f.pos) > RUN_DISTANCE;
    f.patrol = null;
    f.aimAt = null;
    this.marker.position.set(target.x, 0.04, target.z);
    this.marker.setEnabled(true);
    this.markerLife = MARKER_LIFE;
  }

  private fire(f: Fighter, target: Fighter): void {
    const rng = this.rng;
    const fwd = new Vector3(Math.sin(f.yaw), 0, Math.cos(f.yaw));
    const muzzle = f.pos.add(fwd.scale(0.75)).add(new Vector3(0, 1.35, 0));
    const hit = target.pos.add(new Vector3((rng() - 0.5) * 0.5, 0.9 + rng() * 0.6, (rng() - 0.5) * 0.5));
    this.effects.shot(muzzle, hit);
  }

  private updateShooter(f: Fighter, dt: number): void {
    if (f.aimAt) {
      const to = f.aimAt.pos.subtract(f.pos);
      const desired = Math.atan2(to.x, to.z);
      f.yaw += angleDiff(f.yaw, desired) * Math.min(1, dt * AIM_TURN_RATE);
      f.aimTime -= dt;
      if (f.aimTime <= 0 && Math.abs(angleDiff(f.yaw, desired)) < 0.12) {
        this.fire(f, f.aimAt);
        f.aimAt = null;
        f.shotTimer = 2.5 + this.rng() * 3.5;
      }
      return;
    }
    f.shotTimer -= dt;
    if (f.shotTimer > 0) return;
    const enemies = this.fighters.filter((o) => o.team !== f.team && Vector3.Distance(o.pos, f.pos) < SHOOT_RANGE);
    if (enemies.length === 0) {
      f.shotTimer = 1;
      return;
    }
    f.aimAt = enemies[Math.floor(this.rng() * enemies.length)];
    f.aimTime = 0.5;
  }

  /** Moves toward the current target; returns true while moving. */
  private walk(f: Fighter, dt: number): boolean {
    if (!f.target) {
      if (f.patrol) {
        f.wait -= dt;
        if (f.wait <= 0) {
          f.patrolIdx = (f.patrolIdx + 1) % f.patrol.length;
          f.target = f.patrol[f.patrolIdx].clone();
          f.running = false;
        }
      }
      return false;
    }
    const to = f.target.subtract(f.pos);
    to.y = 0;
    const dist = to.length();
    if (dist < ARRIVE_DISTANCE) {
      f.target = null;
      f.wait = 1 + this.rng() * 3;
      return false;
    }
    const speed = f.running ? RUN_SPEED : WALK_SPEED;
    to.scaleInPlace(1 / dist);
    f.yaw += angleDiff(f.yaw, Math.atan2(to.x, to.z)) * Math.min(1, dt * TURN_RATE);
    f.pos.addInPlace(to.scale(Math.min(dist, speed * dt)));
    return true;
  }

  update(dt: number): void {
    for (const f of this.fighters) {
      const moving = this.walk(f, dt);
      if (f.shooter && !moving) this.updateShooter(f, dt);
      f.visual.place(f.pos.x, f.pos.z, f.yaw);
      f.visual.setPose(moving ? (f.running ? "run" : "walk") : f.aimAt ? "idle" : f.rest);
    }
    this.renderer.update(dt);

    if (this.selected) this.rangeRing.position.set(this.selected.pos.x, 0.04, this.selected.pos.z);
    if (this.markerLife > 0) {
      this.markerLife -= dt;
      this.marker.visibility = Math.max(0, this.markerLife / MARKER_LIFE);
      this.marker.scaling.setAll(1 + (MARKER_LIFE - this.markerLife) * 0.5);
      if (this.markerLife <= 0) this.marker.setEnabled(false);
    }
    this.effects.update(dt);
  }
}
