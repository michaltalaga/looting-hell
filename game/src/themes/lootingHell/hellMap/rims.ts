/** A spot on the map's picture, in its own points. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

const line = (...spots: readonly (readonly [x: number, y: number])[]): readonly Spot[] => spots.map(([x, y]) => ({ x, y }));

/**
 * The front edge of each level but the last, from one side of the funnel to the other, read off the picture by eye: what lies below it is of the next level.
 * `npm run bake:map` makes from it the picture of the map as far as that level.
 */
export const RIMS = {
  outskirts: line([30, 203], [45, 226], [75, 243], [110, 262], [150, 283], [200, 298], [240, 305], [300, 308], [400, 313], [600, 314], [700, 315], [768, 313], [800, 315], [900, 312], [1000, 314], [1100, 311], [1200, 312], [1270, 304], [1330, 294], [1370, 286], [1400, 272], [1450, 245], [1500, 222], [1505, 205]),
  dis: line([243, 438], [290, 443], [340, 452], [400, 459], [500, 460], [800, 461], [1000, 460], [1100, 458], [1180, 452], [1250, 441], [1312, 438]),
  "river-of-blood": line([373, 570], [430, 580], [500, 592], [560, 605], [600, 609], [650, 615], [700, 618], [768, 618], [850, 617], [920, 612], [1000, 607], [1050, 600], [1100, 590], [1150, 578], [1194, 570]),
  "ten-ditches": line([541, 788], [600, 802], [620, 809], [700, 818], [768, 823], [850, 822], [900, 815], [960, 803], [990, 795], [1033, 788]),
} as const;
