import type { Choice, ChoiceOption } from "./choiceOption";

/** A look to choose: its name, and a picture in it if there is one. */
export interface LookChoice extends Choice {
  readonly name: string;
  readonly picture: string | null;
}

/** How the whole game is drawn, such as in ordinary 3D or as pixel art, for whoever draws in it but doesn't choose it. */
export type GameLook = Pick<ChoiceOption<Choice>, "chosen" | "listen">;
