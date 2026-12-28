"""Where the band buries its dead: graves, what marks them, which says how much a fighter had come to be worth, a grave while it is open, what fences them all in, and the hut of whoever digs them. A grave's head is to the back, and everything of it stands about the middle of its hole."""
from typing import Any
import numpy as np

import remains
from forms import Form, ball, slab
from graves import winged_skull
from part import Part, Prop, all_moved, panel, pole, turned
from roofs import roof
from sculpted import sculpted
from things import candles, hung, lantern, skulls
from timber import beam, boards
from walls import BACK, FRONT, LEFT, RIGHT, barred_window, crooked, old_door, planked

CLAY = ("prop",)
HEAD = 0.84
"""How far behind a grave's middle what marks it stands, in metres: `cemetery.ts` puts it there."""
HOLE = (0.40, 1.19)
"""How far a grave's hole reaches from its middle, to either side and to either end, in metres: the game cuts the ground open so far (`openGraves.ts`). A stretcher goes down into it, and those who carry it stand at its ends."""
DEEP = 0.92
"""How far down its floor is, in metres."""
LIP = 0.08
"""How high the hole's walls stand out of the ground, in metres: the game sinks models in by a few centimetres, and nothing may be seen between a wall and the ground."""
CELL = 0.05
"""How large the cells are that earth is sculpted in, in metres."""
LAYERS, LUMPS = 3, 4
"""The earth back in a grave lies in so many layers, each of so many lumps from one end to the other."""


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
    return 0.29 * max(0.0, 1 - (x / 0.50) ** 2 - ((y + 0.06) / 0.97) ** 2) ** 0.5 - 0.02


def trodden(seed: int) -> list[Form]:
    """Bare earth over all of a filled hole, flat and uneven at its edge: grass doesn't grow back at once."""
    rng = np.random.default_rng(seed)
    wide, long = HOLE
    edge = [(side * (wide + 0.03), y) for side in (-1, 1) for y in np.linspace(-long, long, 6)] + [(x, end * (long + 0.02)) for end in (-1, 1) for x in (-0.22, 0.22)]
    return [slab((0, 0, 0), (wide + 0.07, long + 0.06, 0.085), CLAY, "soil", rounding=0.05), *[ball((x, y, 0), (rng.uniform(0.09, 0.13), rng.uniform(0.12, 0.20), rng.uniform(0.075, 0.095)), CLAY, "soil", melt=0.04) for x, y in edge]]


def mound(seed: int, triangles: int = 230, loose: int = 9) -> list[Part]:
    """Earth heaped over somebody, not yet settled: a low, uneven heap with lumps on it and beside it, on the bare earth of their grave. It ends before their feet do, as whoever marks the grave next to those needs room to turn round there."""
    rng = np.random.default_rng(seed)
    uneven: list[Form] = [ball((x := rng.uniform(-0.28, 0.28), y := rng.uniform(-0.56, 0.55), heap_top(x, y) - 0.10), (rng.uniform(0.12, 0.22), rng.uniform(0.14, 0.26), rng.uniform(0.12, 0.17)), CLAY, "soil", melt=0.07) for _ in range(12)]
    heaped = sculpted([ball((0, -0.06, -0.04), (0.47, 0.93, 0.27), CLAY, "soil"), *uneven, *[form.but(melt=0.05) for form in trodden(seed)]], 0.05, triangles, seed=seed)
    places = [(x := rng.uniform(-0.40, 0.40), y := rng.uniform(-0.66, 0.60), heap_top(x, y) + 0.05) for _ in range(loose)]
    return [heaped, *clods(places, 200 + 20 * seed)]


def pebbles_round(seed: int, count: int) -> list[Part]:
    """Stones laid round a mound by somebody who cared a little."""
    rng = np.random.default_rng(seed)
    places = [(side * 0.45, y) for y in np.linspace(-0.92, 0.55, count) for side in (-1, 1)]
    return [beam((x - 0.09, y, 0.04), (x + 0.09, y + rng.uniform(-0.05, 0.05), 0.05), rng.uniform(0.13, 0.20), rng.uniform(0.12, 0.17), "rock", seed + index, (0, 0, 1), cuts=0, rough=0.2) for index, (x, y) in enumerate(places)]


def crossed(high: float, wide: float, seed: int, paint: str = "wood") -> list[Part]:
    """Two sticks tied into a cross."""
    arm = high * 0.70
    return [
        beam((0, 0, -0.15), (0.02, 0, high), 0.105, 0.075, paint, seed, cuts=2, bend=0.03, ends=("sawn", "broken")),
        beam((-wide / 2, -0.06, arm - 0.03), (wide / 2, -0.06, arm + 0.04), 0.090, 0.055, paint, seed + 1, cuts=1, bend=0.03, ends=("broken", "sawn")),
        remains.lashing((0, -0.03, arm), (0.4, 0, 1), 0.085, 0.13, seed + 2, 5),
    ]


def marking(parts: list[Part], side: int, **more: Any) -> Prop:
    """What marks a grave, on its own: whoever digs the graves carries it there. It stands about where it goes into the earth."""
    return Prop(parts, side, mud=0.2, shade_reach=0.35, keeps_middle=True, **more)


def cross() -> Prop:
    """What most get: two sticks and a rope."""
    parts = [*all_moved(crossed(1.15, 0.66, 10), turn=turned((-5, 4, 0))), remains.rag(((-0.31, -0.11, 0.84), (-0.07, -0.11, 0.86)), 0.50, "sacking", 20, 4, 4, 0.10)]
    return marking(parts, 256, moss=0.15)


def stake() -> Prop:
    """The other thing most get: a stake with two bones tied to it."""
    parts = [beam((0.04, 0, -0.15), (-0.05, 0.05, 1.30), 0.12, 0.10, "dark_wood", 10, cuts=2, bend=0.05, ends=("sawn", "sharp"))]
    parts += [remains.lashing((-0.02, 0.03, 0.92), (0, 0, 1), 0.085, 0.10, 12, 5), remains.bone((-0.32, -0.06, 0.80), (0.28, -0.06, 1.04), 0.036, 13), remains.bone((0.30, -0.08, 0.80), (-0.34, -0.08, 1.02), 0.036, 14)]
    return marking(parts, 256, moss=0.15)


def board() -> Prop:
    """For one who had come through a few fights: a carved board under a roof of its own."""
    carved = [slab((0, 0, 0.52), (0.34, 0.045, 0.62), CLAY, "wood", rounding=0.02), *winged_skull((0, -0.075, 0.84), 0.42, "bone")]
    parts = [sculpted(carved, 0.028, 250, seed=31)]
    for side in (-1, 1):
        parts.append(beam((side * 0.24, -0.02, 1.13), (side * 0.245, -0.02, 1.15), 0.30, 0.05, "dark_wood", 34 + side, cuts=0))
        parts.append(beam((side * 0.45, -0.03, 1.04), (-side * 0.03, -0.03, 1.36), 0.30, 0.035, "dark_wood", 38 + side, (side * 0.6, 0, 0.8), cuts=0))
    return marking(parts, 256, moss=0.3)


def stone() -> Prop:
    """For one of the old hands: a stone with a winged skull cut in it."""
    cut = [slab((0, 0, 0.50), (0.36, 0.085, 0.50), CLAY, "rock", rounding=0.03), ball((0, 0, 0.96), (0.36, 0.085, 0.25), CLAY, "rock", melt=0.02), slab((0, 0, 0.05), (0.45, 0.16, 0.13), CLAY, "rock", rounding=0.03, melt=0.02), *winged_skull((0, -0.115, 0.90), 0.58, "bone")]
    cut += [slab((0.02 * (row % 2), -0.095, 0.62 - row * 0.09), (0.23 - 0.05 * (row % 3), 0.020, 0.014), CLAY, "hollow", rounding=0.006, cut=True) for row in range(4)]
    return marking([sculpted(cut, 0.024, 420, turn=turned((-3, 2, 0)), seed=41)], 256, moss=0.45)


def stone_cross() -> Prop:
    """For whoever led the band, at the head of their tomb: a tall cross of stone with a skull and a red cloth on it."""
    cut = [slab((0, 0, 0.85), (0.085, 0.065, 0.95), CLAY, "rock", rounding=0.025), slab((0, 0, 1.35), (0.34, 0.06, 0.08), CLAY, "rock", rounding=0.025, melt=0.03)]
    parts = [sculpted(cut, 0.035, 130, turn=turned((-2, 3, 0)), seed=63), remains.skull((0.0, -0.08, 1.36), 0.24, (-6, 0, 8), False, 180, seed=74), remains.rag(((-0.30, -0.09, 1.30), (0.30, -0.09, 1.32)), 0.62, "red_cloth", 75, 5, 4, 0.08)]
    return marking(parts, 256, moss=0.35)


def grave_cross() -> Prop:
    """The grave of one who gets a cross: nothing but earth."""
    return Prop(mound(1), 256, mud=0.3, moss=0.15, shade_reach=0.35, keeps_middle=True)


def grave_stake() -> Prop:
    """The grave of one who gets a stake, somebody's head on it to keep them company."""
    return Prop([*mound(2), remains.skull((0.05, 0.42, 0.33), 0.25, (-12, 6, -14), False, 170, seed=15)], 256, mud=0.3, moss=0.15, shade_reach=0.35, keeps_middle=True)


def grave_board() -> Prop:
    """The grave of one who gets a board: stones laid round it, and a candle."""
    return Prop([*mound(3), *pebbles_round(30, 4), *candles([(-0.18, HEAD - 0.24, 0.12)], 44)], 256, mud=0.3, moss=0.3, shade_reach=0.35, keeps_middle=True)


def grave_stone() -> Prop:
    """The grave of one who gets a stone, edged with more of the same."""
    parts = [*mound(4), *[beam((side * 0.47, -1.08, 0.05), (side * 0.47, 0.64, 0.06), 0.13, 0.15, "rock", 44 + side, (0, 0, 1), cuts=1, rough=0.12) for side in (-1, 1)], beam((-0.50, -1.12, 0.05), (0.50, -1.12, 0.05), 0.14, 0.15, "rock", 48, (0, 0, 1), cuts=1, rough=0.12)]
    parts += candles([(-0.26, HEAD - 0.26, 0.13), (-0.17, HEAD - 0.32, 0.13), (0.28, HEAD - 0.27, 0.13)], 50)
    return Prop(parts, 512, mud=0.25, moss=0.45, shade_reach=0.35, keeps_middle=True)


def grave_leader() -> Prop:
    """The tomb of whoever led the band: a chest of stone, they themselves cut on its lid, hands on a sword."""
    chest = [slab((0, -0.10, 0.24), (0.42, 0.81, 0.26), CLAY, "rock", rounding=0.03), slab((0, -0.10, 0.05), (0.49, 0.89, 0.10), CLAY, "rock", rounding=0.03, melt=0.02), slab((0, -0.10, 0.54), (0.48, 0.88, 0.065), CLAY, "rock", rounding=0.03, melt=0.01)]
    chest += [slab((side * 0.44, y, 0.27), (0.05, 0.15, 0.13), CLAY, "hollow", rounding=0.02, cut=True) for side in (-1, 1) for y in (-0.66, -0.28, 0.09, 0.46)] + [slab((x, -0.91, 0.27), (0.12, 0.06, 0.13), CLAY, "hollow", rounding=0.02, cut=True) for x in (-0.19, 0.19)]
    lying = [ball((0, 0.54, 0.70), (0.115, 0.135, 0.125), CLAY, "rock"), slab((0, 0.58, 0.61), (0.21, 0.17, 0.05), CLAY, "rock", rounding=0.04, melt=0.02), ball((0, 0.17, 0.64), (0.23, 0.31, 0.13), CLAY, "rock", melt=0.03), ball((0, -0.34, 0.62), (0.20, 0.46, 0.11), CLAY, "rock", melt=0.05), *[ball((side * 0.09, -0.80, 0.68), (0.055, 0.06, 0.10), CLAY, "rock", melt=0.03) for side in (-1, 1)]]
    lying += [slab((0, -0.19, 0.755), (0.035, 0.47, 0.022), CLAY, "rock", rounding=0.01, melt=0.01), slab((0, 0.20, 0.765), (0.15, 0.030, 0.026), CLAY, "rock", rounding=0.01, melt=0.01), ball((0, 0.28, 0.785), (0.085, 0.07, 0.055), CLAY, "rock", melt=0.02)]
    parts = [sculpted(trodden(60), 0.05, 110, seed=60), sculpted(chest, 0.045, 300, seed=61), sculpted(lying, 0.030, 420, seed=62)]
    parts += candles([(-0.38, 0.62, 0.60), (0.36, 0.66, 0.60), (0.40, -0.90, 0.60), (-0.40, -0.86, 0.60), (-0.20, HEAD - 0.12, 0.60)], 66)
    return Prop(parts, 512, mud=0.2, moss=0.35, shade_reach=0.4, keeps_middle=True)


def grave_pit() -> Prop:
    """The hole itself, all of it under the ground: walls as a spade left them, with roots and stones in them, and a trodden floor."""
    rng = np.random.default_rng(17)
    wide, long = HOLE
    # Clay is drawn three cells past its box.
    reach = (wide + 0.16, long + 0.16)
    hollow: dict[str, Any] = {"cut": True, "lined": True}
    dug = [slab((0, 0, 0.5 - DEEP / 2), (wide + 0.015, long + 0.015, 0.5 + DEEP / 2), CLAY, "dug_earth", rounding=0.04, **hollow)]
    strokes = [((side * (wide + 0.01), y), (0.030, 0.11)) for side in (-1, 1) for y in np.linspace(-long + 0.10, long - 0.10, 10)] + [((x, end * (long + 0.01)), (0.09, 0.030)) for end in (-1, 1) for x in (-0.27, -0.09, 0.09, 0.27)]
    dug += [ball((x, y, rng.uniform(-0.75, -0.25)), (across, along, rng.uniform(0.18, 0.34)), CLAY, "dug_earth", melt=0.02, **hollow) for (x, y), (across, along) in strokes]
    dug += [ball((rng.uniform(-0.25, 0.25), y, -DEEP), (rng.uniform(0.14, 0.24), rng.uniform(0.16, 0.26), 0.05), CLAY, "dug_earth", melt=0.05) for y in np.linspace(-long + 0.2, long - 0.2, 7)]
    parts = [sculpted([slab((0, 0, 0), (reach[0] + 0.5, reach[1] + 0.5, 2 * DEEP), CLAY, "dug_earth"), *dug], CELL, 420, seed=90, box=((-reach[0], -reach[1], -DEEP - 0.12), (*reach, LIP - 3 * CELL)))]
    parts += [beam((side * (wide - 0.02), y - 0.06, high), (side * (wide - 0.01), y + 0.07, high + 0.02), 0.12, 0.13, "rock", 100 + index, (-side, 0, 0), cuts=0, rough=0.25) for index, (side, y, high) in enumerate(((-1, 0.62, -0.42), (1, 0.30, -0.30), (-1, -0.10, -0.60), (1, 0.86, -0.66)))]
    parts += [beam((0.10, long - 0.02, -0.52), (0.26, long - 0.01, -0.50), 0.13, 0.12, "rock", 106, cuts=0, rough=0.25)]
    roots = [((-0.18, long + 0.02, -0.16), (-0.14, long - 0.07, -0.24), (-0.17, long - 0.09, -0.42)), ((0.05, long + 0.02, -0.12), (0.02, long - 0.09, -0.19), (0.07, long - 0.10, -0.31)), ((-wide - 0.02, 0.35, -0.14), (-wide + 0.08, 0.32, -0.22), (-wide + 0.09, 0.36, -0.38)), ((wide + 0.02, 0.66, -0.15), (wide - 0.08, 0.70, -0.22), (wide - 0.07, 0.64, -0.40))]
    parts += [pole(root, [0.016, 0.012, 0.005], "dark_wood", 4, 2, seed=110 + index, rough=0.2) for index, root in enumerate(roots)]
    return Prop(parts, 512, mud=0, shade_reach=0.7, hole=(wide, long), keeps_middle=True)


def grave_earth() -> Prop:
    """The earth back in the hole, lump by lump: the lowest layer first, each from the head to the foot. The game throws each in, or out, on its own (`openGraves.ts`)."""
    rng = np.random.default_rng(27)
    wide, long = HOLE
    high, apart = DEEP / LAYERS, 2 * long / LUMPS
    parts = []
    for layer in range(LAYERS):
        for lump in range(LUMPS):
            y = long - apart * (lump + 0.5)
            z = -DEEP + high * (layer + 0.5)
            # The last ones stay under the ground around.
            swells = -0.08 if layer == LAYERS - 1 else 0.02
            lumpy = [ball((rng.uniform(-0.24, 0.24), y + rng.uniform(-0.2, 0.2), z + swells + rng.uniform(0, 0.04)), (rng.uniform(0.12, 0.18), rng.uniform(0.12, 0.18), 0.6 * high), CLAY, "shut_in_soil", melt=0.05) for _ in range(3)]
            parts.append(sculpted([slab((0, y, z), (wide - 0.01, apart / 2 + 0.03, high / 2), CLAY, "shut_in_soil", rounding=0.10), *lumpy], 0.05, 64, seed=120 + 10 * layer + lump))
    return Prop(parts, 256, mud=0, comes_apart=True, keeps_middle=True)


def grave_heap() -> Prop:
    """What came out of an open grave: banks of earth along the hole, all the rest in a narrow heap on its left. Nothing lies at the hole's ends or on its other side, where whoever carries a stretcher goes. It takes little more room than a grave does, for it lies among them."""
    rng = np.random.default_rng(7)
    wide, long = HOLE
    along_it = [(side * rng.uniform(wide + 0.07, wide + 0.12), y + rng.uniform(-0.08, 0.08), 0.0) for side in (-1, 1) for y in np.linspace(-long + 0.12, long - 0.12, 7)]
    banks = [ball(at, (rng.uniform(0.12, 0.16), rng.uniform(0.15, 0.19), rng.uniform(0.11, 0.19)), CLAY, "soil", melt=0.05) for at in along_it]
    ends = [ball((x, end * (long + 0.05), 0.0), (0.16, 0.07, 0.085), CLAY, "soil", melt=0.04) for end in (-1, 1) for x in (-0.30, 0.0, 0.30)]
    heap = [ball((-0.78, -0.02, 0.0), (0.24, 1.12, 0.60), CLAY, "soil", melt=0.08), *[ball((-0.78 + rng.uniform(-0.08, 0.08), y + rng.uniform(-0.1, 0.1), 0.34 + 0.16 * rng.uniform()), (rng.uniform(0.10, 0.17), *rng.uniform(0.12, 0.22, 2)), CLAY, "soil", melt=0.06) for y in np.linspace(-0.85, 0.8, 10)]]
    parts = [sculpted([*banks, *ends, *heap, slab((0, 0, 0), (wide, long, 1.0), CLAY, "soil", rounding=0.05, cut=True)], 0.05, 460, seed=71)]
    parts += clods([(x + rng.uniform(-0.02, 0.08) * np.sign(x), y + rng.uniform(-0.1, 0.1), 0.05 + 0.16 * (index % 2)) for index, (x, y, _) in enumerate(along_it)] + [(-0.78 + rng.uniform(-0.18, 0.18), rng.uniform(-1.0, 1.0), 0.40) for _ in range(8)], 300, 0.15)
    parts += [remains.bone((-0.86, -0.62, 0.62), (-0.66, -0.86, 0.50), 0.036, 83), remains.skull((-0.70, -0.42, 0.62), 0.23, (-20, 14, 40), False, 180, seed=84)]
    return Prop(parts, 512, mud=0, shade_reach=0.4, keeps_middle=True)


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


def hut() -> Prop:
    """Where whoever digs the graves lives and makes what marks them: a low hut of black planks, a light behind its window, with coffin lids, spare crosses and an unfinished stone about it."""
    wide, deep, foot, eave, ridge = 1.50, 1.10, 0.20, 1.92, 3.10
    front = -deep - 0.02
    parts = [beam((-wide - 0.10, 0, foot / 2), (wide + 0.10, 0, foot / 2), foot, 2 * deep + 0.24, "masonry", 1, bend=0, rough=0.03)]
    for index, (out, spot, half) in enumerate(((FRONT, (0, front, 0), wide), (BACK, (0, deep, 0), wide), (LEFT, (-wide, 0, 0), deep), (RIGHT, (wide, 0, 0), deep))):
        parts += planked(spot, out, 2 * half + 0.12, foot, eave, eave if out in (FRONT, BACK) else ridge - 0.12, 9 if out in (FRONT, BACK) else 7, 10 + index, "dark_wood")
    parts += [beam((x * wide, y * deep, 0.05), (x * (wide + 0.02), y * (deep + 0.02), eave + 0.03), 0.18, 0.18, "wood", 20 + x + 3 * y, cuts=1) for x in (-1, 1) for y in (-1, 1)]
    parts += roof(wide + 0.34, deep + 0.42, eave - 0.02, ridge, 5, "shingle", 30, ((2, 7), (3, 2)), 9)
    parts += old_door(-0.62, front - 0.10, 0.12, 0.80, 1.60, 50)
    parts += barred_window(0.66, front - 0.09, 1.22, 0.52, 0.50, FRONT, 70, 0)
    parts += [beam((-1.15, front - 0.42, 0.07), (-0.10, front - 0.42, 0.06), 0.42, 0.14, "rock", 80, (0, 0, 1), 0, 0.12)]
    parts += [remains.bone((-0.98, front - 0.34, 1.64), (-0.26, front - 0.34, 1.86), 0.040, 82), remains.bone((-0.26, front - 0.34, 1.64), (-0.98, front - 0.34, 1.86), 0.040, 83), remains.skull((-0.62, front - 0.42, 1.76), 0.27, (-8, 0, 6), False, 200, seed=81)]
    parts += hung((0.10, front - 0.34, eave + 0.02), lantern((0, 0, 0), 84), 0.16, 85)
    # The lid of a coffin against the front, and one not yet painted at the side.
    lid = [(-0.17, 0.0), (0.17, 0.0), (0.28, 1.12), (0.17, 1.62), (-0.17, 1.62), (-0.28, 1.12)]
    parts += all_moved([panel(lid, 0.05, "wood", (0, 0, 0), None, 90), beam((0, -0.05, 0.30), (0, -0.05, 1.40), 0.07, 0.03, "dark_wood", 91, cuts=0), beam((-0.15, -0.05, 1.08), (0.15, -0.05, 1.08), 0.07, 0.03, "dark_wood", 92, cuts=0)], (1.36, front - 0.50, 0.0), turned((-14, 0, 0)))
    parts += all_moved([panel(lid, 0.05, "pale_wood", (0, 0, 0), None, 93)], (wide + 0.46, -0.30, 0.0), turned((-13, 0, 90)))
    # What is still to be sold: crosses, and a stone nobody has cut a name in yet.
    parts += all_moved(crossed(1.22, 0.58, 95), (-1.42, front - 0.46, 0.10), turned((-13, 0, 0)))
    for index, (y, high) in enumerate(((-0.62, 1.20), (-0.24, 1.05), (0.20, 1.28))):
        parts += all_moved(crossed(high, 0.56, 100 + 5 * index, "wood" if index % 2 else "dark_wood"), (-wide - 0.46 - 0.05 * index, y, 0.12), turned((-13, 0, -90)))
    blank = [slab((0, 0, 0.36), (0.30, 0.075, 0.36), CLAY, "rock", rounding=0.03), ball((0, 0, 0.70), (0.30, 0.075, 0.20), CLAY, "rock", melt=0.02)]
    parts += all_moved([sculpted(blank, 0.03, 120, seed=120)], (wide + 0.52, 0.62, 0.0), turned((-14, 0, 90)))
    parts += candles([(-1.02, front - 0.40, 0.14), (-0.94, front - 0.50, 0.14)], 130)
    return Prop(parts, 1024, crooked((0.018, 0.0), 0.12, (1.9, 3.2), 1.9, 0.05, 6), mud=0.45, moss=0.4, shade_reach=0.6)


MARKERS = {"marker-cross": cross, "marker-stake": stake, "marker-board": board, "marker-stone": stone, "marker-leader": stone_cross}
GRAVES = {**MARKERS, "grave-cross": grave_cross, "grave-stake": grave_stake, "grave-board": grave_board, "grave-stone": grave_stone, "grave-leader": grave_leader, "grave-heap": grave_heap, "grave-pit": grave_pit, "grave-earth": grave_earth, "cemetery-gate": cemetery_gate, "cemetery-fence": cemetery_fence, "gravediggers-hut": hut}
