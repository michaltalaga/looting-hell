import { smoothLook } from "../../../../admin/stage/smoothLook.ts";
import type { Standing } from "../../../../admin/stage/stageLook.ts";
import { VersionChoice } from "../../../../admin/stage/versions.ts";
import type { Version } from "../../../../admin/stage/versions.ts";

/** What a stage told the pixel-art double: the meshes it gave to be dressed, by what they are, and what it said stands there. */
export interface TellTale {
  readonly dressed: string[];
  readonly stood: Standing[];
  drawn: number;
  /** How many of its looks are in use. */
  standing: number;
}

/** Ordinary 3D, drawn with nothing of the game's. */
export const FULL: Version = { id: "full", label: "Full quality", pixelArt: false, look: smoothLook() };

/** Pixel art that draws nothing, and writes down what it was asked to. */
export function pixelVersion(id = "pixel"): Version & { readonly told: TellTale } {
  const told: TellTale = { dressed: [], stood: [], drawn: 0, standing: 0 };
  return {
    id,
    label: id,
    pixelArt: true,
    told,
    look: () => {
      told.standing += 1;
      return {
        body: (mesh) => told.dressed.push(`body ${mesh.name}`),
        held: (mesh) => told.dressed.push(`held ${mesh.name}`),
        scenery: (mesh, kind) => told.dressed.push(`${kind} ${mesh.name}`),
        show: (standing) => told.stood.push(standing),
        draw: () => {
          told.drawn += 1;
        },
        spotOf: () => ({ x: 0, y: 0 }),
        dispose: () => {
          told.standing -= 1;
        },
      };
    },
  };
}

/** Full quality and one pixel art, as a page would have them. */
export function twoVersions(): { readonly choice: VersionChoice; readonly pixel: Version & { readonly told: TellTale } } {
  const pixel = pixelVersion();
  return { choice: new VersionChoice([FULL, pixel]), pixel };
}
