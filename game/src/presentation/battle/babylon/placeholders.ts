import type { PropDefinition } from "../../../domain/model/battlefield";
import type { PropKind, PropSize } from "../../../domain/model/scenery";
import { fraction } from "../fraction";
import type { Shape } from "./shapeBuilder";
import { ShapeBuilder } from "./shapeBuilder";

/** Builds a stand-in of this size; the seed varies details such as a tree's branches. */
type ShapeMaker = (size: PropSize, seed: number) => Shape;

/** The share of a house's height taken by its walls; the roof takes the rest. */
const HOUSE_WALL_SHARE = 0.6;
const BEAM = 0.18;
/** The share of a tree's height its trunk reaches before branching. */
const TRUNK_SHARE = 0.5;
const BRANCHES = 5;
const POST_WIDTH = 0.12;
const LANTERN = 0.32;

const house: ShapeMaker = ({ width, depth, height }) => {
  const wall = height * HOUSE_WALL_SHARE;
  const front = depth / 2;
  const shape = new ShapeBuilder()
    .box("plaster", [0, wall / 2, 0], [width, wall, depth])
    .roof("roof", wall, width + 0.4, depth + 0.4, height - wall)
    .box("timber", [0, wall * 0.55, front + 0.02], [width, BEAM, 0.06])
    .box("timber", [0, wall - BEAM / 2, front + 0.02], [width, BEAM, 0.06])
    .box("timber", [0, 1, front + 0.04], [1, 2, 0.06])
    .box("glow", [-width / 4 - 0.3, wall * 0.75, front + 0.03], [0.6, 0.5, 0.04])
    .box("glow", [width / 4 + 0.3, wall * 0.75, front + 0.03], [0.6, 0.5, 0.04])
    .box("stone", [width / 3, height * 0.9, 0], [0.6, height * 0.5, 0.6]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) shape.box("timber", [(x * (width - BEAM)) / 2, wall / 2, (z * (depth - BEAM)) / 2 + z * 0.02], [BEAM, wall, BEAM]);
  return shape.build();
};

const deadTree: ShapeMaker = ({ width, depth, height }, seed) => {
  const trunk = height * TRUNK_SHARE;
  const girth = Math.min(width, depth) * 0.25;
  const shape = new ShapeBuilder().cylinder("bark", [0, trunk / 2, 0], trunk, girth, girth * 0.6, [0, 0, (fraction(seed) - 0.5) * 0.2]);
  for (let branch = 0; branch < BRANCHES; branch += 1) {
    const around = (branch / BRANCHES) * Math.PI * 2 + fraction(seed + branch) * 1.2;
    const lean = 0.5 + fraction(seed + branch * 7) * 0.7;
    const length = (height - trunk) * (0.7 + fraction(seed + branch * 13) * 0.6);
    const out = Math.sin(lean) * (length / 2);
    const start = trunk * (0.75 + fraction(seed + branch * 3) * 0.25);
    shape.cylinder("bark", [Math.cos(around) * out, start + Math.cos(lean) * (length / 2), Math.sin(around) * out], length, girth * 0.45, girth * 0.08, [Math.sin(around) * lean, 0, -Math.cos(around) * lean], 5);
  }
  return shape.build();
};

const lampPost: ShapeMaker = ({ height }) => {
  const post = height - LANTERN;
  return new ShapeBuilder()
    .cylinder("metal", [0, post / 2, 0], post, POST_WIDTH * 1.4, POST_WIDTH, [0, 0, 0], 6)
    .box("metal", [0, post, 0], [LANTERN + 0.1, 0.06, LANTERN + 0.1])
    .box("glow", [0, post + LANTERN / 2, 0], [LANTERN, LANTERN, LANTERN])
    .box("metal", [0, height + 0.03, 0], [LANTERN + 0.12, 0.08, LANTERN + 0.12])
    .build();
};

const rock: ShapeMaker = ({ width, depth, height }, seed) => new ShapeBuilder().lump("stone", [0, height / 2, 0], [width, height, depth], seed).build();

const wall: ShapeMaker = ({ width, depth, height }, seed) => {
  const shape = new ShapeBuilder().box("stone", [0, height * 0.35, 0], [width, height * 0.7, depth]);
  const blocks = Math.max(1, Math.round(width / 1.2));
  for (let block = 0; block < blocks; block += 1) {
    const top = height * (0.75 + fraction(seed + block) * 0.25);
    shape.box("stone", [-width / 2 + ((block + 0.5) * width) / blocks, top / 2, 0], [width / blocks - 0.05, top, depth * (0.8 + fraction(seed + block * 5) * 0.2)]);
  }
  return shape.build();
};

const crate: ShapeMaker = ({ width, depth, height }) =>
  new ShapeBuilder()
    .box("timber", [0, height / 2, 0], [width, height, depth])
    .box("metal", [0, height * 0.85, 0], [width + 0.02, 0.05, depth + 0.02])
    .box("metal", [0, height * 0.15, 0], [width + 0.02, 0.05, depth + 0.02])
    .build();

const barrel: ShapeMaker = ({ width, depth, height }) => {
  const across = Math.min(width, depth);
  return new ShapeBuilder()
    .cylinder("timber", [0, height / 2, 0], height, across * 0.9, across * 0.9, [0, 0, 0], 10)
    .cylinder("metal", [0, height * 0.2, 0], 0.06, across * 0.94, across * 0.94, [0, 0, 0], 10)
    .cylinder("metal", [0, height * 0.8, 0], 0.06, across * 0.94, across * 0.94, [0, 0, 0], 10)
    .build();
};

const fence: ShapeMaker = ({ width, depth, height }) => {
  const shape = new ShapeBuilder().box("timber", [0, height * 0.7, 0], [width, 0.08, depth * 0.5]).box("timber", [0, height * 0.35, 0], [width, 0.08, depth * 0.5]);
  const posts = Math.max(2, Math.round(width / 1.5) + 1);
  for (let post = 0; post < posts; post += 1) shape.box("timber", [-width / 2 + (post * width) / (posts - 1), height / 2, 0], [0.1, height, 0.1]);
  return shape.build();
};

const table: ShapeMaker = ({ width, depth, height }) => {
  const shape = new ShapeBuilder().box("timber", [0, height - 0.04, 0], [width, 0.08, depth]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) shape.box("timber", [(x * (width - 0.1)) / 2, (height - 0.08) / 2, (z * (depth - 0.1)) / 2], [0.08, height - 0.08, 0.08]);
  return shape.build();
};

/** The stand-ins by shape name, written loosely: "lamp-post", "lamp_post" and "Lamp post" are one. */
const SHAPES: ReadonlyMap<string, ShapeMaker> = new Map([
  ["house", house],
  ["building", house],
  ["deadtree", deadTree],
  ["tree", deadTree],
  ["lamppost", lampPost],
  ["lamp", lampPost],
  ["rock", rock],
  ["boulder", rock],
  ["stalagmite", rock],
  ["wall", wall],
  ["rockwall", wall],
  ["crate", crate],
  ["barrel", barrel],
  ["fence", fence],
  ["table", table],
  ["chair", crate],
]);

/** The stand-in for each kind of prop whose shape has none of its own. */
const BY_KIND: Readonly<Record<PropKind, ShapeMaker>> = { building: house, furniture: crate, light: lampPost, tree: deadTree, rock, wall, other: crate };

const looseName = (name: string) => name.toLowerCase().replace(/[^a-z]/g, "");

/** A stand-in for a prop that has no model yet, built at the prop's size from its shape or kind. */
export function placeholderShape(prop: PropDefinition, seed: number): Shape {
  const maker = SHAPES.get(looseName(prop.shape)) ?? BY_KIND[prop.kind] ?? crate;
  return maker(prop.size, seed);
}
