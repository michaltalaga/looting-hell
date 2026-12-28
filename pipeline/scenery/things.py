"""What stands about in and round the buildings of Hell and of the camp before it: racks, kegs, chests, lanterns, an anvil, a hearth, beds."""
import numpy as np

import remains
from forms import limb, slab
from goods import cleaver
from part import Part, all_moved, larger, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import band, beam, boards, staves

CLAY = ("prop",)
KEG = ((0.17, 0.0), (0.215, 0.18), (0.225, 0.32), (0.215, 0.46), (0.17, 0.64))


def keg(at: tuple[float, float, float], seed: int, lying: bool = False, turn: float = 0.0, size: float = 1.0) -> list[Part]:
    """A small cask, standing, or lying with its tap towards the front."""
    made = staves(KEG, 9, 0.022, "wood", seed) + [band(0.222, (0, 0, high), 0.045, 0.008, sides=9, seed=seed) for high in (0.13, 0.51)]
    made += [lathe([(0.175, high), (0.0, high)], "dark_wood", 9, seed=seed + 5) for high in (0.03, 0.61)]
    if lying:
        made.append(pole([(0, 0.12, 0.62), (0, 0.12, 0.76)], [0.022, 0.018], "bronze", 5, seed=seed + 6))
        made = all_moved(made, (0, 0.32, 0.225), turned((90, 0, 0)))
    return all_moved([moved(part) for part in scaled(made, size)], at, turned((0, 0, turn)))


def scaled(parts: list[Part], size: float) -> list[Part]:
    return parts if size == 1.0 else [larger(part, size) for part in parts]


def lantern(at: tuple[float, float, float], seed: int, size: float = 1.0) -> list[Part]:
    """An iron lantern hanging from this place."""
    made = [beam((0, 0, -0.44), (0, 0, -0.16), 0.17, 0.17, "ember", seed, cuts=0, bend=0, rough=0)]
    made += [pole([(x, y, -0.47), (x, y, -0.13)], [0.013, 0.013], "iron", 3, seed=seed + 1, ends=(False, False)) for x in (-0.10, 0.10) for y in (-0.10, 0.10)]
    made += [lathe([(0.15, -0.49), (0.15, -0.45), (0.0, -0.45)], "iron", 4, seed=seed + 2, smooth_skin=False), lathe([(0.17, -0.14), (0.05, -0.02), (0.0, 0.0)], "iron", 4, seed=seed + 3, smooth_skin=False)]
    return all_moved(scaled(made, size), at, turned((0, 0, 45)))


def lantern_post(at: tuple[float, float], high: float, seed: int, side: int = 1) -> list[Part]:
    x, y = at
    return [beam((x, y, 0), (x + 0.03, y, high), 0.12, 0.12, "dark_wood", seed, cuts=2, bend=0.02, ends=("sawn", "sharp")), beam((x - side * 0.1, y, high - 0.18), (x + side * 0.62, y, high - 0.12), 0.09, 0.09, "dark_wood", seed + 1, cuts=0), *lantern((x + side * 0.52, y, high - 0.16), seed + 2)]


def halberd(foot: tuple[float, float, float], top: tuple[float, float, float], seed: int) -> list[Part]:
    """A long shaft with an axe, a hook and a spike at its end."""
    start, end = np.array(foot, np.float32), np.array(top, np.float32)
    way = (end - start) / np.linalg.norm(end - start)
    side = np.cross((0, 1, 0), way)
    side /= np.linalg.norm(side)
    axes = np.stack([side, way, np.cross(side, way)], -1).astype(np.float32)
    blade = [(0.02, -0.16), (0.20, -0.21), (0.27, 0.0), (0.20, 0.21), (0.02, 0.10), (-0.03, 0.08), (-0.20, 0.02), (-0.05, -0.04)]
    return [
        pole([start, end], [0.022, 0.020], "wood", 5, seed=seed),
        panel(blade, 0.018, "iron", end - way * 0.10, axes, seed + 1),
        pole([end - way * 0.05, end + way * 0.36], [0.022, 0.002], "iron", 4, seed=seed + 2),
    ]


def rack(at: tuple[float, float], wide: float, count: int, seed: int, turn: float = 0.0) -> list[Part]:
    """A rail with halberds leaned on it."""
    half = wide / 2
    made = [beam((x, 0, 0), (x, 0.02, 1.32), 0.11, 0.11, "dark_wood", seed + index, cuts=1, ends=("sawn", "sharp")) for index, x in enumerate((-half, half))]
    made += [beam((-half - 0.12, -0.02, high), (half + 0.12, -0.02, high), 0.10, 0.08, "wood", seed + 3 + index, cuts=1) for index, high in enumerate((0.45, 1.12))]
    rng = np.random.default_rng(seed)
    for index, x in enumerate(np.linspace(-half + 0.16, half - 0.16, count)):
        made += halberd((x + rng.uniform(-0.05, 0.05), -0.42, 0.0), (x + rng.uniform(-0.10, 0.10), 0.10, 2.05 + rng.uniform(-0.1, 0.1)), seed + 10 + index * 4)
    return all_moved(made, (*at, 0), turned((0, 0, turn)))


def anvil(at: tuple[float, float, float], turn: float, seed: int, raised: float = 0.0) -> list[Part]:
    """An anvil on its block, its face 0.815 m high, or `raised` by so much more: at the height where the camp's hammer comes down (`handling/smithy.py`), so nothing lies on it."""
    face = [slab((0, 0, 0.23), (0.23, 0.085, 0.055), CLAY, "iron", rounding=0.012), limb([(0.20, 0, 0.23), (0.44, 0, 0.255)], [0.060, 0.012], CLAY, "iron", melt=0.03), slab((0, 0, 0.12), (0.085, 0.055, 0.09), CLAY, "iron", rounding=0.02, melt=0.05), slab((0, 0, 0.02), (0.17, 0.10, 0.035), CLAY, "iron", rounding=0.02, melt=0.04)]
    block = 0.53 + raised
    made = [lathe([(0.26, 0.0), (0.23, 0.10), (0.22, block - 0.01), (0.0, block)], "bark", 9, seed=seed, rough=0.05), sculpted(face, 0.022, 240, (0, 0, block), seed=seed + 1)]
    return all_moved(made, at, turned((0, 0, turn)))


def cauldron(at: tuple[float, float, float], radius: float, seed: int, filled: str = "gore", legs: bool = True) -> list[Part]:
    """A round iron pot with a lip; what's in it is a paint."""
    r = radius
    made = [lathe([(0.0, 0.0), (0.55 * r, 0.06 * r), (0.92 * r, 0.42 * r), (1.0 * r, 0.82 * r), (0.90 * r, 1.20 * r), (0.86 * r, 1.32 * r), (1.0 * r, 1.42 * r), (0.98 * r, 1.48 * r), (0.80 * r, 1.42 * r), (0.80 * r, 1.22 * r), (0.0, 1.22 * r)], "iron", 14, seed=seed, rough=0.03)]
    made.append(lathe([(0.82 * r, 1.27 * r), (0.4 * r, 1.30 * r), (0.0, 1.27 * r)], filled, 12, seed=seed + 1, rough=0.05))
    if legs:
        made += [pole([(0.62 * r * np.cos(turn), 0.62 * r * np.sin(turn), 0.30 * r), (0.80 * r * np.cos(turn), 0.80 * r * np.sin(turn), -0.34 * r)], [0.13 * r, 0.07 * r], "iron", 5, seed=seed + 2) for turn in (0.5, 2.6, 4.7)]
        made = all_moved(made, (0, 0, 0.34 * r))
    return all_moved(made, at)


def pallet(at: tuple[float, float, float], turn: float, seed: int, bloody: bool = True) -> list[Part]:
    """A sick man's bed: a low frame, a straw sack and a folded blanket at its foot; 0.95 m wide, 2.05 long, its head away from the front."""
    made = [beam((side * 0.42, -1.0, 0.24), (side * 0.42, 1.0, 0.24), 0.09, 0.12, "dark_wood", seed + side, (0, 0, 1), cuts=1) for side in (-1, 1)]
    made += [beam((-0.48, end * 0.96, 0.22), (0.48, end * 0.96, 0.22), 0.10, 0.10, "dark_wood", seed + 3 + end, (0, 0, 1), cuts=0) for end in (-1, 1)]
    made += [beam((x * 0.43, y * 0.96, 0), (x * 0.43, y * 0.96, 0.55 if y > 0 else 0.36), 0.09, 0.09, "dark_wood", seed + 6 + x + 3 * y, cuts=0) for x in (-1, 1) for y in (-1, 1)]
    made.append(sculpted([slab((0, 0, 0.31), (0.39, 0.92, 0.075), CLAY, "sacking", rounding=0.06), slab((0, 0.72, 0.40), (0.30, 0.17, 0.06), CLAY, "bandage", rounding=0.05), slab((0, -0.70, 0.40), (0.40, 0.22, 0.05), CLAY, "blanket", rounding=0.04)], 0.05, 260, seed=seed + 12))
    made += [remains.rag(((-0.30, -0.93, 0.42), (0.34, -0.93, 0.42)), 0.30, "red_cloth" if bloody else "blanket", seed + 13, 4, 2, 0.02).but(loose=None)]
    return all_moved(made, at, turned((0, 0, turn)))


def skulls(places: list[tuple[float, float, float]], seed: int, size: float = 0.25) -> list[Part]:
    rng = np.random.default_rng(seed)
    return [remains.skull(place, size, (rng.uniform(-14, 10), rng.uniform(-14, 14), rng.uniform(-50, 50)), bool(rng.uniform() < 0.6), 180, seed=seed + index) for index, place in enumerate(places)]


def candles(places: list[tuple[float, float, float]], seed: int) -> list[Part]:
    rng = np.random.default_rng(seed)
    return [part for index, place in enumerate(places) for part in remains.candle(place, rng.uniform(0.09, 0.22), rng.uniform(0.028, 0.040), seed + index)]


def hung(at: tuple[float, float, float], what: list[Part], drop: float, seed: int, paint: str = "iron") -> list[Part]:
    """Something hung on a rope or a chain from a place; its own top is at 0."""
    x, y, z = at
    return [remains.rope([(x, y, z), (x, y, z - drop)], 0.012, 1, seed, paint, 3), *all_moved(what, (x, y, z - drop))]


def ham(seed: int, size: float = 1.0) -> list[Part]:
    shape = [limb([(0, 0, -0.06), (0.01, 0, -0.24), (0.0, 0, -0.46)], [0.035, 0.11, 0.085], CLAY, "meat"), limb([(0, 0, 0.0), (0, 0, -0.10)], [0.022, 0.024], CLAY, "bone", melt=0.01)]
    return [sculpted(shape, 0.030, 110, scale=size, seed=seed)]


def table(at: tuple[float, float], long: float, seed: int, wide: float = 0.72, high: float = 0.76, turn: float = 0.0) -> list[Part]:
    """A trestle table, its length across."""
    made = boards((-long / 2, -wide / 2, high), (0, wide, 0), (long, 0, 0), 4, 0.05, "wood", seed, 0.02, 0.05)
    for index, x in enumerate((-long * 0.36, long * 0.36)):
        made += [beam((x, side * wide * 0.52, 0), (x, side * -wide * 0.16, high - 0.03), 0.10, 0.07, "dark_wood", seed + 6 + index * 3 + side, (1, 0, 0), cuts=0) for side in (-1, 1)]
        made.append(beam((x, -wide * 0.45, high - 0.07), (x, wide * 0.45, high - 0.07), 0.09, 0.07, "dark_wood", seed + 14 + index, (1, 0, 0), cuts=0))
    return all_moved(made, (*at, 0), turned((0, 0, turn)))


def bench(at: tuple[float, float], long: float, seed: int, turn: float = 0.0) -> list[Part]:
    """A plank on two stumps, 0.45 m high, its length across."""
    made = [beam((-long / 2, 0, 0.42), (long / 2, 0, 0.42), 0.32, 0.06, "wood", seed, (0, 0, 1), cuts=1)]
    made += [beam((x, 0, 0), (x, 0, 0.40), 0.26, 0.12, "dark_wood", seed + 1 + index, (1, 0, 0), cuts=0) for index, x in enumerate((-long * 0.38, long * 0.38))]
    return all_moved(made, (*at, 0), turned((0, 0, turn)))


def tankard(at: tuple[float, float, float], seed: int) -> list[Part]:
    x, y, z = at
    return [lathe([(0.055, 0.0), (0.050, 0.14), (0.042, 0.14), (0.042, 0.11), (0.0, 0.11)], "dark_wood", 7, at, seed=seed), pole([(x + 0.05, y, z + 0.12), (x + 0.10, y, z + 0.09), (x + 0.055, y, z + 0.03)], [0.010, 0.010, 0.010], "iron", 3, seed=seed + 1)]


def blade(at: tuple[float, float, float], way: tuple[float, float, float], seed: int) -> list[Part]:
    """A cleaver laid or driven in, its edge along `way`."""
    edge = np.array(way, np.float32) / np.linalg.norm(way)
    back = np.cross(edge, (0.3, 0.2, 1.0))
    back /= np.linalg.norm(back)
    return cleaver(at, np.stack([edge, back, np.cross(edge, back)], -1).astype(np.float32), seed)


def hearth(x: float, y: float, wide: float, seed: int) -> list[Part]:
    """A block of stone with a bed of coals in its top, and tools stuck in it."""
    made = [beam((x - wide / 2, y, 0.42), (x + wide / 2, y, 0.42), 0.90, 1.05, "masonry", seed, cuts=1, bend=0, rough=0.02)]
    made += [beam((x + dx - 0.02, y - 0.5, 0.92), (x + dx + 0.02, y + 0.5, 0.92), 0.16, 0.16, "rock", seed + 1 + index, (0, 0, 1), cuts=0, rough=0.08) for index, dx in enumerate((-wide / 2 + 0.06, wide / 2 - 0.06))]
    made.append(beam((x - wide / 2 + 0.1, y, 0.90), (x + wide / 2 - 0.1, y, 0.90), 0.86, 0.10, "coals", seed + 4, (0, 0, 1), 0, 0.05, 1))
    made += [pole([(x + dx, y - 0.05, 0.92), (x + dx * 1.3, y - 0.75, 1.12)], [0.020, 0.018], "iron", 4, seed=seed + 5 + index) for index, dx in enumerate((-0.28, 0.05, 0.34))]
    return made


def bellows(at: tuple[float, float, float], turn: float, seed: int) -> list[Part]:
    leaf = [(-0.05, -0.55), (0.05, -0.55), (0.32, -0.05), (0.30, 0.40), (0.0, 0.52), (-0.30, 0.40), (-0.32, -0.05)]
    flat = np.eye(3, dtype=np.float32)
    made = [panel(leaf, 0.05, "wood", (0, 0, 0), flat, seed), panel(leaf, 0.05, "wood", (0, 0.04, 0.34), turned((12, 0, 0)), seed + 1)]
    made += [panel([(x * (0.93 if index % 2 else 0.80), y * (0.93 if index % 2 else 0.80)) for x, y in leaf], 0.055, "strap", (0, 0.01 * index, 0.05 + 0.055 * index), turned((2.2 * index, 0, 0)), seed + 2 + index) for index in range(5)]
    made += [pole([(0, -0.52, 0.08), (0, -0.95, 0.06)], [0.055, 0.03], "iron", 6, seed=seed + 8)]
    return all_moved(made, at, turned((0, 0, turn)))


def bell(at: tuple[float, float, float], size: float, seed: int, paint: str = "bronze") -> list[Part]:
    """A great cracked bell hanging from this place, with its clapper."""
    shape = [(0.0, 0.0), (0.16, -0.02), (0.24, -0.10), (0.28, -0.34), (0.33, -0.56), (0.45, -0.74), (0.42, -0.76), (0.30, -0.60), (0.0, -0.30)]
    made = [lathe(shape[::-1], paint, 14, seed=seed, rough=0.02), pole([(0, 0, -0.3), (0.03, 0, -0.78)], [0.02, 0.055], "iron", 5, seed=seed + 1), beam((-0.10, 0, 0.04), (0.10, 0, 0.04), 0.12, 0.10, "iron", seed + 2, cuts=0)]
    return all_moved([larger(part, size) for part in made], at)
