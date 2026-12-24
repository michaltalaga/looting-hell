"""Irons that creatures of hell are kept in: chains, and nails driven into them."""
from collections.abc import Callable, Sequence

import numpy as np
from figure import Piece
from forms import Clay, Form, Vector, ball, facing, hoop, limb, shaped, smooth, trimmed, unit
from ready import Ready

Follow = Callable[[np.ndarray], np.ndarray]
STEP = 0.74
"""How far each link of a chain is from the next, beside its length."""
ROUND, SIDES = 6, 3
"""Into how many pieces a link is divided round its hole, and round its own wire."""


def chain(line: Sequence[Vector], link: float, mesh: str, bones: tuple[str, ...], follow: Follow | None = None) -> Piece:
    """Links along a line, each this long and a quarter turn from the last, each moving as one piece with the bones it hangs by."""
    path = smooth(np.array(line, np.float32), 8)
    walked = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=-1))]
    count = max(int((walked[-1] - link) / (link * STEP)) + 1, 1)
    wide, long, thick = link * 0.34, link / 2, link * 0.105
    forms, points, faces, owners = [], [], [], []
    for number in range(count):
        along = link / 2 + number * link * STEP
        middle, before, after = (np.stack([np.interp(along + off, walked, path[:, axis]) for axis in range(3)]) for off in (0, -link / 3, link / 3))
        way = unit(after - before)
        flat = unit(np.cross(way, (0.24, 0.96, 0.13)))
        side = np.cross(way, flat) if number % 2 else flat
        out = np.cross(way, side)
        forms.append(hoop(middle, out, (wide - thick, long - thick), 2 * thick, 2 * thick, bones, "iron", way, follow=whole(follow, middle)))
        first = number * ROUND * SIDES
        for turn in np.arange(ROUND) * 2 * np.pi / ROUND:
            aside = np.cos(turn) * side + np.sin(turn) * way
            centre = middle + np.cos(turn) * (wide - thick) * side + np.sin(turn) * (long - thick) * way
            points += [centre + thick * (np.cos(round_it) * aside + np.sin(round_it) * out) for round_it in np.arange(SIDES) * 2 * np.pi / SIDES]
        for one, other in ((step, (step + 1) % ROUND) for step in range(ROUND)):
            faces += [(first + one * SIDES + corner, first + one * SIDES + (corner + 1) % SIDES, first + other * SIDES + (corner + 1) % SIDES, first + other * SIDES + corner) for corner in range(SIDES)]
        owners += [number] * (ROUND * SIDES)
    return Piece(Clay(forms), mesh, ready=Ready(np.array(points, np.float32), faces, np.array(owners)))


def whole(follow: Follow | None, middle: np.ndarray) -> Follow | None:
    """The way the place in its middle moves, for a hard thing that doesn't bend."""
    if follow is None:
        return None
    share = follow(middle[None].astype(np.float32))
    return lambda points: np.repeat(share, len(points), 0)


def nail(at: Vector, way: Vector, long: float, bone: str) -> list[Form]:
    """A square-headed nail driven in here, this much of it standing out."""
    root, out = np.array(at, np.float32), unit(way)
    head = root + long * out
    turn = facing(out, (0.3, 0.5, 0.8))
    return [
        limb([root - 0.010 * out, head], [0.0046, 0.0040], bone, "iron"),
        hoop(head, out, (0.0055, 0.0055), 0.0110, 0.0070, bone, "iron", turn[:, 2]),
    ]


def shoulder_lames(shoulder: Vector, elbow: Vector, size: float, bones: tuple[str, str]) -> list[Form]:
    """Three plates one over the other from the shoulder down the arm, on the left, their lower edges beaten outward, two spikes on the uppermost."""
    top, down = np.array(shoulder, np.float32), unit(np.array(elbow) - shoulder)
    out = unit((0.72, 0, 0.70))
    axes = facing((0, 1, 0), out)

    def lame(along: float, radii: tuple[float, float, float], held: tuple[str, ...]) -> Form:
        """A shell from this far down the arm upward; its edge stands out."""
        edge = top + along * size * down

        def flared(points: np.ndarray) -> np.ndarray:
            return 0.0085 * size * np.clip(1 + (points - edge) @ down / (0.022 * size), 0, 1) ** 2

        return trimmed(shaped(ball(edge - 0.034 * size * down, np.array(radii) * size, held, "iron", axes), flared, 0.010 * size), edge, down)

    spikes = [limb([top + size * (0.086 * way), top + size * (0.150 * way + (0, 0, 0.012))], [0.0125 * size, 0.0015], bones[0], "iron") for way in (unit((0.80, -0.42, 0.62)), unit((0.80, 0.42, 0.62)))]
    return [
        lame(0.128, (0.066, 0.072, 0.062), bones[1:]),
        lame(0.084, (0.078, 0.085, 0.074), bones[1:]),
        lame(0.036, (0.092, 0.100, 0.088), bones),
        *spikes,
        ball(top + 0.130 * size * down, np.array((0.054, 0.060, 0.050)) * size, bones[1:], "lining", axes, cut=True),
    ]
