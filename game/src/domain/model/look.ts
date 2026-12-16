/**
 * How a fighter type looks: the body it is built on, its skin, the parts it wears and holds, and
 * the colours of its clothes. Content, edited in the content editor; ids name bodies and parts.
 */
export interface FighterLook {
  readonly body: string;
  readonly skin: string;
  /** A head part in place of the body's own head, the word "headless", or null for its own. */
  readonly head: string | null;
  readonly hat: string | null;
  readonly rightHand: string | null;
  readonly leftHand: string | null;
  readonly back: string | null;
  /** The colour of each layer of clothing worn, or null where it isn't worn. */
  readonly clothes: Readonly<Record<string, string | null>>;
}
