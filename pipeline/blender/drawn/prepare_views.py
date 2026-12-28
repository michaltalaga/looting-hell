"""Makes Pixal3D's four pictures from FLUX's 2x2 sheet of a figure's views (front, the side it faces left in, back,
the side it faces right in): the sheet is split where it is emptiest near its middle, each figure cut out of its
background, and all four framed at one scale (their largest extent, a person's height or a dog's length) and centred.
Also leaves views.png, the four side by side, for the editor to show.

Usage: blender --background --python prepare_views.py -- <sheet.png> <out folder>
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
sys.path.insert(0, str(Path(__file__).parent.parent))

import numpy as np
from PIL import Image

import blib
from cutout import background_colour, figure_alpha

SEARCH = 0.12  # share of the side searched either side of the middle for the emptiest line
FIGURE_DIFFERENCE = 40  # summed channel difference from the background that marks the figure when splitting
SIDE = 1024  # Pixal3D reads pictures of this size
FILL = 0.85  # the largest extent of all four views as a share of the side
SOLID = 8  # alpha above which a pixel is the figure, for its box
STRIP_GREY = (200, 200, 200)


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


def cut(cell: np.ndarray) -> Image.Image:
    alpha = figure_alpha(cell)
    return Image.fromarray(np.dstack([cell, alpha * 255]).astype(np.uint8), "RGBA")


def box_of(view: Image.Image) -> tuple[int, int, int, int]:
    """Where the figure is in its view."""
    box = view.getchannel("A").point([255 if alpha > SOLID else 0 for alpha in range(256)]).getbbox()
    if box is None:
        raise SystemExit("A side of the drawing shows nobody.")
    return box


def framed(views: list[Image.Image]) -> list[Image.Image]:
    boxes = [box_of(view) for view in views]
    largest = max(max(box[3] - box[1], box[2] - box[0]) for box in boxes)
    scale = FILL * SIDE / largest
    out = []
    for view, box in zip(views, boxes):
        crop = view.crop(box)
        crop = crop.resize((max(1, round(crop.width * scale)), max(1, round(crop.height * scale))), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 0))
        canvas.paste(crop, ((SIDE - crop.width) // 2, (SIDE - crop.height) // 2), crop)
        out.append(canvas)
    return out


def main(sheet: str, folder: str) -> None:
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    rgb = np.asarray(Image.open(sheet).convert("RGB")).astype(int)
    views = framed([cut(rgb[rows, columns]) for rows, columns in cells(rgb)])
    strip = Image.new("RGB", (SIDE * len(views), SIDE), STRIP_GREY)
    for i, view in enumerate(views):
        view.save(out / f"view{i}.png")
        strip.paste(view, (SIDE * i, 0), view)
    strip.resize((SIDE * len(views) // 2, SIDE // 2), Image.Resampling.LANCZOS).save(out / "views.png")
    print("views", [view.getbbox() for view in views])


if __name__ == "__main__":
    main(*blib.script_args()[:2])
