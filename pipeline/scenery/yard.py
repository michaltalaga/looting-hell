"""What stands about a yard or a field: fences, barrels, crates, carts and the like."""
import numpy as np

import remains
from part import Part, Prop, Stain, pole
from timber import beam


SKULL_STAKE = 3
"""Which of the fence's stakes carries a skull."""


def fence() -> Prop:
    """A fence of sharpened stakes lashed to bent rails, a skull on one of them."""
    rng = np.random.default_rng(5)
    parts = []
    for index, x in enumerate(np.linspace(-1.42, 1.42, 13)):
        post = index in (0, 6, 12)
        tall = rng.uniform(0.92, 1.06) if post or index == SKULL_STAKE else rng.uniform(0.62, 0.98)
        lean, size = rng.uniform(-0.09, 0.09), 0.125 if post else rng.uniform(0.070, 0.10)
        end = "broken" if index in (4, 9) else "sharp"
        parts.append(beam((x, 0.02, -0.03), (x + lean, rng.uniform(-0.02, 0.02), tall * (0.62 if end == "broken" else 0.88)), size, size * 0.85, "dark_wood" if post else "wood", 10 + index, cuts=1, bend=0.02, rough=0.13, ends=("sawn", end)))
        if post or index % 3 == 1:
            parts.append(remains.lashing((x + lean * 0.5, 0.0, 0.50), (0, 0, 1), size * 0.78, 0.10, 30 + index))
    parts += [beam((-1.5, -0.055, 0.30), (1.5, -0.05, 0.36), 0.085, 0.05, "wood", 50, cuts=3, bend=0.012, rough=0.12), beam((-1.5, -0.05, 0.66), (0.62, -0.06, 0.60), 0.080, 0.05, "wood", 51, cuts=2, bend=0.012, rough=0.12, ends=("sawn", "broken")), beam((0.45, 0.06, 0.58), (1.5, 0.05, 0.68), 0.080, 0.05, "wood", 52, cuts=1, bend=0.012, rough=0.12)]
    parts.append(remains.rope([(x, -0.10 + 0.02 * np.sin(x * 9), 0.80 - 0.07 * np.sin(x * 2.2) ** 2) for x in np.linspace(-1.48, 1.48, 12)], 0.008, 1, 60, "iron", 3))
    parts += [barb for index, x in enumerate(np.linspace(-1.3, 1.3, 9)) for barb in thorn((x, -0.10 + 0.02 * np.sin(x * 9), 0.80 - 0.07 * np.sin(x * 2.2) ** 2), 70 + index)]
    parts += [remains.skull((-0.70, 0.0, 1.02), 0.25, (-8, 6, 14)), remains.skull((0.95, -0.03, 0.10), 0.22, (-24, 40, 30), jaw=False, seed=4)]
    return Prop(parts, 512, mud=0.30, moss=0.4, shade_reach=0.25, stains=(Stain("blood", (-0.72, -0.05, 0.72), (0.12, 0.12, 0.30)), Stain("blood", (0.5, -0.05, 0.75), (0.16, 0.12, 0.25))))


def thorn(at: tuple[float, float, float], seed: int) -> list[Part]:
    """A barb twisted into a wire."""
    rng = np.random.default_rng(seed)
    middle, way = np.array(at), rng.normal(0, 1, 3)
    way = way / np.linalg.norm(way) * 0.055
    return [pole([middle - way, middle, middle + way], [0.001, 0.009, 0.001], "iron", 3, seed=seed, ends=(False, False))]
