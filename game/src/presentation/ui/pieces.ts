import type { FigureModel } from "../../application/view/figureModel";
import type { Intent } from "../../application/view/intent";
import type { ActionModel, BadgeModel } from "../../application/view/viewModel";
import type { About, Button, ButtonMeaning, Checkbox, Child, Dialog, Drawn, Entry, Fold, IconId, Link, Live, Over, PartIs, Picture, PieceOf, Slider, Tray } from "./piece";

// The words that screens are written in: each makes one piece.

type MakePart = (about?: About, ...within: readonly Child[]) => PieceOf<"part">;
const partThatIs = (is: PartIs): MakePart => (about = {}, ...within) => ({ kind: "part", is, ...about, within });

export const box = partThatIs("box");
export const line = partThatIs("line");
export const card = partThatIs("card");
export const section = partThatIs("section");
export const head = partThatIs("head");
export const foot = partThatIs("foot");
export const menu = partThatIs("menu");
export const group = partThatIs("group");
export const list = partThatIs("list");
export const ranking = partThatIs("ranking");
export const item = partThatIs("item");
export const title = partThatIs("title");
export const heading = partThatIs("heading");
export const paragraph = partThatIs("paragraph");
export const strong = partThatIs("strong");
export const small = partThatIs("small");
export const status = partThatIs("status");
export const log = partThatIs("log");
export const facts = partThatIs("facts");
export const term = partThatIs("term");
export const value = partThatIs("value");
export const figure = partThatIs("figure");
export const caption = partThatIs("caption");
export const field = partThatIs("field");
export const scrap = partThatIs("scrap");
export const scrapItem = partThatIs("scrap-item");
export const main = partThatIs("main");
export const aside = partThatIs("aside");
export const headline = partThatIs("headline");
export const alert = partThatIs("alert");
export const asked = partThatIs("asked");
export const mark = partThatIs("mark");
export const tooltip = partThatIs("tooltip");
export const ground = partThatIs("ground");
export const table = partThatIs("table");
export const columns = partThatIs("columns");
export const column = partThatIs("column");
export const rows = partThatIs("rows");
export const sum = partThatIs("sum");
export const row = partThatIs("row");
export const rowName = partThatIs("row-name");
export const cell = partThatIs("cell");

/** Things in which a click leaves the keyboard with whatever has it. */
export const leavingKeys = (part: PieceOf<"part">): PieceOf<"part"> => ({ ...part, leavesKeys: true });

type AboutButton = Omit<Button, "meaning" | "within">;

/** A button of the game's interface, in the colour of what a click does. */
export const button = (meaning: ButtonMeaning, about: AboutButton, ...within: readonly Child[]): PieceOf<"button"> => ({ kind: "button", meaning, ...about, within });

/** Something else to click, such as a card: it looks as its name says. */
export const pressable = (about: AboutButton, ...within: readonly Child[]): PieceOf<"button"> => ({ kind: "button", meaning: null, ...about, within });

/** Something that leads to another page. */
export const link = (about: Omit<Link, "within">, ...within: readonly Child[]): PieceOf<"link"> => ({ kind: "link", ...about, within });

/** Tells one intent from another: something to click is found by what it asks for. */
export const keyOf = (intent: unknown): string => JSON.stringify(intent);

/** A button for something the player may ask for; one that can't be asked for now says why to whoever points at it. */
export function actionButton<I = Intent>({ label, enabled, reason, intent }: ActionModel<I>, emit: (intent: I) => void, meaning: ButtonMeaning | null, about: About = {}): PieceOf<"button"> {
  return { kind: "button", meaning, key: keyOf(intent), tip: enabled ? undefined : (reason ?? undefined), ...about, enabled, press: () => emit(intent), within: [label] };
}

export const slider = (about: Slider): PieceOf<"slider"> => ({ kind: "slider", ...about });
export const checkbox = (about: Checkbox): PieceOf<"checkbox"> => ({ kind: "checkbox", ...about });
export const image = (from: string, about: About = {}): PieceOf<"image"> => ({ kind: "image", from, ...about });
export const icon = (shows: IconId, about: About = {}): PieceOf<"icon"> => ({ kind: "icon", shows, ...about });
export const picture = (about: Picture): PieceOf<"picture"> => ({ kind: "picture", ...about });
export const doll = (figure: FigureModel, height: number): PieceOf<"doll"> => ({ kind: "doll", figure, height });
export const drawing = (what: Drawn, key?: string): PieceOf<"drawing"> => ({ kind: "drawing", what, key });
export const fold = (about: Omit<Fold, "within">, ...within: readonly Child[]): PieceOf<"fold"> => ({ kind: "fold", ...about, within });
export const entry = (about: Entry): PieceOf<"entry"> => ({ kind: "entry", ...about });
export const over = (about: Omit<Over, "within">, ...within: readonly Child[]): PieceOf<"over"> => ({ kind: "over", ...about, within });
export const tray = (about: Omit<Tray, "within">, ...within: readonly Child[]): PieceOf<"tray"> => ({ kind: "tray", ...about, within });
export const dialog = (about: Omit<Dialog, "within">, ...within: readonly Child[]): PieceOf<"dialog"> => ({ kind: "dialog", ...about, within });
export const live = (listen: Live["listen"], now: Live["now"], key?: string): PieceOf<"live"> => ({ kind: "live", listen, now, key });

export const badge = ({ tone, text }: BadgeModel): PieceOf<"part"> => line({ name: `badge tone-${tone}` }, text);
