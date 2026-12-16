/**
 * What the stage shows: a model, which of its meshes show and in what colours, and other models held
 * at its bones, such as a body dressed, armed and given a hat. A model with no skeleton (a sword alone)
 * is a figure too.
 */
export interface Figure {
  /** Where the model's file is (a GLB). */
  readonly model: string;
  /** The names of the meshes shown; all of them when not given. */
  readonly show?: readonly string[];
  /** Colours by mesh name, as `#rrggbb`, laid over the meshes' own. */
  readonly tints?: Readonly<Record<string, string>>;
  readonly attached?: readonly Attachment[];
  /** Words shown over the figure, such as its name. */
  readonly label?: string;
}

/** A model held at a bone of a figure's skeleton, such as a sword at the right hand. */
export interface Attachment {
  readonly model: string;
  readonly bone: string;
  /** How it sits there: turned about the bone's own axes, in degrees, then moved along them, in metres. As modelled when not given. */
  readonly turn?: Xyz;
  readonly offset?: Xyz;
}

/** Three numbers along x, y and z. */
export type Xyz = readonly [number, number, number];

/** Reads a model's file. Over HTTP in the editor, from memory in tests. */
export type ModelLoader = (url: string) => Promise<ArrayBufferView>;
