import { Vector3 } from "@babylonjs/core";
import type { AbstractMesh, Scene, TargetCamera } from "@babylonjs/core";
import { HELL_BEYOND } from "../../battle/babylon/pixel/pixelBeyond";
import { PixelCanvas } from "../../battle/babylon/pixel/pixelCanvas";
import { faceInPose } from "../../battle/babylon/pixel/pixelFace";
import type { PixelGlow } from "../../battle/babylon/pixel/pixelFires";
import { PixelFires } from "../../battle/babylon/pixel/pixelFires";
import { perspectiveFrom } from "../../battle/babylon/pixel/pixelLens";
import { PixelMarks } from "../../battle/babylon/pixel/pixelMarks";
import type { CampBand } from "./campBand";
import type { CampDrawing, CampDrawingMaker, CampDress, CampPlace, Ringed } from "./campDrawing";
import { pixelDress } from "./pixelDress";
import { landOf, PixelRoadGround } from "./pixelRoadGround";
import { RING_COLOURS, RING_LIFT } from "./rings";

/** How dark the dusk is: 0 for day, 1 for a pitch-black night. */
const DUSK = 0.4;
/** The fire in the gate's throat: its colour, how far its light reaches, in metres, and its flames, by where each stands from the fire's middle and how wide it is. */
const THROAT_FIRE = { colour: "#ff6a26", reach: 30, flames: [{ right: 0.3, back: 1.6, width: 5.4 }, { right: -1.9, back: 0.8, width: 3.8 }, { right: 2, back: 0.6, width: 3.6 }] } as const;
/** The lamp where the band gathers. */
const LAMP = { colour: "#ff9a4a", reach: 11 } as const;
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
  private readonly viewer: TargetCamera;
  private readonly ground: PixelRoadGround;
  private readonly fires: PixelFires;
  private readonly marks: PixelMarks;
  private standing: readonly AbstractMesh[] = [];
  private sheets: readonly AbstractMesh[] = [];
  /** What is in the picture has changed though there may be as much of it. */
  private changed = true;

  constructor(scene: Scene, { plan, lamp, throat, viewer }: CampPlace, pixelSize: number) {
    this.scene = scene;
    this.viewer = viewer;
    this.canvas = new PixelCanvas(scene, { pixelSize, lens: perspectiveFrom(viewer.minZ, () => viewer.fov) }, HELL_BEYOND);
    const { materials, light } = this.canvas;
    ({ fighters: this.fighters, still: this.still, paper: this.paper } = pixelDress(this.canvas));
    materials.lieOn(landOf(plan));
    light.night = DUSK;
    this.ground = new PixelRoadGround(scene, plan, materials);
    this.fires = new PixelFires(scene, materials);
    this.fires.light([throatFire(throat), { colour: LAMP.colour, light: lamp, reach: LAMP.reach, fires: [] }]);
    light.shine(this.fires.lamps);
    this.marks = new PixelMarks(scene, materials);
  }

  isReady(): boolean {
    return this.canvas.isReady && this.scene.isReady();
  }

  stand(still: readonly AbstractMesh[], paper: readonly AbstractMesh[]): void {
    this.standing = still;
    this.sheets = paper;
    this.changed = true;
  }

  ring(picked: Ringed | null, pointed: Ringed | null): void {
    const round = (ringed: Ringed | null, colour: string) => (ringed ? [{ at: ringed.at.add(new Vector3(0, RING_LIFT, 0)), radius: ringed.ring / 2, colour }] : []);
    this.marks.ring([...round(pointed, RING_COLOURS.pointed), ...round(picked, RING_COLOURS.picked)]);
  }

  update(seconds: number): void {
    this.canvas.light.time += seconds;
  }

  draw(band: CampBand): void {
    const { canvas, viewer } = this;
    canvas.lookFrom({ eye: viewer.position, yaw: viewer.rotation.y, pitch: viewer.rotation.x, ahead: AHEAD }, viewer.fov);
    this.ground.pointsAcross = canvas.across;
    this.marks.pointsAcross = canvas.across;
    this.fires.draw(canvas.camera);
    canvas.eyes.draw(band.poses.flatMap((pose) => faceInPose(pose) ?? []), canvas.camera);
    const casters = [...this.standing, ...band.meshes];
    canvas.list([...this.ground.drawn, ...casters, ...this.sheets, ...this.marks.drawn, ...canvas.eyes.drawn, ...this.fires.drawn], casters, this.changed);
    this.changed = false;
    canvas.render();
  }
}

function throatFire(light: Vector3): PixelGlow {
  const { colour, reach, flames } = THROAT_FIRE;
  return { colour, light, reach, fires: flames.map(({ right, back, width }) => ({ at: light.add(new Vector3(right, 0, back)), width })) };
}
