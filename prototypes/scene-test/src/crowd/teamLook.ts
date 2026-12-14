import { Color3, PBRMaterial, type Scene, StandardMaterial } from "@babylonjs/core";
import { MAX_LIGHTS } from "../textures";

/** Team colours: the glowing base rim and the body cloth. Index = team number. */
const TEAM_COLOURS = [
  { rim: new Color3(1.0, 0.28, 0.12), cloth: new Color3(0.42, 0.06, 0.04) },
  { rim: new Color3(0.35, 0.9, 0.8), cloth: new Color3(0.1, 0.22, 0.21) },
];
const RIM_GLOW = 1.4;
const SELECTED_GLOW = new Color3(3, 2.6, 1.8);

export interface TeamMaterials {
  cloth: PBRMaterial;
  iron: PBRMaterial;
  rim: StandardMaterial;
}

export interface CrowdMaterials {
  teams: TeamMaterials[];
  selectedRim: StandardMaterial;
  base: PBRMaterial;
  steel: PBRMaterial;
}

function pbr(name: string, scene: Scene, albedo: Color3, metallic: number, roughness: number): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = albedo;
  m.metallic = metallic;
  m.roughness = roughness;
  m.maxSimultaneousLights = MAX_LIGHTS;
  return m;
}

function glow(name: string, scene: Scene, colour: Color3): StandardMaterial {
  const m = new StandardMaterial(name, scene);
  m.emissiveColor = colour;
  m.disableLighting = true;
  return m;
}

export function createCrowdMaterials(scene: Scene): CrowdMaterials {
  return {
    teams: TEAM_COLOURS.map((t, i) => ({
      cloth: pbr(`team${i}-cloth`, scene, t.cloth, 0.1, 0.62),
      iron: pbr(`team${i}-iron`, scene, new Color3(0.09, 0.085, 0.08), 0.9, 0.35),
      rim: glow(`team${i}-rim`, scene, t.rim.scale(RIM_GLOW)),
    })),
    selectedRim: glow("selectedRim", scene, SELECTED_GLOW),
    base: pbr("base", scene, new Color3(0.06, 0.055, 0.05), 0, 0.7),
    steel: pbr("steel", scene, new Color3(0.55, 0.55, 0.56), 0.95, 0.3),
  };
}
