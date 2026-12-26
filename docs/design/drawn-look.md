# Fighters an AI drew

Asked for by Michal on 25 December 2026. The figures made for pixel art looked terrible to him seen large, as when a team is picked before the gate, though fine when small. Of six ways to make them better he liked the one where an AI (FLUX) redraws the 3D figures as pixel art, but its drawings stood still. He asked for it as one more look of the game, to turn such fighters round and see them everywhere, in battle too. It is the look "Drawn", in the options beside 3D and the pixel sizes. Having seen it in the game he didn't like it (26 December 2026); the pixel fighters are made clearer instead (`clearer-pixel-fighters.md`).

- **A drawing on a 3D model.** The AI redraws a picture of the figure seen from four sides, and that is laid back onto the model as its paint. So the fighter turns, walks and strikes as in ordinary 3D, and needs no frames drawn one by one, which an AI can't keep alike.
- **The AI draws over a guide.** It keeps to the shape it is given, but for a slip and a stretch of a few points, which are measured from its outline and undone. A drawing that doesn't lie over the model is refused, never used crooked.
- **What no side shows**, such as the inside of a sleeve, keeps the model's own paint, brought to the drawing's colours of the same stuff nearby.
- **No light falls on a drawing**, as it has its own, drawn in; a dark line round each fighter sets it off from the ground. What fighters hold stays ordinary 3D, as it is shared by all of them.
- **The whole picture is in small squares of few shades**, places too, or the fighters would look pasted into it.
- **Drawings go out of date.** One is of the figure as it was dressed then. A figure dressed anew keeps its old drawing until `pipeline/drawn/make.py` is run again, and one never drawn is shown in ordinary 3D. Making them from the editor waits until Michal keeps the look.

Left to Claude, open to Michal: how large the squares are (2 page pixels), how many shades there are, and how dark the line is.
