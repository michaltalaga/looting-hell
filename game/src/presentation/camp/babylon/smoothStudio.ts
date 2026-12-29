import { Color3, Color4, HemisphericLight, TargetCamera, Vector3 } from "@babylonjs/core";
import { gradePicture, GRIM_GRADE } from "../../battle/babylon/atmosphere/pictureGrading";
import { softSpot } from "../../battle/babylon/atmosphere/softSpots";
import { smoothDress } from "./smoothDress";
import type { StudioArt } from "./studioArt";
import { sceneReady } from "./until";

const SKY = { colour: "#b3aaa8", ground: "#5a382a", strength: 1.5 } as const;

/** Pictures in ordinary 3D: of one size each, which the page makes smaller. */
export const smoothStudio: StudioArt = {
  headroom: 1,
  sizeFor: (usual) => usual,
  on(scene) {
    scene.clearColor = new Color4(0, 0, 0, 0);
    const camera = new TargetCamera("studio camera", Vector3.Zero(), scene);
    const sky = new HemisphericLight("studio sky", new Vector3(0, 1, -0.4), scene);
    sky.diffuse = Color3.FromHexString(SKY.colour);
    sky.groundColor = Color3.FromHexString(SKY.ground);
    sky.intensity = SKY.strength;
    gradePicture(scene, camera, GRIM_GRADE, false);
    scene.imageProcessingConfiguration.vignetteEnabled = false;
    return {
      ...smoothDress(scene, camera, softSpot(scene), true),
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
};
