import { Color3, Color4, HemisphericLight, TargetCamera, Vector3 } from "@babylonjs/core";
import { gradePicture, GRIM_GRADE } from "../../battle/babylon/atmosphere/pictureGrading";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import type { PictureSize } from "../../ui/piece";
import type { SmoothStyle } from "./smoothDress";
import { smoothDress } from "./smoothDress";
import type { StudioArt } from "./studioArt";
import { sceneReady } from "./until";

const SKY = { colour: "#b3aaa8", ground: "#5a382a", strength: 1.5 } as const;

/** Pictures in ordinary 3D: of one size each, which the page makes smaller, or as many points as the room they go in, where they are drawn in squares. */
export const smoothStudio = (style: SmoothStyle): StudioArt => ({
  headroom: 1,
  sizeFor: (usual, room) => (style.squares && room ? inPoints(room) : usual),
  on(scene) {
    scene.clearColor = new Color4(0, 0, 0, 0);
    const camera = new TargetCamera("studio camera", Vector3.Zero(), scene);
    const sky = new HemisphericLight("studio sky", new Vector3(0, 1, -0.4), scene);
    sky.diffuse = Color3.FromHexString(SKY.colour);
    sky.groundColor = Color3.FromHexString(SKY.ground);
    sky.intensity = SKY.strength;
    gradePicture(scene, camera, { ...GRIM_GRADE, squares: style.squares && style.squares * window.devicePixelRatio }, false);
    scene.imageProcessingConfiguration.vignetteEnabled = false;
    return {
      ...smoothDress(scene, camera, softSpot(scene), style, true),
      look({ eye, yaw, pitch }, opening) {
        camera.position.set(eye.x, eye.y, eye.z);
        camera.rotation.set(pitch, yaw, 0);
        camera.fov = opening;
      },
      async draw() {
        await sceneReady(scene);
        scene.render();
      },
    };
  },
});

/** A room's size in the screen's own points. */
const inPoints = ({ width, height }: PictureSize): PictureSize => ({ width: Math.round(width * window.devicePixelRatio), height: Math.round(height * window.devicePixelRatio) });
