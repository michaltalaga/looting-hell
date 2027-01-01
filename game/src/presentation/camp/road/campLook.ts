import type { PartFit } from "../../../domain/model/look";
import type { PropLook } from "../../../domain/model/scenery";
import type { FighterFigure, HeldPart } from "../../battle/fighterFigure";
import { bearing, inBothArms } from "../../battle/fighterFigure";
import type { Components } from "../components/components";
import type { Marker } from "./cemetery";
import type { Sex } from "./eulogy";
import type { BuildingLife, CemeteryLife, Gathering, Scenery, Spot } from "./gathering";
import type { WaitingThere } from "./waitingThere";
import type { Instead, Iron, Pose } from "./poses";

/** A fighter type as it is drawn in camp. */
export interface CampFigure extends FighterFigure {
  /** The model that holds what such a body does in camp, sitting or tending the hurt, as moves of its bones; null for one that only stands about. */
  readonly campClips: string | null;
  /** Whether it is a woman or a man; none: it is neither, as a creature. */
  readonly sex?: Sex | null;
  /** How many times as large it is as its models are made; none: as large. */
  readonly size?: number;
  /** What it does in place of some moves, by their clips, where it lies on something, such as sleeping propped up in a bed where others lie flat; none: it does all of them as everybody does. */
  readonly instead?: Instead;
  /** What it takes up for a move that needs a tool, such as a hammer at an anvil, in place of what it holds otherwise, by the move's clip; none: it does everything with its own. */
  readonly tools?: Readonly<Record<string, readonly HeldPart[]>>;
  /** What is otherwise about it than about people; none: it is built as they are. */
  readonly creature?: CampCreature;
}

/** How a creature is about in a camp. */
export interface CampCreature {
  /** How many rounds of steps it takes a second. */
  readonly rounds: number;
  /** How high it stands, in metres. */
  readonly tall: number;
  /** How it has in its mouth what it brings, whose length lies across its jaws. */
  readonly mouth: PartFit;
}

/** What a figure has in its hands in a pose, or on its back while they are needed, and the pack that stays there whatever the hands do; what it brings is there only as long as its arms are round it, or on the long shovel it bears. */
export function inHands({ held, tools }: Pick<CampFigure, "held" | "tools">, { clip, holds, loaded = false, bears }: Pose): readonly HeldPart[] {
  const isWorn = ({ fitted }: HeldPart) => fitted === "worn";
  const inUse = holds ? (tools?.[clip] ?? held).filter(({ fitted }) => loaded || !fitted || fitted === "slung") : [];
  return [...held.filter(isWorn), ...inUse.filter((part) => !isWorn(part)).map((part) => (bears === "peel" && part.fitted === "hugged" ? aloft(part) : part))];
}

const lifted = new WeakMap<HeldPart, HeldPart>();

/** What somebody brings, on the end of a pole they bear in place of in their arms: the same one each time, as how it is held is worked out once for each. */
function aloft(part: HeldPart): HeldPart {
  const found = lifted.get(part) ?? { ...part, fitted: "aloft" };
  lifted.set(part, found);
  return found;
}

/** A figure that brings this thing in both arms, with what it holds slung on its back all the while; on its own back where it has none of the moves for that. */
export const bringing = (figure: CampFigure, model: string): CampFigure => ({ ...figure, ...(figure.campClips ? inBothArms : bearing)(figure, model) });

/** A figure that brings this thing to where it is to stand, its front to them all the way: there it looks at whoever comes up to it. */
export const bringingHome = (figure: CampFigure, model: string): CampFigure => ({ ...figure, ...inBothArms(figure, model, true) });

/** Somebody who lives in the camp and is not of the band. */
export interface Villager {
  readonly id: string;
  readonly name: string;
  /** What they are, such as a smith, in a word that stands under their name. */
  readonly trade: string;
  /** What they say to whoever speaks to them, one thing at a time. */
  readonly sayings: readonly string[];
  /** What they say in its place as they measure the living, where they do that. */
  readonly sayingsMeasuring?: readonly string[];
  /** Whether they come to do what the band has nobody left to do, such as carrying its dead, from other camps too; the rest have work of their own. */
  readonly lendsAHand: boolean;
  /** What they bring into what goes on in the camp, wherever they are. */
  readonly components?: Components;
}

/** What says how somebody in the camp is drawn: a fighter or a villager. */
export type Likeness = FighterLikeness | VillagerLikeness;

export interface VillagerLikeness {
  readonly villagerId: string;
}

export interface FighterLikeness {
  /** Their fighter type, by id. */
  readonly recruitId: string;
  /** The injuries they carry for good, by id, which show on their figure; none: they are whole. */
  readonly lastingInjuries?: readonly string[];
}

/** What one warband's camp is made of. Every model is an address the page can read. */
export interface CampLook {
  /** Where the band gathers. */
  readonly gathering: Gathering;
  /** Where it stands right before the gate of Hell while it has no camp yet. */
  readonly beforeCamp: Gathering;
  /** What stands along the road, whoever's camp it is, and places there. */
  readonly roadside: readonly (Scenery | Spot)[];
  /** Where a notice hangs at the gate of Hell, by what it is of, and what it hangs on; null for one that hangs nowhere. */
  noticeAt(noticeId: string): Scenery | null;
  /** The models every camp has: the gate at the road's end, the bridge, a bed, a stretcher and a rope it is let down into a grave by, a plot nobody built on, one being built on, and the long shovel for relics with the board that swings on its end. */
  readonly models: Readonly<Record<"gate" | "bridge" | "bed" | "stretcher" | "rope" | "emptyPlot" | "buildingSite" | "peel" | "peelBoard", string>>;
  /** What whoever has carried off small things has them in, on their back; null: it is seen on nobody. */
  readonly pack: string | null;
  /** The cemetery's models: its gate, one length of its fence, the hole of a grave, the earth thrown out of it and the same back in it, lump by lump, and what lies on a grave for each marker. */
  readonly cemetery: Readonly<Record<"gate" | "fence" | "pit" | "heap" | "earth" | Marker, string>>;
  /** What may lie on an anvil while somebody beats it, each a model made about the spot where the blows fall. */
  readonly anvilWork: Readonly<Record<Iron, readonly string[]>>;
  /** What marks a grave, each kind a thing of its own that somebody can carry. */
  readonly markers: Readonly<Record<Marker, string>>;
  /** What a piece of loot looks like, coin as what it is carried out in, or what the camp's stray brings, by the kind of it; null for what has no model. */
  lootModel(lootId: string): string | null;
  /** What a relic is carried home as and lies in its place as, such as on a cushion; null for what has no model. */
  relicModel(lootId: string): string | null;
  /** What a weapon looks like in the hands of whoever holds it, or null for one nobody is made with. */
  weaponModel(equipmentId: string): string | null;
  /** Where a piece of scenery's model is. */
  readonly sceneryModel: (model: string) => string;
  /** What a piece of scenery is that battlefields have too, by its model: what burns on it, and in which colour; null for what was made for the camp. */
  propLook(model: string): PropLook | null;
  /** A building's model at a level, or null where none was made. */
  buildingModel(buildingId: string, level: number): string | null;
  /** What goes on at a building. */
  lifeAt(buildingId: string): BuildingLife;
  /** How whoever turned up in the camp waits on the plot of what they want built. */
  readonly waiting: WaitingThere;
  /** Who looks after the cemetery. */
  readonly cemeteryLife: CemeteryLife;
  /** Somebody of the villagers, or null for an id none of them has. */
  villager(villagerId: string): Villager | null;
  /** All the villagers who lend a hand, whether or not they live in this camp, by id. */
  readonly lendAHand: readonly string[];
  /** Somebody's figure, or null while there is none: for a fighter, of their type. */
  figureOf(likeness: Likeness): CampFigure | null;
}

/** Where the camp finds what a warband's camp is made of, by its type's id. */
export interface CampLooks {
  lookFor(warbandType: string): CampLook;
}
