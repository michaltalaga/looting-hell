/** A spot on the battlefield: across (x) and along (z) the board, in metres from its corner. */
export interface Point {
  readonly x: number;
  readonly z: number;
}

/** A rectangle on the board, from its low corner to its high one. */
export interface Area {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
}

export function contains(area: Area, at: Point): boolean {
  return at.x >= area.x0 && at.x <= area.x1 && at.z >= area.z0 && at.z <= area.z1;
}

export function centreOf(area: Area): Point {
  return { x: (area.x0 + area.x1) / 2, z: (area.z0 + area.z1) / 2 };
}
