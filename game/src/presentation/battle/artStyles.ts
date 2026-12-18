import type { ArtStyle, StyleOutfit } from "../../domain/model/artStyle";
import type { FighterLook } from "../../domain/model/look";
import type { SurfaceTextures } from "./babylon/stageStyler";

/**
 * The texture each surface wears, by the surface its material is named for: the stump's raw flesh wears skin, every
 * kind of wood the wood, the road the cobbles and the ground the earth.
 */
export const SURFACE_TEXTURES: SurfaceTextures = {
  skin: "skin",
  flesh: "skin",
  linen: "linen",
  wool: "wool",
  leather: "leather",
  iron: "iron",
  plaster: "plaster",
  stone: "stone",
  wood: "wood",
  timber: "wood",
  dark_wood: "wood",
  roof: "roof",
  road: "cobble",
  ground: "earth",
};

/** The style to start in: the one the address asks for, else the one last chosen, else the first. */
export function startingStyle(styles: readonly ArtStyle[], requested: string | null, remembered: string | null): ArtStyle {
  const first = styles[0];
  if (!first) throw new Error("There are no art styles to choose from");
  return styles.find((style) => style.id === requested) ?? styles.find((style) => style.id === remembered) ?? first;
}

/** What a fighter type of a warband wears in a style, if the style says. */
export function outfitIn(style: ArtStyle, warband: string, fighterType: string): StyleOutfit | undefined {
  return style.outfits.find((outfit) => outfit.warband === warband && outfit.fighterType === fighterType);
}

/** A look in an outfit's colours: its skin, and each layer it wears that the outfit names. Layers it doesn't wear stay off. */
export function dressedIn(look: FighterLook, outfit: StyleOutfit | undefined): FighterLook {
  if (!outfit) return look;
  const clothes = Object.fromEntries(Object.entries(look.clothes).map(([layer, colour]) => [layer, colour === null ? null : (outfit.clothes[layer] ?? colour)]));
  return { ...look, skin: outfit.skin ?? look.skin, clothes };
}
