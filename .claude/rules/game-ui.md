# Game UI

This is a game, not a web app. Don't design screens as web pages: no plain tables, forms, panels, admin-style dashboards or default browser controls. Menus, the HUD and every panel are themed, graphical game UI that fits the game's art style, the way a video game's interface looks. Show stats and lists as game elements such as cards, slots and icon rows, not as rows of text.

Nothing of a website's frame either (Michal, 2026-12-24): no top bar, no row of steps or links, and no logo of the game while it is played (2026-12-25: it breaks the immersion). The camp is the main screen, and the ways on start from things in it; what is needed everywhere floats over the screen in the HUD (`presentation/ui/parts/hud.ts`): the gold and the options, the way to the main menu among them.

Whatever only an admin is given is marked the same everywhere, the wrench in a dashed frame, and never disturbs a player's layout: the screen looks the same with it or without (Michal, 2026-12-26). Mark it with `forAdmin`, a tray by its button (`"admin"`), and stand it in `adminTools` (`presentation/ui/parts/adminTools.ts`), which lies over the screen, clear of its words and buttons. `expectOverLayout` (`tests/e2e/adminTools.ts`) checks that: a screen with something for an admin calls it.

What an admin is given is one list, `composition/adminOptions.ts`, and who is an admin is decided once, in `composition/adminAccess.ts` (Michal, 2026-12-28: one place controls all of an admin's options, so they are the same on the live site and on his own computer). A new option is a line in that list; no other code asks who plays or where. `adminTools.spec.ts` goes through the screens as an admin of the site, on one's own computer and as a player.

Dragging the mouse selects no words or pictures and picks none up, as it would on a web page (Michal, 2026-12-25); only a field the player types in keeps that. Every page of the game calls `noDragging`, a new one too.

Every screen fits a laptop's window (checked down to 1366 by 633) without scrolling; only a really long list may scroll (Michal, 2026-12-24). A low window makes pictures smaller first, then the gaps, never hides what a player decides by. A new screen joins `tests/e2e/fits.spec.ts`.

An amount of gold is shown as its icon and the number, never with the word "gold" (Michal, 2026-12-26). Texts go on saying "200 gold" (`money`), for screen readers and hover texts, and `withGold` (`presentation/dom/goldText.ts`) draws them; the words of every piece of a screen are drawn so by themselves.

A fighter's, a weapon's or a building's number stands beside its sign, never beside the word (Michal, 2026-12-28), which shows to whoever points at it: `statRow` and `levelPips` (`presentation/ui/parts/`) draw them, from the signs in the warband's UI kit. `docs/design/ui-kits.md`, "Signs". A card of several parts is made of scraps nailed to a board (`scrap` within `on-board`), which are pixel art by themselves where the game is.

Fonts: every word of the game is in one of two (Michal, 2026-12-26), by what it is:

- **Printed: Grenze, `--print`.** Everything the game says: texts, headings, names, numbers, buttons, menus, the titles over a battle. Weight and size tell a heading from a text, never another font.
- **Written by hand: Charm, `--quill`.** Only what somebody in the game's world wrote with a quill: today the missions' sheets, with the bill on them, the map of Hell and a relic's story. In pixel art such a sheet uses `--pixel-quill-16` to `-28`, the same letters cut into pixels (`npm run bake:font`), each shown only at one or two times the size in its name: at any other its pixels blur.

Only `presentation/dom/fonts/fonts.css` names a font; a style asks for a variable or inherits, and a new font is Michal's to pick. A picture holds no words, as they would be in a font of its own: words are real text laid over it, as on the parchments over a battle. Only the game's logo on the title screens is drawn. A sign the fonts lack (an arrow, a star, a tick) is drawn as a shape. `gameFonts.test.ts` checks the styles, and `expectOwnFonts` (`tests/e2e/ownFonts.ts`) what a browser really drew: `expectToFit` calls it, and a screen that isn't checked there calls it itself. The editor, the account page and the privacy page aren't the game and have plain fonts.

The mouse has the game's own cursor (Michal, 2026-12-27): a style asks for `var(--cursor, default)`, `var(--cursor-lit, pointer)` over what a click does something to, or `var(--cursor-hand, pointer)` over a thing of the game's world that one lays hands on (loot, a door), or `var(--cursor-strike, crosshair)` and `var(--cursor-shoot, crosshair)` over whoever a click attacks, never for one of the system's, and every page of the game calls `composeCursor`. `gameCursors.test.ts` checks this; `docs/design/ui-kits.md`, "The mouse cursor".

What shows when the mouse rests on something is the game's own sheet, never the browser's (Michal, 2026-12-28), so nothing has a `title`: give a piece its words with `tip` (an element made by hand, with `setTip`, `presentation/dom/tooltip/`), and the page's one `Tooltip` shows them. A button that can't be pressed says why the same way. `noBrowserTooltips.test.ts` and `expectToFit` check it. `docs/design/ui-kits.md`, "Hover texts".

A button's colour says what a click does (Michal, 2026-12-26): yellow leads on, blue makes or mends, red destroys, dark is back, cancel and the rest. So every button is made by `button(meaning, …)` or `actionButton` (`presentation/ui/pieces.ts`), never styled on its own, and a screen has one yellow one. `docs/design/ui-kits.md`, "Buttons".

Buttons of a whole screen stand in the window's bottom corners (Michal, 2026-12-27): the way back and the rest at the left, the way on at the right. `ways` (`presentation/ui/parts/ways.ts`) puts them there, never a foot of a screen's own; a screen with something down there leaves them `--ways-room`. `docs/design/ui-kits.md`, "Where buttons stand".

What is read at length over a screen, such as the statistics, lies on `largeSheet` (`presentation/ui/parts/largeSheet.ts`): in the middle of the window and as large whatever is on it, as a sheet that changes size at a click annoyed him (Michal, 2026-12-27).

A component's style never counts on coming after another's: common ones are in a layer (`common.css`), which any rule of a component beats, and between two components' rules the weight decides, not the order (`styleOrder.spec.ts`).
