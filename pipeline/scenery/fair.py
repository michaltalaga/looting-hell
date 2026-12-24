"""What hangs in the wind when the fair is over: a washing line and a puppet booth."""
import numpy as np

import remains
from forms import ball
from part import Part, Prop, Stain, pole, sheet
from sculpted import sculpted
from timber import beam, boards
from walls import crooked

CLAY = ("prop",)


def laundry_line() -> Prop:
    """Washing day, long ago: shrouds, a shirt with its holes, and a hide that was somebody's."""
    ends = ((-1.72, 2.04), (1.72, 2.00))
    parts = [beam((x, 0.02, 0), (x * 0.985, 0, high), 0.10, 0.10, "dark_wood", 1 + index, cuts=2, bend=0.03, ends=("sawn", "sharp")) for index, (x, high) in enumerate(ends)]
    parts += [beam((x, -0.33, 1.90), (x, 0.33, 1.95), 0.075, 0.07, "dark_wood", 4 + index, (0, 0, 1), cuts=1, ends=("broken", "sawn")) for index, (x, _) in enumerate(ends)]
    parts += [remains.lashing((x, 0, 1.92), (0, 0, 1), 0.075, 0.12, 6 + index) for index, (x, _) in enumerate(ends)]
    parts.append(remains.rope([(-1.72, 0, 1.94), (-0.85, 0, 1.86), (0.0, 0, 1.82), (0.85, 0, 1.85), (1.72, 0, 1.93)], 0.013, 2, 8))
    parts.append(remains.rag(((-1.56, -0.01, 1.91), (-0.84, -0.01, 1.86)), 1.22, "cloth", 10, 7, 6, 0.05, (0.05, -0.10, 0), 0.4, 0.05))
    parts += shirt(-0.36, 1.83, 20)
    parts.append(remains.rag(((0.12, -0.01, 1.825), (0.56, -0.01, 1.835)), 0.92, "black_cloth", 30, 5, 5, 0.04, (0.04, -0.08, 0), 0.55, 0.05))
    parts.append(hide(1.08, 1.86, 40))
    parts += [part for index, x in enumerate((-1.52, -0.90, -0.60, -0.14, 0.16, 0.52, 0.82, 1.36)) for part in [peg((x, 0, 1.90 - 0.075 * (1 - (x / 1.72) ** 2)), 50 + index)]]
    parts += [remains.skull((-1.70, -0.02, 2.02), 0.21, (6, 0, 14), True, 220, seed=60), remains.skull((1.42, -0.20, 0.10), 0.22, (-14, 10, -26), False, 200, seed=61), remains.bone((1.10, -0.26, 0.035), (1.46, -0.06, 0.04), 0.024, 62)]
    stains = (Stain("blood", (-1.12, 0, 1.05), (0.24, 0.3, 0.34)), Stain("blood", (-0.36, 0, 1.50), (0.12, 0.3, 0.16)), Stain("blood", (1.08, 0, 1.25), (0.30, 0.3, 0.40)))
    return Prop(parts, 512, mud=0.4, moss=0.1, shade_reach=0.3, stains=stains)


def shirt(x: float, high: float, seed: int) -> list[Part]:
    """A shirt pegged up by its shoulders, an arm hanging at each side."""
    body = remains.rag(((x - 0.24, -0.01, high), (x + 0.24, -0.01, high)), 0.78, "cloth", seed, 5, 5, 0.03, (0.04, -0.09, 0), 0.3, 0.045)
    sleeves = [remains.rag(((x + side * 0.25, -0.01, high), (x + side * 0.37, -0.01, high - 0.07)), 0.58, "cloth", seed + 2 + side, 2, 4, 0.0, (side * 0.05, -0.07, 0), 0.3, 0.02) for side in (-1, 1)]
    return [body, *sleeves]


def hide(x: float, high: float, seed: int) -> Part:
    """A skin stretched by its hands to dry, its legs trailing."""
    # Half its width at each step down: arms along the line, a waist, then legs with nothing between them.
    halves = (0.40, 0.24, 0.17, 0.19, 0.21, 0.22, 0.20)
    falls = (0.0, 0.15, 0.40, 0.62, 0.82, 1.05, 1.28)
    rng = np.random.default_rng(seed)
    surface, flat = np.zeros((len(halves), 5, 3), np.float32), np.zeros((len(halves), 5, 3), np.float32)
    for row, column in np.ndindex(len(halves), 5):
        across = (column - 2) / 2 * halves[row] * rng.uniform(0.9, 1.06)
        down = falls[row] + (0.10 * (1 - abs(across) / halves[row]) if row == 0 else rng.uniform(-0.02, 0.03))
        surface[row, column] = (x + across, -0.012 - 0.05 * np.sin(across * 9 + row) - 0.05 * (row / 6) ** 2, high - down)
        flat[row, column] = (falls[row], across, 0)
    kept = np.ones((len(halves) - 1, 4), bool)
    kept[4:, 1:3] = (False, False)
    return sheet(surface, flat, "meat", seed=seed, kept=kept)


def peg(at: tuple[float, float, float], seed: int) -> Part:
    """A finger bone, used for a peg."""
    x, y, z = at
    return pole([(x, y - 0.01, z + 0.035), (x, y - 0.018, z - 0.055)], [0.013, 0.010], "bone", 4, seed=seed, rough=0.2)


def puppet_booth() -> Prop:
    """A puppet booth still giving its last show: two little dead men on strings, and the hand that moved them."""
    posts = ((-0.76, -0.54), (0.76, -0.54), (-0.76, 0.54), (0.76, 0.54))
    parts = [beam((x, y, 0), (x * 1.01, y, 2.74), 0.09, 0.09, "dark_wood", 1 + index, cuts=2, bend=0.012) for index, (x, y) in enumerate(posts)]
    # The stage, its sill and the boards that close its back.
    parts += boards((-0.88, -0.70, 1.44), (0, 1.30, 0), (1.76, 0, 0), 5, 0.045, "wood", 6, 0.015, 0.05)
    parts += [beam((-0.92, -0.70, 1.42), (0.92, -0.70, 1.40), 0.12, 0.06, "dark_wood", 12, cuts=1), beam((-0.90, -0.56, 2.66), (0.90, -0.56, 2.68), 0.10, 0.07, "dark_wood", 13, cuts=1), beam((-0.90, 0.56, 2.68), (0.90, 0.56, 2.66), 0.10, 0.07, "dark_wood", 14, cuts=1)]
    parts += boards((-0.76, 0.52, 1.48), (1.52, 0, 0), (0, 0, 1.18), 7, 0.03, "wood", 16, 0.03, 0.10, lost=(5,), broken=(2,))
    # Striped cloth round its foot, and what is left of the curtains.
    parts += striped(((-0.80, -0.60), (0.80, -0.60)), 1.40, 8, 20, (0, -1, 0)) + striped(((0.82, -0.56), (0.82, 0.56)), 1.40, 6, 30, (1, 0, 0)) + striped(((-0.82, 0.56), (-0.82, -0.56)), 1.40, 6, 40, (-1, 0, 0)) + striped(((0.80, 0.60), (-0.80, 0.60)), 1.40, 8, 50, (0, 1, 0))
    parts += [remains.rag(((side * 0.72, -0.57, 2.62), (side * 0.44, -0.59, 2.60)), 1.06, "red_cloth", 60 + side, 3, 5, 0.02, (side * 0.10, -0.02, 0), 0.35, 0.05) for side in (-1, 1)]
    parts += [remains.rag(((-0.78, -0.62, 2.70), (0.78, -0.62, 2.70)), 0.26, "red_cloth", 64, 9, 2, 0.04, (0, -0.05, 0), 0.7, 0.03)]
    parts += roof(70)
    parts += puppet(-0.28, 1.98, "cloth", 80, -12) + puppet(0.26, 1.88, "red_cloth", 90, 16)
    # Whoever pulled the strings never let go of them.
    parts += remains.claw((0.04, 0.10, 2.36), 0.24, (150, 0, 12), 1.6, 100)
    parts += [remains.skull((0.0, -0.66, 3.02), 0.27, (4, 0, -6), True, 260, seed=101), remains.skull((-0.62, -0.62, 1.60), 0.20, (0, 0, 18), False, 190, seed=102)]
    parts += remains.candle((0.66, -0.62, 1.49), 0.13, 0.026, 103) + remains.candle((0.54, -0.64, 1.49), 0.08, 0.024, 104) + remains.candle((-0.80, -0.64, 1.49), 0.10, 0.026, 105)
    parts += remains.parchment((0.30, -0.665, 1.24), (0, -1, 0), 0.26, 0.34, 106)
    stains = (Stain("blood", (-0.10, -0.68, 1.40), (0.34, 0.20, 0.16)), Stain("blood", (0.1, -0.62, 0.9), (0.22, 0.2, 0.42)), Stain("blood", (0.0, -0.3, 1.46), (0.4, 0.3, 0.05)))
    return Prop(parts, 1024, crooked((0.014, 0.008), 0.0, (0.0, 1.0), 1.4, 0.025, 7), mud=0.45, moss=0.15, shade_reach=0.4, stains=stains)


def striped(top: tuple[tuple[float, float], tuple[float, float]], high: float, stripes: int, seed: int, out: tuple[float, float, float]) -> list[Part]:
    """Cloth of two colours sewn in stripes, hung from a rail down to the mud."""
    first, last = np.array(top[0]), np.array(top[1])
    places = [first + (last - first) * share for share in np.linspace(0, 1, stripes + 1)]
    return [remains.rag(((*near, high), (*far, high)), high - 0.06, "red_cloth" if index % 2 else "cloth", seed + index, 2, 5, 0.0, (0, 0, 0), 0.16, 0.018, out) for index, (near, far) in enumerate(zip(places, places[1:]))]


def roof(seed: int) -> list[Part]:
    """A little pointed roof of the same cloth, sagging between its ribs and torn open on one side."""
    top, eaves, depth = 3.24, 2.70, 0.66
    parts = [beam((-0.84, 0, top), (0.84, 0, top + 0.02), 0.07, 0.07, "dark_wood", seed, cuts=1, ends=("broken", "sawn"))]
    for side in (-1, 1):
        xs = np.linspace(-0.88, 0.88, 9)
        for stripe in range(8):
            rows = 4
            surface, flat = np.zeros((rows, 2, 3), np.float32), np.zeros((rows, 2, 3), np.float32)
            for row, end in np.ndindex(rows, 2):
                down, x = row / (rows - 1), xs[stripe + end]
                sag = 0.07 * np.sin(np.pi * down) * (0.6 + 0.4 * np.sin(np.pi * (x + 0.88) / 0.88) ** 2)
                surface[row, end] = (x, side * depth * down, top + 0.04 - (top + 0.04 - eaves) * down - sag)
                flat[row, end] = (down * 0.85, x, 0)
            kept = np.ones((rows - 1, 1), bool)
            if side < 0 and stripe in (5, 6):
                kept[stripe - 5 : 2] = False
            order = slice(None, None, side)
            parts.append(sheet(surface[:, order], flat[:, order], "red_cloth" if stripe % 2 else "cloth", seed=seed + 1 + stripe, kept=kept))
    return parts


def puppet(x: float, high: float, coat: str, seed: int, lean: float) -> list[Part]:
    """A puppet with a skull for a face, slumped on its strings, its little coat empty."""
    head = remains.skull((x, -0.36, high + 0.20), 0.24, (12, lean, lean), True, 200, seed=seed)
    hang = remains.rag(((x - 0.13, -0.35, high + 0.05), (x + 0.13, -0.35, high + 0.05)), 0.46, coat, seed + 1, 3, 4, 0.0, (0, -0.05, 0), 0.35, 0.03)
    arms = [remains.bone((x + side * 0.13, -0.36, high + 0.03), (x + side * 0.24, -0.42, high - 0.22), 0.016, seed + 2 + side) for side in (-1, 1)]
    legs = [remains.bone((x + side * 0.06, -0.38, high - 0.30), (x + side * 0.07, -0.44, high - 0.48), 0.016, seed + 5 + side) for side in (-1, 1)]
    strings = [remains.rope([start, end], 0.006, 1, seed + 8 + index, "rope", 3) for index, (start, end) in enumerate((((x, -0.34, 2.66), (x, -0.34, high + 0.30)), ((x - 0.10, -0.34, 2.66), (x - 0.24, -0.42, high - 0.20)), ((x + 0.10, -0.34, 2.66), (x + 0.24, -0.42, high - 0.20))))]
    return [head, hang, *arms, *legs, *strings, sculpted([ball((0, 0, 0), (0.09, 0.07, 0.11), CLAY, "bone")], 0.03, 60, (x, -0.33, high - 0.04), seed=seed + 12)]
