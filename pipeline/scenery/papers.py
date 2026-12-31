"""The three papers without which nobody may loot in Hell: the form in its nine copies, the seal, and the hand of the notary who signs. They are borne on the cushion that relics are borne on, and so go wherever those do."""
import numpy as np

from forms import ball, limb, slab
from infernal.bits import CLAY, hand, page
from part import Part, Prop, all_moved, lathe, moved, panel, pole, turned
from relics import on_cushion
from remains import rag
from sculpted import sculpted
from timber import beam, boards

WIDE, DEEP = 0.62, 0.42
"""How wide and how deep a paper is before it is made as large as the cushion has room for, in metres."""
UP = (0, 0, 1)


def form() -> Prop:
    """The form, in nine copies, tied up crosswise with red tape."""
    rng = np.random.default_rng(4)
    parts: list[Part] = []
    high = 0.0
    for index in range(9):
        thick = 0.026 + 0.006 * (index % 3)
        parts.append(moved(beam((-WIDE / 2, 0, 0), (WIDE / 2, 0, 0), DEEP, thick, "pages", 1 + index, UP, 0, 0.02, 0), (rng.uniform(-0.012, 0.012), rng.uniform(-0.014, 0.014), high + thick / 2), turned((0, 0, rng.uniform(-3.5, 3.5)))))
        high += thick
    parts += [page((side * WIDE * 0.24, 0.0, high + 0.004), 2 * side, WIDE * 0.46, DEEP * 0.90, 21 + side) for side in (-1, 1)]
    return Prop([*parts, *tape(high + 0.010)], 512, mud=0.0, moss=0.0, shade_reach=0.10)


def tape(high: float) -> list[Part]:
    """Red tape round a bundle so high, both ways, with a bow where it is tied."""
    x, y, out = WIDE / 2 + 0.016, DEEP / 2 + 0.018, 0.004
    along = [(-x, 0, out), (-x, 0, high), (x, 0, high), (x, 0, out), (-x, 0, out)]
    across = [(0, -y, out), (0, -y, high + 0.004), (0, y, high + 0.004), (0, y, out), (0, -y, out)]
    bands = [beam(start, end, 0.040, 0.007, "red_cloth", 30 + index, face, cuts=0, bend=0, rough=0) for index, (start, end, face) in enumerate([(a, b, _face(a, b)) for line in (along, across) for a, b in zip(line, line[1:], strict=False)])]
    top = high + 0.012
    loops = [pole([(0, 0, top), (side * 0.045, -0.030, top + 0.040), (side * 0.105, -0.045, top + 0.030), (side * 0.085, -0.020, top + 0.004), (0, 0, top)], [0.010, 0.015, 0.016, 0.014, 0.010], "red_cloth", 5, seed=40 + side) for side in (-1, 1)]
    ends = [pole([(0, 0, top), (side * 0.040, -0.080, top + 0.010), (side * 0.075, -DEEP / 2 - 0.004, top), (side * 0.085, -DEEP / 2 - 0.016, top - 0.10)], [0.010, 0.013, 0.013, 0.015], "red_cloth", 4, seed=44 + side) for side in (-1, 1)]
    return [*bands, *loops, *ends, sculpted([ball((0, 0, 0), (0.028, 0.026, 0.020), CLAY, "red_cloth")], 0.010, 60, (0, 0, top + 0.008), seed=50)]


def _face(start: tuple, end: tuple) -> tuple[float, float, float]:
    """Which way a band's flat side looks, on a bundle it goes round."""
    if start[2] == end[2]:
        return (0, 0, 1) if start[2] > 0.1 else (0, 0, -1)
    return (np.sign(start[0]), 0, 0) if start[0] else (0, np.sign(start[1]), 0)


def stamped_wax(step: float = 0.011, triangles: int = 1500, seed: int = 12) -> Part:
    """The seal itself, upright about its middle, the horned face to the front."""
    wax = "seal_wax"
    # Poured, so its edge has run out here and there; the ring that the stamp pressed round the face.
    rim = [ball((0.222 * np.cos(turn), 0.0, 0.222 * np.sin(turn)), (0.072 + 0.012 * (index % 3), 0.032, 0.070 + 0.016 * (index % 2)), CLAY, wax, melt=0.05) for index, turn in enumerate(np.linspace(0, 2 * np.pi, 12)[:-1])]
    disc = [slab((0, 0.004, 0), (0.200, 0.020, 0.200), CLAY, wax, rounding=0.02), *rim]
    face = [
        ball((0, -0.026, -0.010), (0.092, 0.034, 0.105), CLAY, wax, melt=0.012),
        ball((0, -0.052, -0.030), (0.024, 0.022, 0.036), CLAY, wax, melt=0.012),
        limb([(-0.066, -0.050, 0.030), (0, -0.056, 0.012), (0.066, -0.050, 0.030)], [0.015, 0.017, 0.015], CLAY, wax, melt=0.010),
        limb([(-0.052, -0.046, -0.066), (0, -0.056, -0.076), (0.052, -0.046, -0.066)], [0.012, 0.015, 0.012], CLAY, wax, melt=0.008),
        ball((0, -0.034, -0.118), (0.034, 0.024, 0.044), CLAY, wax, melt=0.015),
        *(limb([(side * 0.055, -0.028, 0.066), (side * 0.120, -0.034, 0.108), (side * 0.140, -0.030, 0.172)], [0.030, 0.023, 0.010], CLAY, wax, melt=0.012) for side in (-1, 1)),
        *(ball((side * 0.122, -0.022, 0.004), (0.044, 0.020, 0.018), CLAY, wax, melt=0.010) for side in (-1, 1)),
    ]
    dark = [ball((side * 0.036, -0.066, 0.002), (0.019, 0.016, 0.012), CLAY, "gore") for side in (-1, 1)]
    return sculpted([*disc, *face, *dark], step, triangles, seed=seed)


def seal() -> Prop:
    """The seal of Hell's own chancery: red wax as large as a platter, a horned face in it, leant in the box it is kept in."""
    end = WIDE / 2
    tray = [
        beam((-end, 0, 0.022), (end, 0, 0.022), 0.34, 0.030, "dark_wood", 1, UP, cuts=0, bend=0, rough=0.02),
        *(beam((-end, y, 0.060), (end, y, 0.060), 0.095, 0.026, "wood", 2 + index, (0, -1, 0), cuts=0, bend=0, rough=0.02) for index, y in enumerate((-0.165, 0.165))),
        *(beam((x, -0.165, 0.060), (x, 0.165, 0.060), 0.095, 0.026, "wood", 4 + index, (1, 0, 0), cuts=0, bend=0, rough=0.02) for index, x in enumerate((-end, end))),
        *(beam((x, y, 0.0), (x, y, 0.112), 0.040, 0.040, "iron", 6 + index, cuts=0, bend=0, rough=0) for index, (x, y) in enumerate(((-end, -0.160), (end, -0.160), (end, 0.160), (-end, 0.160)))),
    ]
    medal = stamped_wax()
    ribbons = [rag(((side * 0.03, 0.030, 0.12), (side * 0.13, 0.030, 0.12)), 0.30, "red_cloth", 20 + side, 3, 4, 0.02, (side * 0.06, -0.02, 0), 0.2, 0.02) for side in (-1, 1)]
    leaning = all_moved([medal, *(part for part in ribbons if part is not None)], (0, 0.010, 0.330), turned((-13, 0, 0)))
    return Prop([*tray, *leaning], 512, mud=0.0, moss=0.0, shade_reach=0.12)


def notarys_hand() -> Prop:
    """The hand of Hell's notary, cut off at the wrist and still signing: on a writing board, with its quill, its ink and what it has signed last."""
    board = [
        *boards((-WIDE / 2, -0.20, 0.022), (WIDE, 0, 0), (0, 0.40, 0), 3, 0.028, "dark_wood", 1, 0.0, 0.02),
        *(beam((x, -0.20, 0.018), (x, 0.20, 0.018), 0.045, 0.034, "wood", 5 + index, UP, cuts=0, bend=0, rough=0.02) for index, x in enumerate((-0.25, 0.25))),
    ]
    paper = page((0.03, -0.01, 0.046), -6, 0.30, 0.36, 9)
    # Its fingers point down to the paper, its wrist up and to the back, where the bone shows.
    skin = "dead_skin"
    limp = sculpted([*hand(skin, 0.75), limb([(0, 0, 0.70), (0, 0.006, 0.560)], [(0.062, 0.050), (0.056, 0.048)], CLAY, skin, melt=0.03), ball((0, 0.006, 0.556), (0.052, 0.044, 0.014), CLAY, "gore", melt=0.004)], 0.016, 900, seed=11)
    stump = lathe([(0.016, 0.0), (0.018, 0.030), (0.013, 0.040), (0.0, 0.038)], "bone", 7, (0.012, 0.004, 0.560), turned((180, 0, 0)), 12)
    writing = turned((118, 0, -14))
    size = 0.86
    held = [part.but(points=part.points * size, scale=part.scale * size) for part in (limp, stump)]
    wrist = np.array((0.100, 0.155, 0.262), np.float32)
    held = [moved(part, tuple(wrist - writing @ np.array((0, 0, 0.60 * size), np.float32)), writing) for part in held]
    nib = np.array((0.022, -0.100, 0.052), np.float32)
    tip = nib + np.array((0.150, 0.045, 0.400), np.float32)
    quill = [pole([tuple(nib), tuple(nib + 0.35 * (tip - nib)), tuple(tip)], [0.003, 0.009, 0.004], "bone", 5, seed=14), feather(nib + 0.30 * (tip - nib), tip)]
    ink = [
        lathe([(0.050, 0.0), (0.058, 0.020), (0.050, 0.060), (0.030, 0.074), (0.036, 0.086), (0.028, 0.086), (0.026, 0.070), (0.0, 0.068)], "iron", 10, (-0.225, 0.090, 0.036), seed=16),
        lathe([(0.027, 0.0), (0.0, 0.002)], "ink", 10, (-0.225, 0.090, 0.112), seed=17),
    ]
    blots = [panel([(r * np.cos(a), r * np.sin(a)) for a in np.linspace(0, 2 * np.pi, 9)[:-1]], 0.003, "ink", (x, y, 0.040), np.eye(3, dtype=np.float32), 18 + index) for index, (x, y, r) in enumerate(((-0.185, 0.020, 0.020), (-0.215, -0.030, 0.011)))]
    return Prop([*board, paper, *held, *quill, *ink, *blots], 512, mud=0.0, moss=0.0, shade_reach=0.12)


def feather(foot: np.ndarray, tip: np.ndarray) -> Part:
    """The vane of a quill between two places, broad and a little ragged."""
    way = tip - foot
    long = float(np.linalg.norm(way))
    up = way / long
    side = np.cross((0, 1, 0), up)
    side /= np.linalg.norm(side)
    axes = np.stack([side, up, np.cross(side, up)], -1).astype(np.float32)
    outline = [(0.006, 0.0), (0.040, 0.10), (0.036, 0.13), (0.050, 0.22), (0.044, 0.25), (0.030, 0.36), (0.0, 0.40), (-0.022, 0.34), (-0.028, 0.20), (-0.022, 0.17), (-0.024, 0.08), (-0.006, 0.0)]
    return panel([(x, y * long / 0.40) for x, y in outline], 0.006, "bandage", tuple(foot), axes, 15)


form_on_cushion = on_cushion(form, 0.67)
seal_on_cushion = on_cushion(seal, 0.80)
notarys_hand_on_cushion = on_cushion(notarys_hand, 0.78)
