import type { BoardLayout } from "../../domain/battle/ports/boardMaking";
import type { Area } from "../../domain/battle/point";

/** How far into the board each side's set-up strip reaches, in metres. */
const DEPLOYMENT_DEPTH = 4;
/** The share of the board's width a set-up strip spans, centred. */
const DEPLOYMENT_SPAN = 0.5;
/** The road down a street: its width in metres. */
const ROAD_WIDTH = 6;
/** The cobbled middle of a square, as a share of the board's width and depth. */
const SQUARE_SHARE = 0.56;
/** How far a cave's set-up strips stay from its edges, which its walls fill. */
const CAVE_WALL_ROOM = 3;
/** How much is left for what stands at the end of an approach. */
const GATE_ROOM = 2.5;
/** How far other set-up strips stay from the edges. */
const EDGE_ROOM = 0.5;

/** A strip along the south and the north edge of the board, south first, where the sides set up facing each other. */
function deploymentStrips(width: number, depth: number, room: number): Area[] {
  const x0 = (width * (1 - DEPLOYMENT_SPAN)) / 2;
  const x1 = width - x0;
  return [
    { x0, z0: room, x1, z1: room + DEPLOYMENT_DEPTH },
    { x0, z0: depth - room - DEPLOYMENT_DEPTH, x1, z1: depth - room },
  ];
}

/** Open ground: nothing kept clear but where the sides set up. */
export const OPEN_LAYOUT: BoardLayout = {
  plan: ({ width, depth }) => ({ clear: [], deployment: deploymentStrips(width, depth, EDGE_ROOM), surfaces: [], rowsAlong: "width" }),
};

/** A road from south to north down the middle, kept clear, lined by rows of props, with the sides setting up at its ends. */
export const STREET_LAYOUT: BoardLayout = {
  plan: ({ width, depth }) => {
    const road: Area = { x0: (width - ROAD_WIDTH) / 2, z0: 0, x1: (width + ROAD_WIDTH) / 2, z1: depth };
    return { clear: [road], deployment: deploymentStrips(width, depth, EDGE_ROOM), surfaces: [{ kind: "road", area: road }], rowsAlong: "depth" };
  },
};

/** A town square: cobbles in the middle, where stalls may stand, and nothing kept clear but where the sides set up. */
export const SQUARE_LAYOUT: BoardLayout = {
  plan: ({ width, depth }) => {
    const [across, along] = [width * SQUARE_SHARE, depth * SQUARE_SHARE];
    const square: Area = { x0: (width - across) / 2, z0: (depth - along) / 2, x1: (width + across) / 2, z1: (depth + along) / 2 };
    return { clear: [], deployment: deploymentStrips(width, depth, EDGE_ROOM), surfaces: [{ kind: "road", area: square }], rowsAlong: "width" };
  },
};

/** A road from the south up to whatever stands at the far side, such as a gate: the side in the north sets up before that, with nothing left behind it. */
export const APPROACH_LAYOUT: BoardLayout = {
  plan: ({ width, depth }) => {
    const road: Area = { x0: (width - ROAD_WIDTH) / 2, z0: 0, x1: (width + ROAD_WIDTH) / 2, z1: depth - GATE_ROOM };
    const [south, north] = deploymentStrips(width, depth, EDGE_ROOM) as [Area, Area];
    const before = { ...north, z0: road.z1 - DEPLOYMENT_DEPTH, z1: road.z1 };
    return { clear: [road], deployment: [south, before], surfaces: [{ kind: "road", area: road }], rowsAlong: "width" };
  },
};

/** A cave: its walls take the edges, so the sides set up further in. */
export const CAVE_LAYOUT: BoardLayout = {
  plan: ({ width, depth }) => ({ clear: [], deployment: deploymentStrips(width, depth, CAVE_WALL_ROOM), surfaces: [], rowsAlong: "width" }),
};
