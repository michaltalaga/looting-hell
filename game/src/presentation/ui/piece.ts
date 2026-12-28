import type { FigureModel } from "../../application/view/figureModel";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { Place } from "./place";

/**
 * A piece of what there is on a screen: a card, a text, a button and what a click on it does. A screen is a function from its
 * model to such pieces and knows nothing of what draws them (`surface.ts`), so another engine could draw the same screens.
 */
export type Piece = PieceOf<keyof PieceKinds>;
export type PieceOf<Kind extends keyof PieceKinds> = { readonly [Each in Kind]: PieceKinds[Each] & { readonly kind: Each } }[Kind];

/** What there may be on a screen, by kind: a new one is a line here, and what draws it has to know it from then on. */
export interface PieceKinds {
  readonly part: Part;
  readonly button: Button;
  readonly link: Link;
  readonly slider: Slider;
  readonly checkbox: Checkbox;
  readonly image: Image;
  readonly icon: Icon;
  readonly picture: Picture;
  readonly doll: Doll;
  readonly drawing: Drawing;
  readonly fold: Fold;
  readonly entry: Entry;
  readonly over: Over;
  readonly tray: Tray;
  readonly dialog: Dialog;
  readonly live: Live;
}

/** What may stand in a piece: other pieces, and words, in which every sum of gold is shown by its sign. Nothing where something isn't there just now. */
export type Child = Piece | string | null | undefined | false;

/** What may be said of any piece. */
export interface About {
  /** What it is on its screen, by which whatever draws it knows how it looks and where it stands; several names, parted by spaces, where all of them hold. */
  readonly name?: string | undefined;
  /** Which one it is among those beside it, so that it stays itself as they change places. Something to click is given the keyboard's focus by it. */
  readonly key?: string | undefined;
  /** What it is called, for whoever has the screen read to them. */
  readonly label?: string | undefined;
  /** What whoever points at it is told of it. */
  readonly tip?: string | undefined;
  /** Whether it is left out where the screen is read to somebody, as something beside it says the same. */
  readonly unread?: boolean | undefined;
  /** Whether something is under way there, during which nothing in it can be asked for. */
  readonly isBusy?: boolean | undefined;
  /** Whether whoever has the screen read to them is told what is in it as it changes. */
  readonly isTold?: boolean | undefined;
  /** What a program that goes through the screens finds it by, such as `{ recruit: "archer" }`. */
  readonly marks?: Readonly<Record<string, string>> | undefined;
  /** Numbers that its look goes by, such as how long a bar is. */
  readonly amounts?: Readonly<Record<string, number>> | undefined;
  /** Colours that its look goes by, by what each is for, such as that of a fighter's side. */
  readonly colours?: Readonly<Record<string, string>> | undefined;
  /** The picture of what it is printed on, where that shows through the ink. */
  readonly printedOn?: string | undefined;
}

/**
 * What a part of a screen is: `box` and `line` hold others, one under another or in a line of text; `main`, `card`, `section`, `head`,
 * `foot`, `menu` and `aside` are what they are called; `scrap` and, in a list, `scrap-item` are sheets of their own that a card is nailed
 * together of; `group` holds things to choose from; `headline`, `title` and `heading` stand over the rest, as `paragraph`, `strong`,
 * `small`, `status` (told as it changes), `log` (each new line of it told) and `alert` (told at once) are texts; `asked` has something asked of the player before all else; a `mark` is a sign that says by its label what it stands for;
 * a `tooltip` tells more of something for as long as it is pointed at; a `ground` is the bare sheet that something else lies on; `facts` are numbers, a `term` and its `value` each; a `figure` has a `caption`; a `field` is something to set with its name; a
 * `table` has `columns` at its head, a `row` with a `column` each, its `rows` and, under them, its `sum`, each `row` a `row-name` and a `cell`.
 */
export type PartIs =
  | "box"
  | "line"
  | "main"
  | "card"
  | "scrap"
  | "scrap-item"
  | "section"
  | "head"
  | "foot"
  | "menu"
  | "aside"
  | "group"
  | "list"
  | "ranking"
  | "item"
  | "headline"
  | "title"
  | "heading"
  | "paragraph"
  | "strong"
  | "small"
  | "status"
  | "log"
  | "alert"
  | "asked"
  | "mark"
  | "tooltip"
  | "ground"
  | "facts"
  | "term"
  | "value"
  | "figure"
  | "caption"
  | "field"
  | "table"
  | "columns"
  | "column"
  | "rows"
  | "sum"
  | "row"
  | "row-name"
  | "cell";

/** A part of a screen with others in it. */
export interface Part extends About {
  readonly is: PartIs;
  readonly within: readonly Child[];
  /** Whether a click on anything in it leaves the keyboard with whatever has it, such as the board of a battle. */
  readonly leavesKeys?: boolean | undefined;
  /** What a click on it does, where that isn't on something in it that a click does something with; for the mouse alone, as something in it does the same. */
  readonly press?: (() => void) | undefined;
  /** What Escape does while the keyboard is at something in it. */
  readonly escape?: (() => void) | undefined;
  /** Told as the mouse comes over it and as it leaves. */
  readonly point?: Pointed | undefined;
  /** What any click on it and any key does, in place of all else, for as long as it says so. */
  readonly anything?: (() => void) | undefined;
  /** Has whoever holds this know where it stands. */
  readonly place?: Place | undefined;
  /** What all of it is written on, such as a parchment, where that has a drawer of its own. */
  readonly ground?: Drawn | undefined;
}

/**
 * What a click on a button does, told by its colour alike on every screen (`docs/design/ui-kits.md`, "Buttons"):
 * `onward` leads on, to what the screen is for, and stands alone on it; `make` creates or mends something; `destroy`
 * loses something for good; `other` is all the rest, such as the way back.
 */
export type ButtonMeaning = "onward" | "make" | "destroy" | "other";

/** What was held down as something was clicked. */
export interface Held {
  readonly shift: boolean;
}

/** What something is pointed at by: the mouse, or the keyboard once it is there. */
export type PointedBy = "mouse" | "keys";
/** Told as something begins to be pointed at and as it no longer is, also because it is gone. */
export type Pointed = (isPointedAt: boolean, by: PointedBy) => void;

/** Something to click. */
export interface Button extends About {
  /** What a click does; none for what looks as its name says, such as a card to pick or an admin's tool. */
  readonly meaning: ButtonMeaning | null;
  readonly within: readonly Child[];
  readonly press: (held: Held) => void;
  /** What two clicks in a row do besides, and one with the other button. */
  readonly pressTwice?: (() => void) | undefined;
  readonly pressOther?: (() => void) | undefined;
  readonly point?: Pointed | undefined;
  /** Whether it can be clicked now. */
  readonly enabled?: boolean | undefined;
  /** Whether it looks as if it couldn't be clicked, though it is still to be pointed at, as it tells something. */
  readonly isSpent?: boolean | undefined;
  /** Whether it is the one chosen, or on, where a click chooses or turns something on. */
  readonly isOn?: boolean | undefined;
  /** Whether what a click unfolds is open. */
  readonly isOpen?: boolean | undefined;
  /** Whether it leads away from the tray it stands in, which closes first. */
  readonly leaves?: boolean | undefined;
}

/** Something to click that leads to another page. */
export interface Link extends About {
  readonly to: string;
  readonly within: readonly Child[];
  /** Whether it leads to the page this is. */
  readonly isHere?: boolean | undefined;
}

/** An amount to set, from nothing to `most`. */
export interface Slider extends About {
  readonly value: number;
  readonly most: number;
  readonly change: (value: number) => void;
}

/** Something to tick. */
export interface Checkbox extends About {
  readonly isOn: boolean;
  readonly turn: (on: boolean) => void;
}

/** A picture there is a file of. */
export interface Image extends About {
  readonly from: string;
}

/** A small sign that stands for something. */
export interface Icon extends About {
  readonly shows: IconId;
}

/** The signs there are: of gold, beside a sum or large, of the options, of what is an admin's, of the way on, of the way back in time, of danger and of how much more of it there might be, of a mouse and what is used on it, and those a warband has for something, such as one of a fighter's numbers, by its id. */
export type IconId = "gold" | "gold-large" | "options" | "admin" | "onward" | "earlier" | "danger" | "no-danger" | "mouse-left" | "mouse-wheel" | "mouse-right" | `sign-${string}`;

/** How wide and high a picture is, in points, or its place on the screen, in the screen's own pixels. */
export interface PictureSize {
  readonly width: number;
  readonly height: number;
}

/** Where a picture is to go. */
export interface PictureRoom {
  /** Whether whoever asked for the picture still has a place for it. */
  isWanted(): boolean;
  /** How large that place is now; null while it isn't seen. */
  sizeNow(): PictureSize | null;
  /** The same, once the screen has laid it out and what is round it has settled; at once if there is a picture of that size already, which `isThere` says. */
  laidOut(isThere?: (size: PictureSize) => boolean): Promise<PictureSize>;
  /** How many dots of the screen there are now to one of those pixels: a sharper one, such as a second one the window is moved to, has more in a place of the same size. */
  sharpness(): number;
  /** Whether nobody looks at that place yet, so that others may go first. */
  readonly isAhead?: boolean;
}

/** What a moving picture is drawn on, by whatever draws in 3D: which kind it is, only what shows the pieces and what draws on it know. */
export interface Canvas {
  readonly width: number;
  readonly height: number;
}

/** Something pictured that stands there to be turned round and looked at from every side. */
export interface Turntable {
  /** Draws it for a place of this size, turned this many degrees from how its picture shows it, as if by the hand of somebody who pushes what is nearest to the right; resolves once it is drawn there. */
  draw(turned: number, onto: Canvas, size: PictureSize): Promise<void>;
  /** Nobody looks at it any more. */
  leave(): void;
}

/** A picture that is taken once it is asked for, such as of a fighter as they look now. */
export interface Picture extends About {
  /** All that it depends on: a picture of the same isn't taken again. */
  readonly of: readonly unknown[];
  /** Takes it to fit this room; null where it can't be, and then something stands in for it. */
  readonly take: (room: PictureRoom) => Promise<string | null>;
  readonly standIn?: Child;
  /** Has what it shows stand there, where the player may turn it round by hand; null where that can't be. */
  readonly stand?: () => Promise<Turntable | null>;
}

/** A fighter as a small painted figure in their look's colours. */
export interface Doll {
  readonly key?: string | undefined;
  readonly figure: FigureModel;
  /** In the screen's own pixels. */
  readonly height: number;
}

/** Something that whatever draws the interface has a drawer of its own for, such as a scene in 3D or a map drawn by hand: a screen only says where it stands. Another one is another object. */
export interface Drawing {
  readonly key?: string | undefined;
  readonly what: Drawn;
}

/** What only its own drawer knows how to draw. */
export interface Drawn {
  readonly isDrawn: true;
}

/** Things folded away under a heading, which a click opens and closes. */
export interface Fold extends About {
  readonly heading: string;
  /** What its heading looks like, as a name says it. */
  readonly headingName?: string;
  readonly within: readonly Child[];
  /** Whether it is open to begin with. */
  readonly isOpen?: boolean;
  /** Which others it belongs to: opening one of them closes the rest. */
  readonly among?: string;
}

/** Something to write, such as a name, and what is done with it once it is entered. */
export interface Entry extends About {
  /** What stands there to begin with. */
  readonly value: string;
  /** The most letters it may have. */
  readonly longest: number;
  /** What is on its button. */
  readonly enters: string;
  readonly enter: (value: string) => void;
}

/**
 * Something to read, laid over what comes before it, which stays in sight round it but out of reach: Escape or a click beside
 * it closes it, as something on it does. The keyboard goes to it as it opens, and back to what had it as it closes.
 */
export interface Over extends About {
  readonly label: string;
  /** What on it the keyboard goes to, by its key. */
  readonly first?: string | undefined;
  readonly close: () => void;
  readonly within: readonly Child[];
}

/** A button that opens a tray of things laid over the screen, such as the options. It stays open while what is in it changes; the button, Escape or a click anywhere else closes it. With nothing in it there is nothing to open. */
export interface Tray extends About {
  /** Which tray it is. */
  readonly name: string;
  /** What it is called; whoever points at its button is told of that too, where there is no `tip` that says more. */
  readonly heading: string;
  /** What is on the button. */
  readonly face: readonly Child[];
  readonly within: readonly Child[];
  /** How its button looks: as one of the game's, by what a click does, or as an admin's tool; as its name says otherwise. */
  readonly button?: ButtonMeaning | "admin";
  /** Told as it is opened and as it is closed. */
  readonly opened?: (isOpen: boolean) => void;
}

/** Something laid over all of a page until it is done with: by what is on it, by a click beside it or by Escape. Meanwhile every key is its own. */
export interface Dialog extends About {
  readonly within: readonly Child[];
  readonly close: () => void;
}

/** A piece that changes by itself, such as an option that may be set elsewhere too, while the rest of the screen stays as it is. */
export interface Live {
  readonly key?: string | undefined;
  /** What it is now. */
  readonly now: () => Piece;
  /** Calls whenever that has changed, until it is told to stop. */
  readonly listen: (changed: () => void) => Unsubscribe;
}
