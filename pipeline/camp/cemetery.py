"""Where the band buries its dead: graves that say how much a fighter had come to be worth, the one dug for the next, and what fences them in. A grave takes 0.95 by 2.2 metres, its head to the back."""
import numpy as np

import remains
from forms import Form, ball, slab
from graves import winged_skull
from part import Part, Prop, Stain, all_moved, panel, pole, turned
from roofs import roof
from sculpted import sculpted
from things import candles, hung, lantern, skulls
from timber import beam, boards
from walls import gothic

CLAY = ("prop",)
HEAD = 0.92
"""How far behind a grave's middle what marks it stands, in metres."""
PIT = 0.09
"""How high the black of an open grave lies, in metres: well over the ground and what grows on it, as the game sinks models in by a few centimetres, and two faces at one height flicker through each other."""


def clods(places: list[tuple[float, float, float]], seed: int, large: float = 0.13) -> list[Part]:
    """Lumps of earth that rolled off a spade."""
    rng = np.random.default_rng(seed)
    lumps = []
    for index, (x, y, z) in enumerate(places):
        across = rng.normal(size=3) * (1, 1, 0.35)
        across *= large * rng.uniform(0.35, 0.65) / np.linalg.norm(across)
        lumps.append(beam((x - across[0], y - across[1], z - across[2]), (x + across[0], y + across[1], z + across[2]), large * rng.uniform(0.6, 1.0), large * rng.uniform(0.5, 0.8), "soil", seed + index, tuple(rng.normal(size=3)), cuts=0, rough=0.28))
    return lumps


def heap_top(x: float, y: float) -> float:
    """How high the earth of a grave lies there."""
    return 0.29 * max(0.0, 1 - (x / 0.50) ** 2 - ((y + 0.20) / 1.12) ** 2) ** 0.5 - 0.02


def mound(seed: int, triangles: int = 170, loose: int = 9) -> list[Part]:
    """Earth heaped over somebody, not yet settled: a low, uneven heap with lumps on it and beside it."""
    rng = np.random.default_rng(seed)
    uneven: list[Form] = [ball((x := rng.uniform(-0.28, 0.28), y := rng.uniform(-0.95, 0.55), heap_top(x, y) - 0.10), (rng.uniform(0.12, 0.22), rng.uniform(0.14, 0.26), rng.uniform(0.12, 0.17)), CLAY, "soil", melt=0.07) for _ in range(12)]
    heaped = sculpted([ball((0, -0.20, -0.04), (0.47, 1.08, 0.27), CLAY, "soil"), *uneven], 0.05, triangles, seed=seed)
    places = [(x := rng.uniform(-0.40, 0.40), y := rng.uniform(-1.05, 0.60), heap_top(x, y) + 0.05) for _ in range(loose)]
    return [heaped, *clods(places, 200 + 20 * seed)]


def pebbles_round(seed: int, count: int) -> list[Part]:
    """Stones laid round a mound by somebody who cared a little."""
    rng = np.random.default_rng(seed)
    places = [(side * 0.45, y) for y in np.linspace(-1.05, 0.55, count) for side in (-1, 1)]
    return [beam((x - 0.09, y, 0.04), (x + 0.09, y + rng.uniform(-0.05, 0.05), 0.05), rng.uniform(0.13, 0.20), rng.uniform(0.12, 0.17), "rock", seed + index, (0, 0, 1), cuts=0, rough=0.2) for index, (x, y) in enumerate(places)]


def crossed(at: tuple[float, float], high: float, wide: float, seed: int, paint: str = "wood") -> list[Part]:
    """Two sticks tied into a cross."""
    x, y = at
    arm = high * 0.70
    return [
        beam((x, y, -0.15), (x + 0.02, y, high), 0.105, 0.075, paint, seed, cuts=2, bend=0.03, ends=("sawn", "broken")),
        beam((x - wide / 2, y - 0.06, arm - 0.03), (x + wide / 2, y - 0.06, arm + 0.04), 0.090, 0.055, paint, seed + 1, cuts=1, bend=0.03, ends=("broken", "sawn")),
        remains.lashing((x, y - 0.03, arm), (0.4, 0, 1), 0.085, 0.13, seed + 2, 5),
    ]


def grave_cross() -> Prop:
    """What most get: two sticks and a rope."""
    parts = [*mound(1), *all_moved(crossed((0, HEAD), 1.15, 0.66, 10), turn=turned((-5, 4, 0)))]
    parts += [remains.rag(((-0.31, HEAD - 0.11, 0.84), (-0.07, HEAD - 0.11, 0.86)), 0.50, "sacking", 20, 4, 4, 0.10)]
    return Prop(parts, 256, mud=0.3, moss=0.15, shade_reach=0.35)


def grave_stake() -> Prop:
    """The other thing most get: a stake, and somebody's head on the mound to keep them company."""
    parts = [*mound(2), beam((0.04, HEAD, -0.15), (-0.05, HEAD + 0.05, 1.30), 0.12, 0.10, "dark_wood", 10, cuts=2, bend=0.05, ends=("sawn", "sharp"))]
    parts += [remains.lashing((-0.02, HEAD + 0.03, 0.92), (0, 0, 1), 0.085, 0.10, 12, 5), remains.bone((-0.32, HEAD - 0.06, 0.80), (0.28, HEAD - 0.06, 1.04), 0.036, 13), remains.bone((0.30, HEAD - 0.08, 0.80), (-0.34, HEAD - 0.08, 1.02), 0.036, 14)]
    parts += [remains.skull((0.05, 0.42, 0.33), 0.25, (-12, 6, -14), False, 170, seed=15)]
    return Prop(parts, 256, mud=0.3, moss=0.15, shade_reach=0.35)


def grave_board() -> Prop:
    """For one who had come through a few fights: a carved board under a roof of its own."""
    carved = [slab((0, HEAD, 0.52), (0.27, 0.045, 0.62), CLAY, "wood", rounding=0.02), *winged_skull((0, HEAD - 0.075, 0.84), 0.42, "bone")]
    parts = [*mound(3), *pebbles_round(30, 4), sculpted(carved, 0.028, 250, seed=31)]
    for side in (-1, 1):
        parts.append(beam((side * 0.21, HEAD - 0.02, 1.13), (side * 0.215, HEAD - 0.02, 1.15), 0.30, 0.05, "dark_wood", 34 + side, cuts=0))
        parts.append(beam((side * 0.40, HEAD - 0.03, 1.04), (-side * 0.03, HEAD - 0.03, 1.34), 0.30, 0.035, "dark_wood", 38 + side, (side * 0.6, 0, 0.8), cuts=0))
    parts += candles([(-0.18, HEAD - 0.24, 0.10)], 44)
    return Prop(parts, 256, mud=0.3, moss=0.3, shade_reach=0.35)


def grave_stone() -> Prop:
    """For one of the old hands: a stone with a winged skull cut in it, edged with more of the same."""
    stone = [slab((0, HEAD, 0.50), (0.36, 0.085, 0.50), CLAY, "rock", rounding=0.03), ball((0, HEAD, 0.96), (0.36, 0.085, 0.25), CLAY, "rock", melt=0.02), slab((0, HEAD, 0.05), (0.45, 0.16, 0.13), CLAY, "rock", rounding=0.03, melt=0.02), *winged_skull((0, HEAD - 0.115, 0.90), 0.58, "bone")]
    stone += [slab((0.02 * (row % 2), HEAD - 0.095, 0.62 - row * 0.09), (0.23 - 0.05 * (row % 3), 0.020, 0.014), CLAY, "hollow", rounding=0.006, cut=True) for row in range(4)]
    parts = [*mound(4), sculpted(stone, 0.024, 420, turn=turned((-3, 2, 0)), seed=41)]
    parts += [beam((side * 0.47, -1.08, 0.05), (side * 0.47, 0.72, 0.06), 0.13, 0.15, "rock", 44 + side, (0, 0, 1), cuts=1, rough=0.12) for side in (-1, 1)] + [beam((-0.50, -1.12, 0.05), (0.50, -1.12, 0.05), 0.14, 0.15, "rock", 48, (0, 0, 1), cuts=1, rough=0.12)]
    parts += candles([(-0.26, HEAD - 0.26, 0.11), (-0.17, HEAD - 0.32, 0.11), (0.28, HEAD - 0.27, 0.11)], 50)
    return Prop(parts, 512, mud=0.25, moss=0.45, shade_reach=0.35)


def grave_leader() -> Prop:
    """For whoever led the band: a chest of stone, they themselves cut on its lid, hands on a sword."""
    chest = [slab((0, -0.12, 0.24), (0.42, 0.98, 0.26), CLAY, "rock", rounding=0.03), slab((0, -0.12, 0.05), (0.49, 1.06, 0.10), CLAY, "rock", rounding=0.03, melt=0.02), slab((0, -0.12, 0.54), (0.48, 1.05, 0.065), CLAY, "rock", rounding=0.03, melt=0.01)]
    chest += [slab((side * 0.44, y, 0.27), (0.05, 0.15, 0.13), CLAY, "hollow", rounding=0.02, cut=True) for side in (-1, 1) for y in (-0.78, -0.34, 0.10, 0.54)] + [slab((x, -1.10, 0.27), (0.12, 0.06, 0.13), CLAY, "hollow", rounding=0.02, cut=True) for x in (-0.19, 0.19)]
    lying = [ball((0, 0.62, 0.70), (0.115, 0.135, 0.125), CLAY, "rock"), slab((0, 0.66, 0.61), (0.21, 0.17, 0.05), CLAY, "rock", rounding=0.04, melt=0.02), ball((0, 0.22, 0.64), (0.23, 0.33, 0.13), CLAY, "rock", melt=0.03), ball((0, -0.38, 0.62), (0.20, 0.55, 0.11), CLAY, "rock", melt=0.05), *[ball((side * 0.09, -0.93, 0.68), (0.055, 0.06, 0.10), CLAY, "rock", melt=0.03) for side in (-1, 1)]]
    lying += [slab((0, -0.18, 0.755), (0.035, 0.50, 0.022), CLAY, "rock", rounding=0.01, melt=0.01), slab((0, 0.24, 0.765), (0.15, 0.030, 0.026), CLAY, "rock", rounding=0.01, melt=0.01), ball((0, 0.33, 0.785), (0.085, 0.07, 0.055), CLAY, "rock", melt=0.02)]
    cross = [slab((0, HEAD + 0.14, 0.85), (0.085, 0.065, 0.95), CLAY, "rock", rounding=0.025), slab((0, HEAD + 0.14, 1.35), (0.34, 0.06, 0.08), CLAY, "rock", rounding=0.025, melt=0.03)]
    parts = [sculpted(chest, 0.045, 300, seed=61), sculpted(lying, 0.030, 420, seed=62), sculpted(cross, 0.035, 130, turn=turned((-2, 3, 0)), seed=63)]
    parts += candles([(-0.38, 0.76, 0.60), (0.36, 0.80, 0.60), (0.40, -1.02, 0.60), (-0.40, -0.98, 0.60), (-0.20, HEAD - 0.02, 0.60)], 66)
    parts += [remains.skull((0.0, HEAD + 0.06, 1.36), 0.24, (-6, 0, 8), False, 180, seed=74), remains.rag(((-0.30, HEAD + 0.05, 1.30), (0.30, HEAD + 0.05, 1.32)), 0.62, "red_cloth", 75, 5, 4, 0.08)]
    return Prop(parts, 512, mud=0.2, moss=0.35, shade_reach=0.4)


def open_grave() -> Prop:
    """Dug and waiting: banks of earth round a black hole, a ladder out of it, and the shovel left standing in the heap. It takes little more room than a grave does, for it lies among them."""
    rng = np.random.default_rng(7)
    round_it = [(side * rng.uniform(0.60, 0.68), y + rng.uniform(-0.08, 0.08), 0.0) for side in (-1, 1) for y in np.linspace(-1.05, 1.05, 6)] + [(x, end * rng.uniform(1.10, 1.16), 0.0) for end in (-1, 1) for x in (-0.42, 0.0, 0.42)]
    banks = [ball(at, (rng.uniform(0.17, 0.25), rng.uniform(0.17, 0.27), rng.uniform(0.12, 0.26)), CLAY, "soil", melt=0.05) for at in round_it]
    heap = [ball((-0.93, -0.05, 0.0), (0.34, 1.05, 0.62), CLAY, "soil", melt=0.08), *[ball((-0.93 + rng.uniform(-0.16, 0.16), y + rng.uniform(-0.1, 0.1), 0.34 + 0.16 * rng.uniform()), rng.uniform(0.12, 0.22, 3), CLAY, "soil", melt=0.06) for y in np.linspace(-0.75, 0.7, 9)]]
    dug = slab((0, 0, 0.0), (0.46, 1.02, 1.0), CLAY, "soil", rounding=0.05, cut=True)
    parts = [sculpted([*banks, *heap, dug], 0.055, 460, seed=71), panel([(-0.58, -1.14), (0.58, -1.14), (0.58, 1.14), (-0.58, 1.14)], 0.02, "pit", (0, 0, PIT), np.eye(3, dtype=np.float32), 72)]
    parts += clods([(x + rng.uniform(-0.25, 0.25), y + rng.uniform(-0.2, 0.2), 0.05 + 0.22 * (index % 2)) for index, (x, y, _) in enumerate(round_it)] + [(-0.93 + rng.uniform(-0.28, 0.28), rng.uniform(-1.0, 1.0), 0.40) for _ in range(8)], 300, 0.16)
    parts += [beam((side * 0.17 + 0.05, 0.62, 0.0), (side * 0.16 + 0.05, 1.16, 1.05), 0.06, 0.06, "dark_wood", 73 + side, cuts=1) for side in (-1, 1)] + [beam((-0.13, 0.62 + 0.54 * share, 1.05 * share), (0.23, 0.62 + 0.54 * share, 1.05 * share), 0.045, 0.045, "wood", 76 + index, cuts=0) for index, share in enumerate((0.25, 0.55, 0.85))]
    parts += [pole([(-0.98, 0.02, 0.45), (-0.86, -0.10, 1.70)], [0.024, 0.021], "pale_wood", 5, seed=80), beam((-0.97, -0.10, 1.70), (-0.75, -0.10, 1.72), 0.045, 0.045, "pale_wood", 81, cuts=0), panel([(-0.12, -0.17), (0.12, -0.17), (0.12, 0.13), (-0.12, 0.13)], 0.02, "iron", (-0.99, 0.04, 0.58), None, 82)]
    parts += [remains.bone((-0.98, -0.62, 0.62), (-0.70, -0.82, 0.50), 0.036, 83), remains.skull((-0.76, -0.42, 0.60), 0.23, (-20, 14, 40), False, 180, seed=84)]
    return Prop(parts, 512, mud=0, shade_reach=0.4)


def cemetery_gate() -> Prop:
    """A gate with a roof over it, where a coffin may wait out of the rain; the way through runs from the front to the back."""
    half, deep, eave = 1.25, 0.72, 2.45
    parts: list[Part] = []
    for index, (x, y) in enumerate(((-half, -deep), (half, -deep), (half, deep), (-half, deep))):
        parts.append(beam((x, y, -0.2), (x * 0.99, y, eave), 0.20, 0.20, "dark_wood", 10 + index, cuts=2, bend=0.012))
        parts.append(beam((x, y, 0.0), (x, y, 0.36), 0.38, 0.38, "rock", 16 + index, cuts=0, rough=0.08))
    parts += [beam((-half - 0.25, side * deep, eave), (half + 0.25, side * deep, eave), 0.18, 0.17, "dark_wood", 22 + side, cuts=2, bend=0.01) for side in (-1, 1)] + [beam((side * half, -deep - 0.2, eave - 0.15), (side * half, deep + 0.2, eave - 0.15), 0.16, 0.14, "dark_wood", 26 + side, cuts=1) for side in (-1, 1)]
    parts += [beam((side * half, -deep, 1.65), (side * (half - 0.62), -deep, eave - 0.05), 0.12, 0.11, "wood", 30 + side, cuts=1) for side in (-1, 1)]
    parts += roof(half + 0.42, deep + 0.42, eave + 0.02, 3.55, 4, "shingle", 34, ((1, 4), (2, 5)), 8)
    parts += [panel([(-0.72, -0.17), (0.72, -0.17), (0.66, 0.20), (-0.66, 0.20)], 0.05, "wood", (0, -deep - 0.56, eave + 0.16), None, 60)]
    parts += [remains.skull((0, -deep - 0.70, eave + 0.22), 0.42, (-6, 0, 0), True, 240, seed=61), remains.bone((-0.64, -deep - 0.64, eave + 0.02), (0.64, -deep - 0.64, eave + 0.34), 0.046, 62), remains.bone((0.64, -deep - 0.64, eave + 0.02), (-0.64, -deep - 0.64, eave + 0.34), 0.046, 63)]
    parts += hung((0.62, -deep, eave - 0.10), lantern((0, 0, 0), 64, 1.1), 0.22, 70)
    # Both leaves stand open: nobody is kept out.
    for side in (-1, 1):
        leaf = boards((0, 0, 0.14), (0.92, 0, 0), (0, 0, 1.12), 4, 0.04, "wood", 74 + 10 * side, 0.12, 0.22)
        leaf += [beam((0, -0.04, high), (0.92, -0.04, high), 0.09, 0.03, "iron", 90 + index, cuts=0) for index, high in enumerate((0.36, 1.0))]
        parts += all_moved(leaf, (side * (half - 0.10), deep + 0.05, 0), turned((0, 0, 90 - side * 16)))
    parts += skulls([(-half - 0.30, -deep - 0.10, 0.12), (-half - 0.08, -deep - 0.34, 0.12), (half + 0.28, -deep - 0.16, 0.12)], 100)
    return Prop(parts, 1024, mud=0.45, moss=0.35, shade_reach=0.6)


FENCE = 2.4
"""How long one length of the fence is, in metres."""


def cemetery_fence() -> Prop:
    """One length of a paling put up in a hurry, whatever was at hand."""
    half = FENCE / 2
    parts = [beam((side * half, 0, -0.15), (side * half + 0.02, 0, 1.12), 0.15, 0.14, "dark_wood", 2 + side, cuts=1, bend=0.02, ends=("sawn", "sharp")) for side in (-1,)]
    parts += [beam((-half, -0.05, high), (half, -0.05, high + 0.03 * (-1) ** index), 0.10, 0.06, "wood", 6 + index, cuts=2, bend=0.012) for index, high in enumerate((0.34, 0.78))]
    rng = np.random.default_rng(9)
    for index, x in enumerate(np.linspace(-half + 0.30, half - 0.22, 7)):
        if index == 4:
            continue
        lean = rng.uniform(-0.06, 0.06)
        parts.append(beam((x, -0.09, -0.05), (x + lean, -0.10, rng.uniform(0.86, 1.10)), rng.uniform(0.10, 0.15), 0.035, "wood" if index % 3 else "dark_wood", 12 + index, cuts=1, bend=0.02, ends=("sawn", "broken" if index % 3 == 1 else "sharp")))
    return Prop(parts, 256, mud=0.35, moss=0.35, shade_reach=0.3)


GRAVES = {"grave-cross": grave_cross, "grave-stake": grave_stake, "grave-board": grave_board, "grave-stone": grave_stone, "grave-leader": grave_leader, "open-grave": open_grave, "cemetery-gate": cemetery_gate, "cemetery-fence": cemetery_fence}
