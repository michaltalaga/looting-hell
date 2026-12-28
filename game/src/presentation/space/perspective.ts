import type { Spot } from "./spot";

/** Where the corners of something flat with four of them are seen, clockwise from its own top left one. */
export type Corners = readonly [Spot, Spot, Spot, Spot];

/** A way of seeing something flat in perspective: a 3 by 3 matrix, row after row, that turns a point of the flat thing into one of the view. */
export type Sight = readonly [number, number, number, number, number, number, number, number, number];

/** How a square one wide and one high is seen when its corners are seen here. */
export function sightOfSquare([p0, p1, p2, p3]: Corners): Sight {
  const [along, down] = [{ x: p1.x - p2.x, y: p1.y - p2.y }, { x: p3.x - p2.x, y: p3.y - p2.y }];
  const skew = { x: p0.x - p1.x + p2.x - p3.x, y: p0.y - p1.y + p2.y - p3.y };
  const area = along.x * down.y - down.x * along.y;
  const g = (skew.x * down.y - down.x * skew.y) / area;
  const h = (along.x * skew.y - skew.x * along.y) / area;
  return [p1.x - p0.x + g * p1.x, p3.x - p0.x + h * p3.x, p0.x, p1.y - p0.y + g * p1.y, p3.y - p0.y + h * p3.y, p0.y, g, h, 1];
}

/** Where a point of the flat thing is seen. */
export function seenAt([a, b, c, d, e, f, g, h, i]: Sight, { x, y }: Spot): Spot {
  const away = g * x + h * y + i;
  return { x: (a * x + b * y + c) / away, y: (d * x + e * y + f) / away };
}

/** The point of the flat thing that is seen here. */
export function pointSeenAt([a, b, c, d, e, f, g, h, i]: Sight, at: Spot): Spot {
  return seenAt([e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d], at);
}

/** Whether a point of the view is within a square whose corners are seen here. */
export function isWithin(corners: Corners, at: Spot): boolean {
  const { x, y } = pointSeenAt(sightOfSquare(corners), at);
  return x >= 0 && x <= 1 && y >= 0 && y <= 1;
}
