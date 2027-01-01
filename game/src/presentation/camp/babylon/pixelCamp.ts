import type { AbstractMesh, Scene } from "@babylonjs/core";
import { engineVector } from "../../battle/babylon/engineSpace";
import { HELL_BEYOND } from "../../battle/babylon/pixel/pixelBeyond";
import { PixelBlood } from "../../battle/babylon/pixel/pixelBlood";
import { PixelCanvas } from "../../battle/babylon/pixel/pixelCanvas";
import { faceInPose } from "../../battle/babylon/pixel/pixelFace";
import type { PixelGlow } from "../../battle/babylon/pixel/pixelFires";
import { PixelFires } from "../../battle/babylon/pixel/pixelFires";
import { perspectiveFrom } from "../../battle/babylon/pixel/pixelLens";
import { PixelMarks } from "../../battle/babylon/pixel/pixelMarks";
import type { GlowingPiece } from "../../battle/stage/scenery/glowingPieces";
import type { Eye } from "../../space/eye";
import { Vector3 } from "../../space/vector3";
import type { CampPlace, Opening, Ringed, Shaft, Spotlight, Vapour } from "../campEngine";
import { RING_COLOURS } from "../campEngine";
import type { BandDrawn, CampDrawing, CampDrawingMaker, CampDress } from "./campDrawing";
import { SUNLIGHT } from "./campDrawing";
import { Clods } from "./dust";
import { LightShafts } from "./lightShaft";
import { pixelDress } from "./pixelDress";
import { landOf, PixelRoadGround } from "./pixelRoadGround";
import { pixelShaft } from "./pixelShaft";
import { pixelVapour } from "./pixelVapour";
import { RING_LIFT } from "./rings";
import { VapourSheet } from "./vapour";

/** How dark the dusk is: 0 for day, 1 for a pitch-black night. */
const DUSK = 0.4;
/** The glow from the gate's throat: its colour, how far it reaches, and where it falls from, just inside the gate's mouth, off the throat's end, in metres. */
const GATE_GLOW = { colour: "#ff3a1c", reach: 13, from: new Vector3(0, 2.5, -11.5) } as const;
/** The lamp where the band gathers. */
const LAMP = { colour: "#ff9a4a", reach: 11 } as const;
/** A light held over somebody reaches this far were it as strong as the lamp, in metres, and all else is this dark at its darkest; the lamp gives way to it this far on the way. */
const HELD_LIGHT = { reach: 8, dark: 0.93, from: 0.4 } as const;
/** What the viewer looks at lies about this far ahead, in metres: there, still things keep their pixels as the viewer moves. */
const AHEAD = 20;

/** The camp in pixel art, its pixels this many page pixels wide, drawn through the same code as the battle's pixel looks. */
export const pixelCamp = (pixelSize: number): CampDrawingMaker => (scene, place) => new PixelCamp(scene, place, pixelSize);

class PixelCamp implements CampDrawing {
  readonly fighters: CampDress["fighters"];
  readonly footSpot = null;
  readonly still: CampDress["still"];
  readonly paper: CampDress["paper"];
  private readonly scene: Scene;
  private readonly canvas: PixelCanvas;
  private readonly viewer: () => Eye;
  private readonly ground: PixelRoadGround;
  private readonly fires: PixelFires;
  private readonly marks: PixelMarks;
  private readonly falling: LightShafts;
  private readonly rising: VapourSheet;
  private readonly clods = new Clods();
  private readonly flying: PixelBlood;
  private readonly place: Pick<CampPlace, "lamp" | "throat">;
  /** How dark it is here while no light is held over anybody. */
  private readonly dusk: number;
  private standing: readonly AbstractMesh[] = [];
  private sheets: readonly AbstractMesh[] = [];
  /** What shines there by itself, but for the lamp and the gate. */
  private glowing: readonly GlowingPiece[] = [];
  /** The lamp where the band gathers, or the light held over somebody in its stead. */
  private lamp: PixelGlow;
  /** What is in the picture has changed though there may be as much of it. */
  private changed = true;

  constructor(scene: Scene, { plan, lamp, throat, viewer, daylight = 1 }: CampPlace, pixelSize: number) {
    this.scene = scene;
    this.viewer = viewer;
    this.canvas = new PixelCanvas(scene, { pixelSize, lens: perspectiveFrom(viewer().near, () => viewer().opening) }, HELL_BEYOND, engineVector(SUNLIGHT.scale(-1)));
    const { materials } = this.canvas;
    ({ fighters: this.fighters, still: this.still, paper: this.paper } = pixelDress(this.canvas));
    materials.lieOn(landOf(plan));
    this.ground = new PixelRoadGround(scene, plan, materials);
    this.fires = new PixelFires(scene, materials);
    this.place = { lamp, throat };
    this.dusk = this.canvas.light.night = 1 - (1 - DUSK) * daylight;
    this.lamp = { ...LAMP, light: lamp, fires: [] };
    this.light();
    this.falling = new LightShafts(scene, viewer, pixelShaft(materials));
    this.rising = new VapourSheet(scene, viewer, pixelVapour(materials));
    this.marks = new PixelMarks(scene, materials);
    this.flying = new PixelBlood(scene, materials);
  }

  isReady(): boolean {
    return this.canvas.isReady && this.scene.isReady();
  }

  stand(still: readonly AbstractMesh[], paper: readonly AbstractMesh[]): void {
    this.standing = still;
    this.sheets = paper;
    this.changed = true;
  }

  openGround(openings: readonly Opening[]): void {
    this.ground.open(openings);
  }

  shine(glowing: readonly GlowingPiece[]): void {
    this.glowing = glowing;
    this.light();
  }

  ring(picked: Ringed | null): void {
    this.marks.ring(picked ? [{ at: picked.at.add(new Vector3(0, RING_LIFT, 0)), radius: picked.ring / 2, colour: picked.colour ?? RING_COLOURS.picked }] : []);
  }

  spotlight(light: Spotlight | null, share = 1): void {
    const { lamp } = this.place;
    const isHeld = light !== null && share > HELD_LIGHT.from;
    this.canvas.light.night = this.dusk + (HELD_LIGHT.dark - this.dusk) * (light?.dark ?? 0) * share;
    this.lamp = { colour: LAMP.colour, light: isHeld ? light.on : lamp, reach: isHeld ? HELD_LIGHT.reach * Math.sqrt(light.strength) : LAMP.reach, fires: [] };
    this.light();
  }

  shafts(shafts: readonly Shaft[]): void {
    this.falling.show(shafts);
  }

  vapour(vapour: Vapour | null): void {
    this.rising.show(vapour);
  }

  strike(at: Vector3, wide: number): void {
    this.clods.strike(at, wide);
  }

  /** Every shadow is drawn anew with every picture here. */
  stir(): void {}

  update(seconds: number): void {
    this.canvas.light.time += seconds;
    this.clods.update(seconds);
  }

  draw(band: BandDrawn): void {
    const { canvas, viewer } = this;
    const { at, turn, down, opening } = viewer();
    canvas.lookFrom({ eye: at, yaw: turn, pitch: down, ahead: AHEAD }, opening);
    this.fires.draw(canvas.camera);
    this.flying.draw(this.clods, canvas.camera);
    canvas.eyes.draw(band.poses.flatMap((pose) => faceInPose(pose) ?? []), canvas.camera);
    const casters = [...this.standing, ...band.meshes];
    canvas.list([...this.ground.drawn, ...casters, ...this.sheets, ...this.marks.drawn, this.falling.mesh, this.rising.mesh, ...canvas.eyes.drawn, ...this.flying.drawn, ...this.fires.drawn], casters, this.changed);
    this.changed = false;
    canvas.render();
  }

  /** Has everything shine that does now. */
  private light(): void {
    this.fires.show([{ colour: GATE_GLOW.colour, light: this.place.throat.add(GATE_GLOW.from), reach: GATE_GLOW.reach, fires: [] }, this.lamp, ...this.glowing]);
    this.canvas.light.shine(this.fires.lamps);
  }
}
