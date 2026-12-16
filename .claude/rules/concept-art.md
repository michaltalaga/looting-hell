# Concept art

`concept-art/` holds reference pictures for the game's look: public domain paintings, drawings and prints of Hell, devils and the people of the 1500s (Bosch, Bruegel and their like). Michal asked for it on 2026-12-16 as a trial, to see whether it is any use: keep it to at most 100 pictures.

- Only public domain works, each listed in `concept-art/catalogue.json` with the page it came from, which shows why it is free. A photo or scan of an old painting or print is as free as the work itself (Wikimedia Commons' rule, and EU law since Directive 2019/790, Article 14).
- A picture is a JPEG with a lower-case name, its long side at most 2200 px, so the repository stays small.
- It is seen in the content editor's gallery (`npm run admin`, then Concept art). The gallery knows no game: the kinds it sorts pictures into are data in the catalogue.
- Sources: Wikimedia Commons, and the Met's open access collection (CC0), whose API and images the looting-hell cloud environment reaches quickly; Commons only slowly (see `docs/memory.md`).
