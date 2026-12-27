/**
 * Tiny glTF models built in memory for the stage's tests, in the shape the pipeline's models have:
 * a skinned figure with named meshes, a socket bone and named animations, and a part with no skeleton.
 */

interface Chunk {
  readonly data: ArrayBuffer;
  readonly target?: number;
}

const FLOAT = 5126;
const UNSIGNED_BYTE = 5121;
const ARRAY_BUFFER = 34962;

/** One triangle, standing up, a little to one side or the other. */
const triangle = (x: number, top: number, width = 0.2) => new Float32Array([x, 0, 0, x + width, 0, 0, x, top, 0]).buffer;

/**
 * A skinned figure: meshes named as asked ("body" and "head"), bones "hips" and "socket_hand_r", animations
 * "idle" and "walk", or others; or, where it shares its clips, no animations and the clips' file named in its skeleton.
 * Its meshes can take the shape named, if one is.
 */
export function tinyFigure(meshNames: readonly string[] = ["body", "head"], sharedClips?: string, shape?: string, clips: readonly string[] = ["idle", "walk"]): Uint8Array {
  const chunks: Chunk[] = [
    { data: triangle(-0.2, 1.5), target: ARRAY_BUFFER },
    { data: triangle(0, 1.8), target: ARRAY_BUFFER },
    { data: new Uint8Array(12).buffer, target: ARRAY_BUFFER },
    { data: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]).buffer, target: ARRAY_BUFFER },
    { data: new Float32Array([...identity(), ...identity(0, -1, 0)]).buffer },
    { data: new Float32Array([0, 1]).buffer },
    { data: new Float32Array([0, 0, 0, 1, 0, 0.38, 0, 0.92]).buffer },
  ];
  const vec3 = (view: number, max: number) => ({ bufferView: view, componentType: FLOAT, count: 3, type: "VEC3", min: [-0.2, 0, 0], max: [0.2, max, 0] });
  const hips = meshNames.length;
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [...meshNames.keys(), hips] }],
    nodes: [
      ...meshNames.map((name, index) => ({ name, mesh: index, skin: 0 })),
      { name: "hips", children: [hips + 1], ...(sharedClips ? { extras: { clips: sharedClips } } : {}) },
      { name: "socket_hand_r", translation: [0, 1, 0] },
    ],
    skins: [{ joints: [hips, hips + 1], inverseBindMatrices: 4, skeleton: hips }],
    // Every other mesh is the taller triangle.
    meshes: meshNames.map((name, index) => ({
      name,
      primitives: [{ attributes: { POSITION: index % 2, JOINTS_0: 2, WEIGHTS_0: 3 }, material: 0, ...(shape ? { targets: [{ POSITION: index % 2 }] } : {}) }],
      ...(shape ? { extras: { targetNames: [shape] } } : {}),
    })),
    materials: [{ name: "skin", pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }],
    accessors: [
      vec3(0, 1.5),
      vec3(1, 1.8),
      { bufferView: 2, componentType: UNSIGNED_BYTE, count: 3, type: "VEC4" },
      { bufferView: 3, componentType: FLOAT, count: 3, type: "VEC4" },
      { bufferView: 4, componentType: FLOAT, count: 2, type: "MAT4" },
      { bufferView: 5, componentType: FLOAT, count: 2, type: "SCALAR", min: [0], max: [1] },
      { bufferView: 6, componentType: FLOAT, count: 2, type: "VEC4" },
    ],
    ...(sharedClips ? {} : { animations: turnsOf(clips, hips) }),
  };
  return glb(json, chunks);
}

/** Clips alone, for figures to share: a bone "hips" turned by each clip named, and one "tail" no figure has. */
export function tinyClips(names: readonly string[]): Uint8Array {
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "hips", children: [1] }, { name: "tail" }],
    accessors: [
      { bufferView: 0, componentType: FLOAT, count: 2, type: "SCALAR", min: [0], max: [1] },
      { bufferView: 1, componentType: FLOAT, count: 2, type: "VEC4" },
    ],
    animations: names.map((name) => ({ name, samplers: [{ input: 0, output: 1 }], channels: [{ sampler: 0, target: { node: 0, path: "rotation" } }, { sampler: 0, target: { node: 1, path: "rotation" } }] })),
  };
  return glb(json, [{ data: new Float32Array([0, 1]).buffer }, { data: new Float32Array([0, 0, 0, 1, 0, 0.38, 0, 0.92]).buffer }]);
}

/** Animations, one per name, each turning the node at this index with the figure's own keys. */
function turnsOf(names: readonly string[], node: number) {
  return names.map((name) => ({ name, samplers: [{ input: 5, output: 6 }], channels: [{ sampler: 0, target: { node, path: "rotation" } }] }));
}

/** A part with no skeleton: one mesh, "blade", this wide (a prop is a wide one), from the ground up, or down for less than 0. */
export function tinyPart(width = 0.2, top = 0.8): Uint8Array {
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "blade", mesh: 0 }],
    meshes: [{ name: "blade", primitives: [{ attributes: { POSITION: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: FLOAT, count: 3, type: "VEC3", min: [0, Math.min(0, top), 0], max: [width, Math.max(0, top), 0] }],
  };
  return glb(json, [{ data: triangle(0, top, width), target: ARRAY_BUFFER }]);
}

/** A thing joined of pieces into one mesh, a triangle each, side by side, which says whose each triangle is. */
export function tinyJoined(pieces: readonly string[]): Uint8Array {
  return joined(pieces.length, { pieces: pieces.map((name) => [name, 1]) });
}

/** A building put up from pieces, a triangle each, side by side along x, each a metre wide and high: how each goes up, when its turn comes and, for one that stood at the level below, how it stood there. */
export function tinyBuilding(pieces: readonly { readonly way: string; readonly turn: number; readonly stood?: readonly [number, number, number, number, number] }[]): Uint8Array {
  return joined(pieces.length, { raising: pieces.map(({ way, turn, stood }) => [way, 3, turn, ...(stood ? [stood] : [])]) });
}

/** A building like that, of as many pieces, with loose cloth on it, as `pipeline/camp/wind.py` notes it. */
export function tinyFlagged(pieces: number, wind: readonly (readonly [first: number, x: number, z: number, streams: 0 | 1, far: readonly number[]])[]): Uint8Array {
  return joined(pieces, { raising: Array.from({ length: pieces }, () => ["stand", 3, 0]), wind });
}

/** So many triangles in one mesh, side by side, and what is noted on it. */
function joined(pieces: number, extras: Readonly<Record<string, unknown>>): Uint8Array {
  const corners = Array.from({ length: pieces }, (_, index) => [index, 0, 0, index + 1, 0, 0, index, 1, 0]).flat();
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "joined", mesh: 0, extras }],
    meshes: [{ name: "joined", primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [
      { bufferView: 0, componentType: FLOAT, count: corners.length / 3, type: "VEC3", min: [0, 0, 0], max: [pieces, 1, 0] },
      { bufferView: 1, componentType: UNSIGNED_BYTE, count: corners.length / 3, type: "SCALAR" },
    ],
  };
  return glb(json, [{ data: new Float32Array(corners).buffer, target: ARRAY_BUFFER }, { data: new Uint8Array([...corners.keys()].slice(0, corners.length / 3)).buffer }]);
}

function identity(x = 0, y = 0, z = 0): number[] {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
}

/** A binary glTF: the JSON, with a buffer view for each chunk, and the chunks after it. */
function glb(json: Record<string, unknown>, chunks: readonly Chunk[]): Uint8Array {
  let offset = 0;
  const bufferViews = chunks.map((chunk) => {
    const view = { buffer: 0, byteOffset: offset, byteLength: chunk.data.byteLength, ...(chunk.target ? { target: chunk.target } : {}) };
    offset += padded(chunk.data.byteLength);
    return view;
  });
  const binary = new Uint8Array(offset);
  bufferViews.forEach((view, index) => binary.set(new Uint8Array(chunks[index]!.data), view.byteOffset));
  const text = new TextEncoder().encode(JSON.stringify({ ...json, bufferViews, buffers: [{ byteLength: offset }] }));
  const jsonChunk = new Uint8Array(padded(text.length)).fill(0x20);
  jsonChunk.set(text);
  const total = 12 + 8 + jsonChunk.length + 8 + binary.length;
  const out = new Uint8Array(total);
  const header = new DataView(out.buffer);
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, total, true);
  header.setUint32(12, jsonChunk.length, true);
  header.setUint32(16, 0x4e4f534a, true);
  out.set(jsonChunk, 20);
  const binaryAt = 20 + jsonChunk.length;
  header.setUint32(binaryAt, binary.length, true);
  header.setUint32(binaryAt + 4, 0x004e4942, true);
  out.set(binary, binaryAt + 8);
  return out;
}

function padded(length: number): number {
  return Math.ceil(length / 4) * 4;
}
