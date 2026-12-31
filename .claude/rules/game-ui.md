# Game UI

This is a game, not a web app. Don't design screens as web pages: no plain tables, forms, panels, dashboards or default browser controls. Every menu and panel is graphical game UI that fits the game's art, and stats and lists are cards, slots and icon rows, not rows of text.

- **Nothing of a website's frame** (Michal, 2026-12-24): no top bar, no row of steps or links, and no logo while the game is played, as it breaks the immersion. What is needed everywhere floats over the screen in the HUD.
- **Every screen fits a laptop's window without scrolling** (Michal, 2026-12-24; checked down to 1366 by 633); only a really long list may scroll. A low window makes pictures smaller first, then the gaps, and never hides what a player decides by. A new screen joins `tests/e2e/fits.spec.ts`.
- **Whatever only an admin is given is marked the same everywhere**, a wrench in a dashed frame, and never moves a player's layout (Michal, 2026-12-26): use `forAdmin` and `adminTools`, and check it with `expectOverLayout`.
- **What an admin is given is one list**, `composition/adminOptions.ts`, and who is one is decided once, in `composition/adminAccess.ts` (Michal, 2026-12-28, whose options differed on the live site). No other code asks who plays or where.
- **Dragging the mouse selects nothing and picks nothing up** (Michal, 2026-12-25): every page calls `noDragging`.
- **An amount of gold is its icon and the number**, never the word (Michal, 2026-12-26): texts say `money`, and the pieces draw it.
- **A number stands beside its sign, never beside the word** (Michal, 2026-12-28): `statRow` and `levelPips`. `docs/design/ui-kits.md`, "Signs".
- **A button's colour says what a click does**, so every button is made by `button(meaning, …)` or `actionButton`, never styled on its own, and a screen has one yellow one. `docs/design/ui-kits.md`, "Buttons".
- **Buttons of a whole screen stand in the window's bottom corners**: `ways` puts them there, never a foot of a screen's own. `docs/design/ui-kits.md`, "Where buttons stand".
- **What shows when the mouse rests on something is the game's own sheet**, so nothing has a `title`: use `tip`. A button that can't be pressed says why the same way. `docs/design/ui-kits.md`, "Hover texts".
- **The mouse has the game's own cursor**: a style asks for one of its `--cursor…` variables, never for one of the system's, and every page calls `composeCursor`. `docs/design/ui-kits.md`, "The mouse cursor".
- **What is read at length over a screen** lies on `largeSheet`, as large whatever is on it: a sheet that changes size at a click annoyed him (Michal, 2026-12-27).
- **A component's style never counts on coming after another's**, as the order differs between `npm start` and the built game: common ones are in a layer (`common.css`), and between two components' rules the weight decides.

## Fonts

Every word is in one of two (Michal's picks, 2026-12-25 to 27):

- **Printed: Grenze, `--print`**, for everything the game says. Weight and size tell a heading from a text, never another font.
- **Written by hand: Charm, `--quill`**, only for what somebody in the game's world wrote with a quill. On a sheet in pixel art it is `--pixel-quill-16` to `-28`, each shown only at one or two times the size in its name, or its pixels blur. (Jim Nightshade, his first pick, broke into dots there.)

Only `presentation/dom/fonts/fonts.css` names a font, and a new one is Michal's to pick. A picture holds no words, but for the game's logo: words are real text laid over it. A sign the fonts lack is drawn as a shape. `expectOwnFonts` checks what a browser really drew. The editor, the account page and the privacy page have plain fonts.
