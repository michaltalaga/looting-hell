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
  /** Whoever comes home from Hell on foot has to say before them whether there is anything to declare: what they ask, and what they say once they have stamped the answer. */
  readonly inspects: { readonly asks: string; readonly concludes: string };
  /** Something shut that the player may try to open: what they are offered as they point at it. Only where somebody stays in it: nobody is offered an empty cage. */
  readonly opens: { readonly offer: string };
  /** Somebody who won't have what they are in opened, and says so to whoever tries: that is no further from them than this, in metres. */
  readonly staysIn: { readonly within: number };
}

export type ComponentName = keyof ComponentKinds;

/** Where at its bearer a component is, if not where its bearer itself is, and at which levels of a building, if not at all of them. */
interface Placed {
  readonly beside?: Beside;
  readonly levels?: readonly number[];
}

export type Component<Name extends ComponentName> = ComponentKinds[Name] & Placed;

/** All that one bearer has, by name: each once, or several of a kind, each at a place of its own. */
export type Components = { readonly [Name in ComponentName]?: Component<Name> | readonly Component<Name>[] };

/** Every component there is: the content may name no other. */
export const COMPONENTS: Readonly<Record<ComponentName, true>> = { distracts: true, distractible: true, buys: true, inspects: true, opens: true, staysIn: true };
