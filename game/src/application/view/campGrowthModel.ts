/** Somebody who has turned up in the camp and waits on the spot where they want something built. */
export interface WaitingModel {
  readonly villagerId: string;
  readonly name: string;
  readonly trade: string;
  /** What they say of it. */
  readonly asks: string;
  /** What is still missing for it, or that nothing is, in a few words. */
  readonly needs: string;
  /** Whether they turned up as the band last came home. */
  readonly isNew: boolean;
  /** What they have to be brought out of hell first; null where gold is all it takes. */
  readonly thing: ThingForCamp | null;
}

/** A thing out of hell that the camp is built with. */
export interface ThingForCamp {
  readonly lootId: string;
  readonly name: string;
  /** The prop it is drawn as. */
  readonly propId: string;
  /** Whether the band has brought it. */
  readonly isHere: boolean;
}

/** Where a camp that moves down the road as it grows stands now. */
export interface CampPlaceModel {
  /** Which of its places that is, counted from the gate of hell. */
  readonly site: number;
  /** Whether anybody has turned up in it yet: until then there is no camp, and the band stands right before the gate of hell. */
  readonly hasCamp: boolean;
  /** How many of the band's dead, the first of them, lie by the gate and not in the camp's cemetery. */
  readonly leftAtGate: number;
  readonly hasCemetery: boolean;
}
