import type { Mesh } from "@babylonjs/core";

/**
 * What the stage shows: a model, which of its meshes show and in what colours, and other models held
 * at its bones, such as a body dressed, armed and given a hat. A model with no skeleton (a sword alone)
 * is a figure too. Whoever makes figures may give them more than this for the looks that they make too:
 * a look is handed each figure as it was made.
 */
export interface Figure {
  /** Where the model's file is (a GLB). */
  readonly model: string;
  /** The names of the meshes shown; all of them when not given. */
  readonly show?: readonly string[];
  /** The names of meshes left out, of the figure's own model and of those it wears: the skin under a sleeve, the hair under a hat. */
  readonly hide?: readonly string[];
  /** Colours by mesh name, as `#rrggbb`, laid over the meshes' own. */
  readonly tints?: Readonly<Record<string, string>>;
  /** Whether colours come out as a colour picker shows them. Otherwise they come out lighter, as the game draws the first fighters' looks. */
  readonly exactColours?: boolean;
  /** Models made on the same skeleton that move with the figure, such as its head, its hair and each of its clothes. */
  readonly worn?: readonly Worn[];
  /** How far each shape its models can take is taken, from 0 to 1, by the shape's name, such as how stout it is. */
  readonly shapes?: Readonly<Record<string, number>>;
  readonly attached?: readonly Attachment[];
  /** The kind of scenery it is, such as a building, where it is a piece of it: a look may draw scenery by materials of its own. */
  readonly scenery?: string;
  /** What lies in it that is drawn by code rather than read from a file, such as the water in a pool. It casts no shadow. */
  readonly surfaces?: readonly Surface[];
  /** It only stands by to show how big the others are: it stays at rest, and none of its moves are offered. */
  readonly forScale?: boolean;
  /** What the figure itself is when it is pointed at, by the name its maker gives; nothing is found there when not given. What it wears and holds have names of their own. */
  readonly part?: string;
  /** What each of the pieces that its model is joined of is when it is pointed at, by the piece's name, where the model says which of its triangles are of which piece. */
  readonly pieces?: Readonly<Record<string, string | undefined>>;
  /** The model it stands on, where its own is made anew whenever something on it changes: figures on the same bodies are looked at from where the camera was left. */
  readonly body?: string;
  /** Words shown over the figure, such as its name. */
  readonly label?: string;
  /** The moves it is shown making, leaving out those whose clip it lacks; every clip it has when none are left. */
  readonly moves?: readonly FigureMove[];
  /** The moves it is shown making that no clip holds, the first of them from the start. */
  readonly worked?: readonly WorkedMove[];
  /** The model that stood in its place before it, out of sight unless a worked move shows it. */
  readonly before?: string;
}

/** A surface drawn by code: the material a look has for it, by its name, and its shape, given to a mesh made for it. */
export interface Surface {
  readonly material: string;
  /** What its shape was made from, as words: a surface of other words is drawn anew. */
  readonly madeFrom: string;
  applyTo(mesh: Mesh): void;
}

/** Something a figure can be shown doing. */
export interface Move {
  /** What the move is for, the same for every figure, whatever clip shows it: one asked to attack stabs, another shoots. */
  readonly id: string;
  /** What it is called where it is chosen. */
  readonly label: string;
  /** What its button says in place of that, where it is only another way of making the move before it. */
  readonly short?: string;
}

/** A move that a clip shows, such as a walk or a blow. */
export interface FigureMove extends Move {
  /** The clip that shows it. */
  readonly clip: string;
  /** It comes to an end, as a blow or a fall does: the figure stays so a moment before it is made again. Otherwise it goes on and on. */
  readonly ends?: boolean;
}

/** A move worked out by code on the figure's own mesh, such as a building going up. */
export interface WorkedMove extends Move {
  /** Begins it, on the mesh and on the one that stood there before it, where there is one: made again from the start each time. */
  begin(mesh: Mesh, before: Mesh | null): Working;
}

/** A worked move being made. */
export interface Working {
  /** Moves it on by so many seconds, and says whether it goes on. */
  update(seconds: number): boolean;
  /** Leaves the meshes as they were made. */
  end(): void;
}

/** A model skinned to a figure's skeleton: its bones follow the figure's of the same names. */
export interface Worn {
  readonly model: string;
  /** What it is when it is pointed at, as a figure's. */
  readonly part?: string;
  /** Colours by mesh name, as the figure's own. */
  readonly tints?: Readonly<Record<string, string>>;
}

/** A model held at a bone of a figure's skeleton, such as a sword at the right hand. */
export interface Attachment {
  readonly model: string;
  readonly bone: string;
  /** What it is when it is pointed at, as a figure's. */
  readonly part?: string;
  /** How it sits there: turned about the bone's own axes, in degrees, then moved along them, in metres. As modelled when not given. */
  readonly turn?: Xyz;
  readonly offset?: Xyz;
  /** What the figure is shown for: the camera starts close to it, rather than taking in the whole figure. */
  readonly inFocus?: boolean;
  /** It is what the weapon it holds shoots, such as an arrow: there only while a move has it in the hand or on the weapon, whose string goes with it. */
  readonly loaded?: boolean;
}

/** Three numbers along x, y and z. */
export type Xyz = readonly [number, number, number];

/** Reads a model's file. Over HTTP in the editor, from memory in tests. */
export type ModelLoader = (url: string) => Promise<ArrayBufferView>;
