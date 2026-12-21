"""Makes Pixal3D's four pictures from FLUX's 2x2 sheet of a figure's views (front, the side it faces left in, back,
the side it faces right in): the sheet is split where it is emptiest near its middle, each figure cut out of its
background, and all four framed at one scale (their largest extent, a person's height or a dog's length) and centred.
Also leaves views.png, the four side by side, for the editor to show. The guide's clay views, which the sheet was
drawn over, tell the cut-out which closed-in gaps are the figure's own (a white coif's top) and which are background.

Usage: blender --background --python prepare_views.py -- <sheet.png> <guide prefix> <out folder>
(the guide prefix is clay_views.py's, of the body the sheet was drawn over)
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parent.parent))

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402

import blib  # noqa: E402
from cutout import background_colour, figure_alpha  # noqa: E402

SEARCH = 0.12  # share of the side searched either side of the middle for the emptiest line
FIGURE_DIFFERENCE = 40  # summed channel difference from the background that marks the figure when splitting
SIDE = 1024  # Pixal3D reads pictures of this size
FILL = 0.85  # the largest extent of all four views as a share of the side
SOLID = 8  # alpha above which a pixel is the figure, for its box
STRIP_GREY = (200, 200, 200)
GUIDE_CELLS = 2  # the guide's views, two by two, in the sheet's order
GUIDE_SOLID = 128


def emptiest(counts: np.ndarray, size: int) -> int:
    lo, hi = int(size * (0.5 - SEARCH)), int(size * (0.5 + SEARCH))
    return lo + int(np.argmin(counts[lo:hi]))


def cells(rgb: np.ndarray) -> list[tuple[slice, slice]]:
    """Where the sheet's four views are, in order: top-left, top-right, bottom-left, bottom-right."""
    height, width, _ = rgb.shape
    drawn = np.abs(rgb - background_colour(rgb)).sum(axis=2) > FIGURE_DIFFERENCE
    row = emptiest(drawn.sum(axis=1), height)
    found = []
    for top, bottom in ((0, row), (row, height)):
        column = emptiest(drawn[top:bottom].sum(axis=0), width)
        found += [(slice(top, bottom), slice(0, column)), (slice(top, bottom), slice(column, width))]
    return found


def body_outline(guide_prefix: str, size: tuple[int, int]) -> np.ndarray:
    """The outline of the body the sheet was drawn over, laid out as the sheet is."""
    views = [Image.open(f"{guide_prefix}-{i}.png").getchannel("A") for i in range(GUIDE_CELLS * GUIDE_CELLS)]
    cell = views[0].size[0]
    sheet = Image.new("L", (cell * GUIDE_CELLS, cell * GUIDE_CELLS), 0)
    for i, view in enumerate(views):
        sheet.paste(view, ((i % GUIDE_CELLS) * cell, (i // GUIDE_CELLS) * cell))
    return np.asarray(sheet.resize(size, Image.NEAREST)) > GUIDE_SOLID


def cut(cell: np.ndarray, body: np.ndarray) -> Image.Image:
    alpha = figure_alpha(cell, body)
    return Image.fromarray(np.dstack([cell, alpha * 255]).astype(np.uint8), "RGBA")


def framed(views: list[Image.Image]) -> list[Image.Image]:
    boxes = [view.getchannel("A").point(lambda a: 255 if a > SOLID else 0).getbbox() for view in views]
    largest = max(max(box[3] - box[1], box[2] - box[0]) for box in boxes)
    scale = FILL * SIDE / largest
    out = []
    for view, box in zip(views, boxes):
        crop = view.crop(box)
        crop = crop.resize((max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.LANCZOS)
        canvas = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 0))
        canvas.paste(crop, ((SIDE - crop.width) // 2, (SIDE - crop.height) // 2), crop)
        out.append(canvas)
    return out


def main(sheet: str, guide_prefix: str, folder: str) -> None:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    rgb = np.asarray(Image.open(sheet).convert("RGB")).astype(int)
    body = body_outline(guide_prefix, (rgb.shape[1], rgb.shape[0]))
    views = framed([cut(rgb[rows, columns], body[rows, columns]) for rows, columns in cells(rgb)])
    strip = Image.new("RGB", (SIDE * len(views), SIDE), STRIP_GREY)
    for i, view in enumerate(views):
        view.save(out / f"view{i}.png")
        strip.paste(view, (SIDE * i, 0), view)
    strip.resize((SIDE * len(views) // 2, SIDE // 2), Image.LANCZOS).save(out / "views.png")
    print("views", [view.getbbox() for view in views])


if __name__ == "__main__":
    main(*blib.script_args()[:3])
