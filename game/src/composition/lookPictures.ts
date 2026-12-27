const PICTURES: Readonly<Record<string, string>> = import.meta.glob<string>("./lookPictures/**/*.webp", { eager: true, query: "?url&no-inline", import: "default" });

/** Where the picture on a card is served, by its path in `lookPictures/`: each of the game's looks as the camp has it (`camp/`), those of a battle (`boards/`), and the trial's places in each mood (`places/`). */
export function lookPicture(path: string): string {
  const address = PICTURES[`./lookPictures/${path}.webp`];
  if (address === undefined) throw new Error(`No picture lookPictures/${path}.webp`);
  return address;
}
