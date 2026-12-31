import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import { isStanding } from "../../../application/view/battle/battlePicture";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import { Vector3 } from "../../space/vector3";
import type { Spot } from "../blood/spatter";
import type { StageFrame } from "../boardStage";
import type { Puff } from "../crowd/shots/powder";
import type { GlowingPiece } from "../stage/scenery/glowingPieces";
import { isAblaze } from "../stage/scenery/glowingPieces";
import { BloodyFeet } from "./bloodyFeet";
import type { BattleComponents, InBattle } from "./components";
import { BattleBearers } from "./components";
import { FireSmoke } from "./fireSmoke";
import { LampLight } from "./lampLight";

/** How high the middle of somebody is who stands, and of one who lies, in metres. */
const MIDDLE = { standing: 1, lying: 0.25 } as const;

/** What a battle's systems go by beside the frame: the blood that lies on its board, the spot its viewer looks at, and who is in view. */
export interface AroundBoard {
  readonly blood: readonly Spot[];
  readonly aim: Point;
  readonly shows: (at: Point) => boolean;
}

/**
 * The systems of a battle and those they look for: it says who on the board has which components, has each system follow that once a
 * frame, and tells what there is to draw of what came of it. A new system is a line here, and its component one in `components.ts`.
 */
export class BoardSystems {
  private readonly bearers = new BattleBearers();
  private readonly bloodyFeet = new BloodyFeet();
  private readonly fireSmoke = new FireSmoke();
  private readonly systems = [new LampLight(), this.bloodyFeet, this.fireSmoke] as const;
  /** The board whose lamps and fires are lit, and those. */
  private kindled: { readonly board: BoardPicture; readonly glowing: readonly InBattle[] } | null = null;
  private board: BoardPicture | null = null;
  private blood: { readonly lying: readonly Spot[]; readonly bearer: InBattle } = { lying: [], bearer: spilled([]) };

  /** These light this board from now on. */
  kindle(board: BoardPicture, glowing: readonly GlowingPiece[]): void {
    this.kindled = { board, glowing: glowing.map(alight) };
  }

  /** The battle is so many seconds further. */
  follow({ field: { fighters, board } }: Pick<StageFrame, "field">, { blood, aim, shows }: AroundBoard, seconds: number): void {
    if (board !== this.board) this.clean();
    this.board = board;
    if (blood !== this.blood.lying) this.blood = { lying: blood, bearer: spilled(blood) };
    const glowing = this.kindled?.board === board ? this.kindled.glowing : [];
    const people = fighters.filter(({ at }) => shows(at)).map((fighter): InBattle => {
      const { id, at } = fighter;
      const middle = isStanding(fighter) ? MIDDLE.standing : MIDDLE.lying;
      return { id, components: { treads: { at }, catchesLight: { at: new Vector3(at.x, heightOf(at) + middle, at.z) } } };
    });
    this.bearers.settle([...glowing, this.blood.bearer, ...people]);
    this.fireSmoke.lookAt(aim);
    for (const system of this.systems) system.follow(this.bearers, seconds);
  }

  /** What has come off on feet and what they left is gone, as when the battle goes back to an earlier moment. */
  clean(): void {
    this.bloodyFeet.clean(this.bearers);
  }

  /** On whom light of a lamp or a fire falls, and from where. */
  get lit(): readonly BattleComponents["lit"][] {
    return this.bearers.bearing("lit").map(({ says }) => says);
  }

  get prints(): readonly Spot[] {
    return this.bloodyFeet.prints;
  }

  /** The smoke and the sparks over fires. */
  get smoke(): readonly Puff[] {
    return this.fireSmoke.puffs;
  }
}

const alight = ({ colour, light, reach, fires }: GlowingPiece, index: number): InBattle => ({
  id: `light ${index}`,
  components: { shines: { at: light, colour, reach }, burns: fires.filter(isAblaze) },
});

/** All blood that lies there, as one bearer: only what is wet comes off on feet. */
const spilled = (lying: readonly Spot[]): InBattle => ({
  id: "spilled blood",
  components: { stains: lying.filter(({ of }) => of.wet).map(({ x, y, z, length, of }) => ({ of, at: { x, y, z }, wide: length })) },
});
