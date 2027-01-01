import type { ComponentsOf } from "../../components/bearers";
import type { Doing } from "../road/gathering";
import type { Beside } from "../road/ground";

/**
 * What somebody or something in the camp may bring into what goes on between them, by name, each with what is said of it.
 * It says only what its bearer is like, never what comes of it: that is up to the system that looks for it.
 */
export interface ComponentKinds {
  /** Something worth a look: whoever comes by so near, in metres, may turn their head to it. */
  readonly distracts: { readonly from: number };
  /** Two with somebody on a stretcher, who can't help looking at what distracts: whom they carry, and whether more of those are brought after them. */
  readonly distractible: { readonly carries: "the dead" | "the wounded"; readonly isFollowed: boolean };
  /** What is carried out of Hell is sold here: it is thrown down before whoever stands here, over so many metres from side to side. */
  readonly buys: { readonly wide: number };
  /** Whoever comes home from Hell on foot has to say before them whether there is anything to declare: what they ask, what is answered by whoever speaks for the band, and what they say once they have stamped that. */
  readonly inspects: { readonly asks: string; readonly answered: string; readonly concludes: string };
  /** Something shut that the player may try to open: what they are offered as they point at it. Only where somebody stays in it: nobody is offered an empty cage. */
  readonly opens: { readonly offer: string };
  /** Somebody who won't have what they are in opened, and says so to whoever tries: that is no further from them than this, in metres. */
  readonly staysIn: { readonly within: number };
  /** Somebody who doesn't go on with what they are at while they say something: what they do meanwhile. */
  readonly whenSpeaking: { readonly doing: Doing };
  /** Something can be stolen here: which finds, by id, what a thief does to get at them, and whether only while nobody is by, as at a grave: whoever has something to do there does the rest of what they do meanwhile. */
  readonly robbed: { readonly finds: readonly string[]; readonly doing: Doing; readonly whenAlone?: boolean };
  /** Somebody who steals, and what they do with a thing once they have it at home. */
  readonly robs: { readonly atHome: Doing };
  /** A place where a thief puts something down, each for one thing: they fill in the order they are named. */
  readonly hoards: object;
  /** A place where somebody who lives here puts away what the band has brought them, by their id, or where what something is built with is put down, by that building's, each for one thing: they fill in the order they are named. It is where the middle of the thing stands, turned as it is to be seen, with room for them to stand before it. */
  readonly stows: { readonly whose: string };
}

export type ComponentName = keyof ComponentKinds;

/** Where at its bearer a component is, if not where its bearer itself is, and at which levels of a building, if not at all of them. */
interface Placed {
  readonly beside?: Beside;
  readonly levels?: readonly number[];
}

export type Component<Name extends ComponentName> = ComponentKinds[Name] & Placed;

/** Every component with where it is, by name. */
export type PlacedComponents = { readonly [Name in ComponentName]: Component<Name> };

/** All that one bearer has, by name: each once, or several of a kind, each at a place of its own. */
export type Components = ComponentsOf<PlacedComponents>;

/** Every component there is: the content may name no other. */
export const COMPONENTS: Readonly<Record<ComponentName, true>> = { distracts: true, distractible: true, buys: true, inspects: true, opens: true, staysIn: true, whenSpeaking: true, robbed: true, robs: true, hoards: true, stows: true };
