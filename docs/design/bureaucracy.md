# Hell's paperwork

Two of the humorous ideas Michal said go to (30 December 2026), both drolleries (`.claude/rules/drolleries.md`): Hell treats a raid as a matter for its offices, and everybody in it is serious. Everything below that isn't marked as Michal's is Claude's call, not judged by him yet.

## "Looting Hell needs a permit"

The joke is the end: the player collects papers for a whole campaign, gets ready for the largest fight there is, and the paperwork simply works.

- **A notice hangs at the gate of Hell** while Hell asks for a permit. A click walks up to it; it says which of its papers the band has. Without the drollery there is no notice and none of its missions, and papers already won stay in the Reliquary.
- **The papers are won and kept as relics are**: a form, a seal, and for the signature the notary's cut-off hand, which still signs whatever is put before it. Each mission comes only once the one before it is done (`after` on a mission).
- **Guards may ask for a permit** (`asksFor` on a group of a mission's guards). They come up as if to fight, the music stops, they read, the stamp comes down, they step aside. Whoever comes without all of its papers fights them, and so does whoever strikes them once let by. With all guards let by the mission may be finished at once.
- **Two things that know nothing of each other**: a piece of loot says which permit it is a part of, a group of guards which one it asks for, and what goes on in the battle (`game/src/application/battle/tactics/askingForPermit.ts`) looks for the two. Another permit, or guards elsewhere who ask for this one, are lines of content.
- **"The last door" is a battlefield of its own for now.** Once the way down has an end, the mission moves there.

## "Anything to declare?"

- **When**: now and then, a band that carried something large out of Hell is asked at the gate of Hell, on its way home, before whoever wanted something gets it and before anything is sold (`docs/design/camps.md`, "What the band brings home"). By chance only after a battle that killed nobody, as a joke right after a death falls flat.
- **What goes on**: the leader comes up to the desk, or the first who has their arms free, is asked, and shakes their head. Everybody looks at the sky, with paintings and chests in their arms. A long silence, then the stamp. Nobody has to watch: a click or a key takes the viewer away, as from the rest at the gate.
- **The joke is told by what they do.** The only words are the devil's, bare over his head as everybody's are (`.claude/rules/speech.md`): the question, and that there is nothing to declare, as the stamp falls.
- **Nobody loses anything by it**: customs never take or cost anything, so the player isn't punished by a joke.
- **He stays at his desk for good** once he has appeared (Michal, 31 December 2026), beside the road by the gate, nodding off over his forms or going through them, and says something official at a click. He stops the band no more often for that: whether he asks is still up to chance after each battle, or the question wears out, and on any other day they pass him with their arms full. So the question and the desk are two drolleries, the second coming with the first (`follows`).
- Whoever has the component `inspects` is who the band is asked by: another camp puts somebody else there by its content alone.
