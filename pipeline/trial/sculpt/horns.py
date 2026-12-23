"""Teeth, claws and horns: cones light enough to be made by hand rather than cut from clay."""
from collections.abc import Sequence

import numpy as np

from forms import Clay, Form, Vector, limb, smooth, unit
from ready import Ready

TIP = 0.06
"""How thick a horn's tip is beside its root."""


def horn(line: Sequence[Vector], thick: float, bone: str, paint: str) -> Form:
    """A cone along a line of points from its root to its tip."""
    count = len(line)
    return limb(line, [thick * (1 - (1 - TIP) * step / (count - 1)) for step in range(count)], bone, paint)


def horns_mesh(lines: Sequence[Sequence[Vector]], thick: Sequence[float], sides: int = 6, rings: int = 3) -> Ready:
    """A mesh of all these cones, each with so many sides and rings, open at its root."""
    points, faces, owners = [], [], []
    for owner, (line, size) in enumerate(zip(lines, thick)):
        path = smooth(np.array(line, np.float32), 8)
        picked = path[np.linspace(0, len(path) - 1, rings + 1).round().astype(int)]
        ahead = unit(picked[-1] - picked[0])
        side = unit(np.cross(ahead, (0.31, 0.23, 0.92)))
        other = np.cross(ahead, side)
        first = sum(len(part) for part in points)
        for ring in range(rings):
            turns = np.arange(sides) / sides * 2 * np.pi
            radius = size * (1 - (1 - TIP) * ring / rings)
            points.append(picked[ring] + radius * (np.cos(turns)[:, None] * side + np.sin(turns)[:, None] * other))
        points.append(picked[-1:])
        owners += [owner] * (sides * rings + 1)
        for ring in range(rings - 1):
            at = first + ring * sides
            faces += [(at + turn, at + (turn + 1) % sides, at + sides + (turn + 1) % sides, at + sides + turn) for turn in range(sides)]
        last = first + (rings - 1) * sides
        faces += [(last + turn, last + (turn + 1) % sides, first + rings * sides) for turn in range(sides)]
    return Ready(np.concatenate(points), faces, np.array(owners))


def horns_clay(lines: Sequence[Sequence[Vector]], thick: Sequence[float], bones: Sequence[str], paint: str) -> Clay:
    return Clay([horn(line, size, bone, paint) for line, size, bone in zip(lines, thick, bones)])
