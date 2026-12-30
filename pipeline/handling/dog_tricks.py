"""What a stray does about a camp, over and over and without leaving its spot, and the trot it goes about at."""
from dataclasses import dataclass, replace

import numpy as np

from body import Body, Pose
from motion import FRAMES_A_SECOND
from on_paws import HIPS, LEGS, Paws, Track, on_paws, told_by

# ---------------------------------------------------------------------------------------------- the trot
STRIDE = 0.66
"""How far a round of steps takes it, in metres."""
ROUND = 0.5
"""How long one lasts, in seconds."""
LIFT = 0.075
"""How high a paw is lifted, in metres."""
CROUCH, BOUNCE = -0.028, 0.011
DIAGONALS = {"fore_l": 0.0, "hind_r": 0.0, "fore_r": 0.5, "hind_l": 0.5}
"""At which part of a round each paw comes down: two and two, across from each other."""


def trot() -> tuple[np.ndarray, Track]:
    """Two paws across from each other are on the ground for half a round, and push it back as evenly as the other two do after them."""
    times = np.linspace(0, ROUND, round(ROUND * 2 * FRAMES_A_SECOND) + 1)
    _, track = told_by([Paws(0, neck=(0, 10, 0), head=(0, -4, 0), tail=(0, -14, 0))], ROUND)
    track = {name: np.repeat(values[:1], len(times), 0) for name, values in track.items()}
    part = times / ROUND
    for leg, begins in DIAGONALS.items():
        own = (part - begins) % 1
        swings = np.clip(2 * own - 1, 0, 1)
        # Off the ground it goes ahead again, leaving and coming back to it as fast as that goes by.
        ahead = np.where(own < 0.5, STRIDE * (0.25 - own), STRIDE * (-0.25 + 0.5 * (3 * swings**2 - 2 * swings**3) - 0.5 * (2 * swings**3 - 3 * swings**2 + swings)))
        track[leg] = np.stack([np.zeros_like(own), LIFT * np.sin(np.pi * swings) ** 1.5, ahead], -1)
        track[f"{leg}_tipped"] = (np.sin(np.pi * swings) * (70 if leg.startswith("fore") else 35))[:, None]
    beat = np.cos(4 * np.pi * part)
    track["body"] = track["body"] + np.stack([np.zeros_like(part), CROUCH + BOUNCE * beat, np.zeros_like(part)], -1)
    track["head"] = track["head"] + np.stack([np.zeros_like(part), 2.5 * beat, np.zeros_like(part)], -1)
    track["tail"] = track["tail"] + np.stack([9 * np.sin(2 * np.pi * part), np.zeros_like(part), np.zeros_like(part)], -1)
    track["back"] = track["back"] + np.stack([2.5 * np.sin(2 * np.pi * part), np.zeros_like(part), np.zeros_like(part)], -1)
    return times, track


# ---------------------------------------------------------------------------------------------- digging with both forepaws
STROKE = 0.30
"""How long a paw takes to reach ahead, pull back and reach ahead again, in seconds."""
STROKES = 11
DOWN = Paws(0, body=(0, 0.02, 0), lean=(0, 13, 0), back=(0, 8, 0), neck=(0, 34, 0), head=(0, 10, 0), tail=(0, -30, 0), hind_l=(0.03, 0, -0.06), hind_r=(-0.03, 0, -0.02))


def scratches() -> list[Paws]:
    """One paw pulls the earth back under it while the other goes ahead over it."""
    reaches, pulls = (-0.03, 0.035, 0.12), (-0.03, 0.0, -0.10)
    other = lambda way: (-way[0], way[1], way[2])
    found = []
    for step in range(STROKES * 2):
        left = step % 2 == 0
        fore_l, fore_r = (reaches, other(pulls)) if left else (pulls, other(reaches))
        wags = 14 * (1 if step % 4 < 2 else -1)
        found.append(replace(DOWN, at=step * STROKE / 2, fore_l=fore_l, fore_r=fore_r, lean=(1.5 if left else -1.5, 13, 2 if left else -2), tail=(wags, -30, 0), tipped={"fore_l": 10 if left else 55, "fore_r": 55 if left else 10}))
    return found


DUG = STROKES * STROKE
NOSE_IN = replace(DOWN, lean=(0, 17, 0), neck=(0, 42, 0), head=(0, 4, 0), fore_l=(0.03, 0, 0.02), fore_r=(-0.03, 0, -0.03))
DIGS = (
    *scratches(),
    # It puts its nose into the hole to see what is there.
    replace(NOSE_IN, at=DUG + 0.25),
    replace(NOSE_IN, at=DUG + 0.55, head=(9, 7, 0)),
    replace(NOSE_IN, at=DUG + 0.85, head=(-9, 2, 0)),
    replace(NOSE_IN, at=DUG + 1.10, head=(4, 7, 0), tail=(16, -30, 0)),
    # It looks up, in case anybody saw.
    replace(DOWN, at=DUG + 1.75, lean=(0, 4, 0), back=(0, 0, 0), neck=(22, -6, 0), head=(16, 0, 0), tail=(0, 10, 0), fore_l=(0.0, 0, 0.0), fore_r=(0.0, 0, -0.02)),
    replace(DOWN, at=DUG + 2.35, lean=(0, 4, 0), back=(0, 0, 0), neck=(-24, -6, 0), head=(-18, 0, 0), tail=(0, 10, 0), fore_l=(0.0, 0, 0.0), fore_r=(0.0, 0, -0.02)),
    replace(DOWN, at=DUG + 2.75, lean=(0, 9, 0), neck=(0, 18, 0), head=(0, 4, 0)),
)

# ---------------------------------------------------------------------------------------------- its nose along the ground
LOW = Paws(0, lean=(0, 11, 0), back=(0, 8, 0), neck=(0, 40, 0), head=(0, 6, 0), tail=(0, -8, 0), fore_l=(0.02, 0, 0.05), fore_r=(-0.02, 0, -0.07))
SNIFFS = (
    LOW,
    replace(LOW, at=0.7, neck=(12, 41, 0), head=(12, 8, 0), tail=(10, -8, 0)),
    replace(LOW, at=1.1, neck=(14, 38, 0), head=(16, 2, 0), tail=(0, -8, 0)),
    replace(LOW, at=1.5, neck=(10, 42, 0), head=(10, 8, 0), tail=(-10, -8, 0)),
    replace(LOW, at=2.3, neck=(-10, 41, 0), head=(-14, 6, 0), tail=(10, -8, 0)),
    replace(LOW, at=2.7, neck=(-12, 38, 0), head=(-16, 1, 0), tail=(0, -8, 0)),
    replace(LOW, at=3.1, neck=(-10, 42, 0), head=(-10, 8, 0), tail=(-10, -8, 0)),
)

# ---------------------------------------------------------------------------------------------- lying at what it has brought
LYING = Paws(
    0,
    body=(0, -0.335, 0.02),
    lean=(0, -8, 0),
    neck=(0, 42, 0),
    head=(0, 14, 0),
    tail=(20, 24, 0),
    fore_l=(-0.01, 0.0, 0.08),
    fore_r=(0.01, 0.0, 0.06),
    hind_l=(0.05, 0.0, 0.11),
    hind_r=(-0.05, 0.0, 0.11),
    tipped={"fore_l": -48, "fore_r": -48, "hind_l": -42, "hind_r": -42},
)
"""On its belly, the forelegs stretched out and what it has between them under its nose."""
GNAWS = (
    replace(LYING, jaw=10),
    replace(LYING, at=0.30, head=(3, 17, 10), jaw=1),
    replace(LYING, at=0.60, head=(4, 14, 12), jaw=12),
    replace(LYING, at=0.90, head=(6, 18, 14), jaw=1),
    replace(LYING, at=1.20, head=(6, 14, 14), jaw=12),
    # It gets hold of it and tears.
    replace(LYING, at=1.55, head=(0, 18, 0), jaw=2),
    replace(LYING, at=1.90, neck=(0, 28, 0), head=(12, 4, -8), jaw=2, tail=(-14, 24, 0)),
    replace(LYING, at=2.20, neck=(0, 30, 0), head=(-12, 6, 8), jaw=2),
    replace(LYING, at=2.55, head=(-3, 15, -10), jaw=11),
    replace(LYING, at=2.85, head=(-4, 18, -13), jaw=1),
    replace(LYING, at=3.15, head=(-5, 14, -13), jaw=11),
    replace(LYING, at=3.45, head=(-3, 18, -8), jaw=1),
    # Somebody came by: it stops and looks, over it.
    replace(LYING, at=4.10, neck=(16, 7, 0), head=(18, 4, 0), jaw=0, ears=24, tail=(20, 24, 0)),
    replace(LYING, at=5.10, neck=(18, 7, 0), head=(20, 4, 0), jaw=0, ears=24),
)

RESTS = replace(LYING, neck=(0, 70, 0), head=(0, -26, 0), lean=(0, -6, 0), tail=(30, -30, 0))
DOZES = (
    RESTS,
    replace(RESTS, at=2.0, body=(0, -0.329, 0.02), tail=(30, -30, 0)),
    replace(RESTS, at=3.6, head=(3, -26, 0), ears=0),
    replace(RESTS, at=3.8, head=(3, -26, 0), ears=-16, tail=(12, -26, 0)),
    replace(RESTS, at=4.0, head=(3, -26, 0), ears=0, tail=(36, -30, 0)),
    replace(RESTS, at=6.0, body=(0, -0.329, 0.02)),
)

# ---------------------------------------------------------------------------------------------- sitting, after a flea
SITTING = Paws(
    0,
    body=(0, -0.295, 0.02),
    lean=(0, -36, 0),
    back=(0, -4, 0),
    neck=(0, 14, 0),
    head=(0, 22, 0),
    tail=(10, 58, 0),
    fore_l=(-0.02, 0, -0.03),
    fore_r=(0.02, 0, -0.03),
    hind_l=(0.05, 0, 0.12),
    hind_r=(-0.05, 0, 0.12),
    tipped={"hind_l": -40, "hind_r": -40},
)
SCRATCHES = 9


def after_a_flea() -> tuple[Paws, ...]:
    """It leans over to its left and goes at its neck with the right hind paw."""
    leaning = replace(SITTING, lean=(-6, -34, -9), neck=(-16, 10, 16), head=(-10, 22, 24), jaw=5)
    found = [SITTING, replace(SITTING, at=0.5)]
    for step in range(SCRATCHES * 2):
        near = step % 2 == 0
        paw = (-0.05, 0.46 if near else 0.39, 0.36 if near else 0.29)
        found.append(replace(leaning, at=1.0 + step * 0.085, hind_r=paw, tipped={"hind_l": -40, "hind_r": 60 if near else 45}, head=(-10, 22, 25 if near else 22)))
    ended = 1.0 + SCRATCHES * 0.17
    return (*found, replace(SITTING, at=ended + 0.45), replace(SITTING, at=ended + 1.0, neck=(20, 8, 0), head=(18, 20, 0)), replace(SITTING, at=ended + 1.9, neck=(-18, 8, 0), head=(-16, 20, 0)))


# ---------------------------------------------------------------------------------------------- up at a stall
EDGES = {"steal": 0.80, "steal-high": 1.03}
"""How high the edge is that it puts its forepaws on, in metres: of a table, a barrel or a shelf, and of a counter."""
UPRIGHT = 34.0
"""By how many degrees it stands up straighter for each metre an edge is higher than a table's."""


def steals(edge: float) -> tuple[Paws, ...]:
    """On its hind legs, both forepaws on the edge, it looks about, takes hold of something behind it and pulls."""
    higher = edge - EDGES["steal"]
    raised = 0.12 * higher
    up = Paws(
        0,
        body=(0, -0.055 + raised, 0.09),
        lean=(0, -60 - UPRIGHT * higher, 0),
        back=(0, 6, 0),
        neck=(0, 40, 0),
        head=(0, 22, 0),
        tail=(0, 44, 0),
        fore_l=(-0.01, edge, 0.06),
        fore_r=(0.01, edge, 0.06),
        hind_l=(0.01, 0, 0.02),
        hind_r=(-0.01, 0, 0.09),
    )
    stretched = lambda sinks, ahead: (0, sinks + raised, ahead)
    return (
        up,
        replace(up, at=0.6, neck=(18, 36, 0), head=(20, 14, 0), ears=20),
        replace(up, at=1.2, neck=(-18, 36, 0), head=(-20, 14, 0), ears=20),
        replace(up, at=1.8, body=stretched(-0.030, 0.13), neck=(0, 54, 0), head=(4, 16, 0), jaw=16),
        replace(up, at=2.1, body=stretched(-0.030, 0.14), neck=(0, 58, 0), head=(4, 18, 0), jaw=4),
        replace(up, at=2.4, body=stretched(-0.055, 0.07), neck=(0, 44, 0), head=(-6, 12, 6), jaw=4, tail=(16, 40, 0)),
        replace(up, at=2.7, body=stretched(-0.035, 0.13), neck=(0, 56, 0), head=(6, 16, -6), jaw=4, tail=(-16, 40, 0)),
        replace(up, at=3.0, body=stretched(-0.060, 0.06), neck=(0, 42, 0), head=(-4, 10, 6), jaw=4, tail=(16, 40, 0)),
        replace(up, at=3.5),
    )


@dataclass(frozen=True)
class Trick:
    moments: tuple[Paws, ...]
    seconds: float


TRICKS = {
    "paws-dig": Trick(DIGS, DUG + 3.1),
    "sniff": Trick(SNIFFS, 3.8),
    "gnaw": Trick(GNAWS, 5.6),
    "doze": Trick(DOZES, 7.0),
    "after-a-flea": Trick(after_a_flea(), 5.4),
    **{name: Trick(steals(edge), 4.0) for name, edge in EDGES.items()},
}
"""By the names the camp plays them by."""
TROT = "trot"
TRAVELS = (HIPS,)
"""The bones that move and don't only turn."""


def tricks(body: Body) -> dict[str, tuple[np.ndarray, Pose, Track]]:
    """Its moves on this body: their times, the pose at each and what they were told."""
    told = {TROT: trot(), **{name: told_by(trick.moments, trick.seconds) for name, trick in TRICKS.items()}}
    return {name: (times, on_paws(body, len(times), track), track) for name, (times, track) in told.items()}


assert set(DIAGONALS) == set(LEGS)
