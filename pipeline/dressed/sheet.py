"""One sheet for all of a figure's pictures: the part of each that its layer uses, side by side, dyed as it is worn."""
from dataclasses import dataclass

import numpy as np
from PIL import Image

from outfit import COLOUR, GLOW, NORMAL, SURFACE, Layer

SIDE = 2048
"""The sheet's side, in points, for what is drawn largest: the colours."""
SIDES = {COLOUR: SIDE, NORMAL: SIDE // 2, SURFACE: SIDE // 2, GLOW: SIDE // 4}
"""A bump, a shine or a flame needs fewer points than a colour does."""
EMPTY = {COLOUR: (60, 50, 45), NORMAL: (128, 128, 255), SURFACE: (255, 200, 0), GLOW: (0, 0, 0)}
"""What a sheet shows between its pictures, and where a layer has no picture of the kind."""
ROOM = 12
"""How far round what it uses a layer's picture is kept, in its own points, so that nothing beside it bleeds in when drawn small."""
HEAD = "head-"
"""What the names of heads start with: a face is what people look at, so its pictures are never made smaller."""
SHRINK = 0.96
"""How much smaller all pictures are tried, each time they don't fit."""


@dataclass
class Cell:
    """A layer's cut of its pictures, as shares of the picture, and where it lies on the sheet, in the sheet's points."""

    layer: Layer
    low: np.ndarray
    high: np.ndarray
    points: np.ndarray
    corner: np.ndarray

    def shrunk(self, scale: float) -> float:
        """How large it is drawn where the rest is drawn at this scale."""
        return 1.0 if self.layer.piece.startswith(HEAD) else scale

    def uvs(self) -> np.ndarray:
        """The layer's places on the sheet, as shares of it."""
        return (self.corner + (self.layer.uvs - self.low) / (self.high - self.low) * self.points) / SIDE


def linear(colours: np.ndarray) -> np.ndarray:
    share = np.asarray(colours, float) / 255
    return np.where(share <= 0.04045, share / 12.92, ((share + 0.055) / 1.055) ** 2.4)


def shown(light: np.ndarray) -> np.ndarray:
    light = np.clip(light, 0, 1)
    return np.rint(np.where(light <= 0.0031308, light * 12.92, 1.055 * light ** (1 / 2.4) - 0.055) * 255).astype(np.uint8)


def dyed(picture: np.ndarray, dye: str | None) -> np.ndarray:
    """A picture in the colour it is dyed: multiplied in linear light, as the editor's view does."""
    if not dye:
        return picture
    return shown(linear(np.arange(256))[picture] * linear([int(dye[place : place + 2], 16) for place in (1, 3, 5)]))


def laid_out(layers: list[Layer]) -> list[Cell]:
    """Each layer's cut on the sheet, all as large as they were made if they fit; or the heads as made, and the rest smaller alike."""
    cells = []
    for layer in layers:
        size = layer.pictures[COLOUR].shape[0]
        low, high = np.clip(layer.uvs.min(0) - ROOM / size, 0, 1), np.clip(layer.uvs.max(0) + ROOM / size, 0, 1)
        cells.append(Cell(layer, low, high, (high - low) * size, np.zeros(2)))
    scale = 1.0
    while not placed(cells, scale):
        scale *= SHRINK
    for cell in cells:
        cell.points = np.floor(cell.points * cell.shrunk(scale))
    return cells


def placed(cells: list[Cell], scale: float) -> bool:
    """Puts the cells in rows, the tallest first; whether they fit."""
    across, down, row = 0.0, 0.0, 0.0
    for cell in sorted(cells, key=lambda each: -each.points[1]):
        width, height = np.ceil(cell.points * cell.shrunk(scale))
        if across + width > SIDE:
            across, down, row = 0.0, down + row, 0.0
        if width > SIDE or down + height > SIDE:
            return False
        cell.corner = np.array([across, down])
        across, row = across + width, max(row, height)
    return True


def sheet_of(cells: list[Cell], kind: str) -> np.ndarray | None:
    """The sheet of one kind of picture; None where no layer has one."""
    if not any(kind in cell.layer.pictures for cell in cells):
        return None
    side = SIDES[kind]
    sheet = np.empty((side, side, 3), np.uint8)
    sheet[:] = EMPTY[kind]
    for cell in cells:
        picture = cell.layer.pictures.get(kind)
        if picture is None:
            continue
        if kind == COLOUR:
            picture = dyed(picture, cell.layer.dye)
        size = np.array(picture.shape[1::-1])
        start, end = np.rint(cell.corner * side / SIDE).astype(int), np.rint((cell.corner + cell.points) * side / SIDE).astype(int)
        cut = Image.fromarray(picture).resize(tuple(end - start), Image.LANCZOS, box=(*(cell.low * size), *(cell.high * size)))
        sheet[start[1] : end[1], start[0] : end[0]] = cut
    return sheet
