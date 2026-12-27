"""What keeps the rain off a building, more or less: thatch, shingles, a dormer, a chimney and the spikes on a ridge."""
import numpy as np

from part import Part, panel, pole
from straw import thatched, verge
from timber import beam, shingled
from walls import FRONT, facing, lancet


def thatch_roof(wide: float, deep: float, eave: float, ridge: float, holes: tuple[tuple[int, int], ...] = ((1, 11), (1, 12), (2, 11), (2, 12), (2, 13), (1, 13)), rafters: tuple[float, ...] = (0.45, 0.85, 1.25), tiers: int = 4, columns: int = 18) -> list[Part]:
    """Both slopes of a thatched roof, the ends of it, and the ridge pegged down with crossed sticks. Its front slope has fallen in at the `holes`, where its `rafters` show, each so far to the right."""
    made = []
    for side in (-1, 1):
        # Seen from outside, its left end first.
        ends = (-wide, wide) if side < 0 else (wide, -wide)
        tops, feet = tuple((x, side * 0.02, ridge) for x in ends), tuple((x, side * deep, eave) for x in ends)
        made += thatched(tops, feet, 0.30, tiers, columns, 300 + side, holes=holes if side < 0 else ())
        slope = np.array((0, side * (ridge - eave), deep), np.float32)
        made += [verge((x, 0, ridge), (x, side * deep, eave), 0.30, slope / np.linalg.norm(slope), 310 + side) for x in (-wide, wide)]
        made += [beam((x, side * 0.05, ridge - 0.05), (x + 0.03, side * (deep - 0.12), eave + 0.05), 0.11, 0.09, "charred", 320 + index, (0, 0, 1), ends=("sawn", "broken")) for index, x in enumerate(rafters)] if side < 0 else []
    made.append(pole([(x, 0, ridge + 0.20) for x in np.linspace(-wide - 0.03, wide + 0.03, 8)], [0.21, 0.24, 0.22, 0.25, 0.21, 0.23, 0.25, 0.20], "thatch", 7, seed=330, rough=0.16))
    for index, x in enumerate(np.linspace(-wide + 0.35, wide - 0.35, 6)):
        made += [beam((x + side * 0.16, side * 0.40, ridge - 0.02), (x - side * 0.14, -side * 0.26, ridge + 0.70), 0.075, 0.065, "pale_wood", 340 + index * 2 + side, (1, 0, 0), ends=("sawn", "sharp"), cuts=0) for side in (-1, 1)]
    return made


def roof(wide: float, deep: float, eave: float, ridge: float, rows: int, paint: str, seed: int, holes: tuple[tuple[int, int], ...] = (), columns: int = 11, y: float = 0.0) -> list[Part]:
    """Both slopes of a shingled roof whose ridge runs from left to right, `wide` and `deep` half its size, with the boards at its ends."""
    parts = []
    for side in (-1, 1):
        ends = (side * wide, side * -wide)
        parts += shingled(tuple((x, y + side * 0.02, ridge) for x in ends), tuple((x, y + side * deep, eave) for x in ends), rows, paint, seed + side, 0.06, columns, holes if side < 0 else ())
        parts += [beam((x, y + side * (deep + 0.02), eave - 0.09), (x, y, ridge - 0.05), 0.20, 0.06, "dark_wood", seed + 5 + side, (np.sign(x), 0, 0), cuts=1) for x in (-wide + 0.05, wide - 0.05)]
    return parts


def ridge_spikes(start: tuple[float, float, float], end: tuple[float, float, float], count: int, tall: float, seed: int) -> list[Part]:
    """Iron spikes along a ridge, some bent or gone, so that nothing settles there."""
    rng = np.random.default_rng(seed)
    first, last = np.array(start, np.float32), np.array(end, np.float32)
    made = [beam(first, last, 0.16, 0.10, "iron", seed, (0, 0, 1), 0.004, 0.06, 2)]
    for index, share in enumerate(np.linspace(0.02, 0.98, count)):
        if rng.uniform() < 0.12:
            continue
        spot, lean = first + (last - first) * share, rng.normal(0, 0.07, 3)
        high = tall * (1.7 if index in (0, count - 1) else rng.uniform(0.7, 1.05))
        made.append(pole([spot, spot + (0, 0, high * 0.6) + lean * 0.5, spot + (0, 0, high) + lean], [0.030, 0.022, 0.002], "iron", 4, seed=seed + index, ends=(False, False)))
    return made


def dormer(x: float, z: float, seed: int) -> list[Part]:
    """A gabled window in a roof's front slope, looking out like an eye."""
    front = -1.98
    parts = [panel([(-0.42, -0.10), (0.42, -0.10), (0.42, 0.62), (0, 1.12), (-0.42, 0.62)], 0.08, "dark_wood", (x, front, z), None, seed)]
    parts += [panel([(-0.80, -0.10), (0.80, -0.10), (0.80, 0.62), (-0.80, 0.62)], 0.08, "dark_wood", (x + side * 0.42, front + 0.80, z), facing((side, 0, 0)), seed + 1) for side in (-1, 1)]
    parts += lancet((x, front - 0.05, z + 0.40), FRONT, 0.46, 0.80, seed + 4, "blood_glass")
    for side in (-1, 1):
        ends = (front - 0.22, front + 1.55) if side > 0 else (front + 1.55, front - 0.22)
        parts += shingled(tuple((x, y, z + 1.24) for y in ends), tuple((x + side * 0.62, y, z + 0.50) for y in ends), 3, "shingle", seed + 10 + side, 0.045, 4)
        parts.append(beam((x + side * 0.62, front - 0.20, z + 0.44), (x, front - 0.20, z + 1.20), 0.12, 0.05, "dark_wood", seed + 13 + side, cuts=0))
    return parts


def chimney(x: float, y: float) -> list[Part]:
    return [
        beam((x, y, 2.6), (x + 0.03, y, 5.05), 0.74, 0.70, "masonry_up", 350, rough=0.06, cuts=2, narrow=0.86),
        *[beam((x - 0.42, y + side * 0.32, 5.06), (x + 0.46, y + side * 0.32, 5.08), 0.18, 0.13, "rock", 352 + side, (0, 0, 1)) for side in (-1, 1)],
        beam((x - 0.30, y - 0.1, 5.02), (x + 0.3, y + 0.1, 5.02), 0.5, 0.05, "pit", 356, (0, 0, 1), 0, 0, 0),
        pole([(x + 0.12, y, 5.0), (x + 0.16, y + 0.02, 5.42)], [0.12, 0.10], "rock", 7, seed=357, rough=0.10),
    ]
