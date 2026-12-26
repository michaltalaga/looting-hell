# Game UI

This is a game, not a web app. Don't design screens as web pages: no plain tables, forms, panels, admin-style dashboards or default browser controls. Menus, the HUD and every panel are themed, graphical game UI that fits the game's art style, the way a video game's interface looks. Show stats and lists as game elements such as cards, slots and icon rows, not as rows of text.

Nothing of a website's frame either (Michal, 2026-12-24): no top bar, no row of steps or links, and no logo of the game while it is played (2026-12-25: it breaks the immersion). The camp is the main screen, and the ways on start from things in it; what is needed everywhere floats over the screen in the HUD (`presentation/dom/hud.ts`): the gold and the options, the way to the main menu among them. Tools for whoever makes the game stay apart from a player's, in the top left corner.

Dragging the mouse selects no words or pictures and picks none up, as it would on a web page (Michal, 2026-12-25); only a field the player types in keeps that. Every page of the game calls `noDragging`, a new one too.

Every screen fits a laptop's window (checked down to 1366 by 633) without scrolling; only a really long list may scroll (Michal, 2026-12-24). A low window makes pictures smaller first, then the gaps, never hides what a player decides by. A new screen joins `tests/e2e/fits.spec.ts`.

An amount of gold is shown as its icon and the number, never with the word "gold" (Michal, 2026-12-26). Texts go on saying "200 gold" (`money`), for screen readers and tooltips, and `withGold` (`presentation/dom/goldText.ts`) draws them; buttons and badges do so by themselves.
