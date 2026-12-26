"""The Cauldron Forge: iron melted in kitchen pots, and beaten into cleavers."""
import numpy as np

import remains
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from tavern import chimney_stack
from things import anvil, blade, cauldron, hung, lantern, skulls
from timber import beam, boards, shingled
from walls import FRONT, crooked, facing


def shed(wide: float, front: float, back: float, low: float, high: float, seed: int, holes: tuple[tuple[int, int], ...] = ()) -> list[Part]:
    """A roof on six posts, open on three sides."""
    made = [beam((x, y, 0), (x, y, low if y < 0 else high), 0.18, 0.18, "dark_wood", seed + index, cuts=2) for index, (x, y) in enumerate((x, y) for y in (front, back) for x in (-wide, 0.0, wide) if (x, y) != (0.0, front))]
    made += [beam((-wide - 0.3, y, z), (wide + 0.3, y, z), 0.18, 0.16, "dark_wood", seed + 8 + index, cuts=2) for index, (y, z) in enumerate(((front, low), (back, high)))]
    made += [beam((side * wide, front + 0.05, low - 0.75), (side * (wide - 0.65), front, low - 0.08), 0.11, 0.10, "dark_wood", seed + 11 + side, cuts=0) for side in (-1, 1)]
    return made + shingled(((-wide - 0.45, back + 0.35, high + 0.22), (wide + 0.45, back + 0.35, high + 0.18)), ((-wide - 0.45, front - 0.45, low + 0.02), (wide + 0.45, front - 0.45, low)), 7, "shingle", seed + 15, 0.06, 10, holes)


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


def cleavers_for_sale(x: float, y: float, high: float, count: int, seed: int) -> list[Part]:
    """A board of finished blades."""
    made = [beam((x - 0.75, y, high), (x + 0.75, y, high), 0.62, 0.05, "wood", seed, cuts=1)]
    for index in range(count):
        made += blade((x - 0.58 + index * 1.16 / max(count - 1, 1), y - 0.05, high - 0.02), (0.05, 0.0, -1), seed + 2 + index)
    return made


def forge_1() -> Prop:
    """A lean-to, a stolen soup kettle for a crucible, one anvil."""
    parts = shed(1.75, -0.95, 1.35, 2.15, 2.85, 10, ((3, 7), (4, 7))) + hearth(-0.72, 0.65, 1.4, 60) + anvil((0.75, -1.02, 0), 205, 80)
    parts += cauldron((-0.72, 0.62, 0.98), 0.44, 90, "ember") + bellows((0.65, 0.75, 0.35), 75, 100) + cleavers_for_sale(-1.05, -1.02, 1.65, 3, 120)
    parts += planks_behind(1.75, 1.42, 2.7, 140) + hung((1.35, -0.95, 2.1), lantern((0, 0, 0), 170), 0.15, 178)
    parts += [*woodpile(1.55, -1.2, 180)] + skulls([(-1.6, -1.35, 0.12)], 200)
    stains = (Stain("soot", (-0.72, 0.9, 2.2), (1.0, 0.8, 1.0)), Stain("soot", (-0.72, 0.3, 0.8), (0.9, 0.7, 0.5)))
    return Prop(parts, 1024, crooked((0.02, 0.0), 0.0, (0, 1), 1.8, 0.05, 61), mud=0.5, moss=0.25, shade_reach=0.6, stains=stains)


def planks_behind(wide: float, y: float, high: float, seed: int) -> list[Part]:
    return boards((-wide - 0.1, y, 0), (2 * wide + 0.2, 0, 0), (0, 0, high), 13, 0.05, "dark_wood", seed, 0.06, 0.05, broken=(4, 9))


def woodpile(x: float, y: float, seed: int) -> list[Part]:
    """Logs stacked with their ends to the road."""
    return [pole([(x - 0.33 + 0.19 * index + 0.095 * row, y - 0.03 * index, 0.095 + 0.165 * row), (x - 0.33 + 0.19 * index + 0.095 * row, y + 0.75, 0.10 + 0.165 * row)], [0.095, 0.088], "charred" if (row + index) % 3 == 0 else "bark", 7, seed=seed + row * 4 + index, rough=0.08) for row in range(3) for index in range(4 - row)]


def forge_2() -> Prop:
    """A stone hearth with a chimney of its own, two pots on the boil."""
    parts = shed(2.25, -1.15, 1.65, 2.45, 3.35, 10, ((4, 2),)) + hearth(-0.75, 0.75, 1.9, 60) + anvil((0.95, -1.07, 0), 200, 80, raised=0.02)
    parts += [panel([(-0.95, 0), (0.95, 0), (0.42, 1.15), (-0.42, 1.15)], 0.9, "masonry", (-0.75, 0.95, 1.95), facing(FRONT), 90)] + [beam((-0.75 + side * 0.85, 0.95, 0.85), (-0.75 + side * 0.85, 0.95, 2.0), 0.22, 0.80, "masonry_up", 92 + side, cuts=0, rough=0.03) for side in (-1, 1)] + chimney_stack(-0.75, 1.0, 3.0, 5.4, 96, 0.85)
    parts += cauldron((-1.15, 0.55, 0.98), 0.40, 110, "ember") + cauldron((-0.32, 0.55, 0.98), 0.34, 114, "coals") + bellows((0.75, 0.95, 0.4), 80, 120)
    parts += cleavers_for_sale(-1.35, -1.22, 1.85, 4, 140) + planks_behind(2.25, 1.75, 3.2, 160) + hung((1.75, -1.15, 2.4), lantern((0, 0, 0), 190, 1.1), 0.15, 198)
    parts += woodpile(2.0, -1.55, 200) + skulls([(-2.05, -1.6, 0.13), (0.3, -1.45, 0.12)], 220)
    parts += [*cauldron((1.75, 0.55, 0), 0.42, 230, "gore")]
    stains = (Stain("soot", (-0.75, 0.6, 2.4), (1.2, 0.8, 1.0)), Stain("soot", (-0.75, 1.0, 5.2), (0.7, 0.7, 0.8)), Stain("soot", (-0.75, 0.3, 0.8), (1.1, 0.7, 0.5)))
    return Prop(parts, 1024, crooked((-0.015, 0.0), 0.0, (0, 1), 2.2, 0.05, 63), mud=0.5, moss=0.25, shade_reach=0.7, stains=stains)


def forge_3() -> Prop:
    """A cauldron the size of a room hung over the pit, pouring."""
    parts = all_moved(shed(1.45, -0.4, 2.3, 2.6, 3.5, 10, ((4, 2),)) + planks_behind(1.45, 2.4, 3.35, 60), (2.15, 0, 0))
    # The great pot on its stone horseshoe, chained to a gallows of whole trees, white-hot inside.
    parts += [beam((-1.15 + side * 1.35, 0.35, -0.05), (-1.15 + side * 1.30, 0.40, 1.55), 0.85, 1.9, "great_masonry", 90 + side, cuts=1, rough=0.03) for side in (-1, 1)] + [beam((-2.0, 1.15, 0.7), (-0.3, 1.15, 0.7), 1.5, 0.5, "masonry", 93, cuts=0)]
    parts += [beam((-1.95, 0.25, 0.22), (-0.35, 0.25, 0.22), 1.5, 0.35, "coals", 95, (0, 0, 1), 0, 0.12, 2)] + cauldron((-1.15, 0.30, 1.15), 1.25, 97, "ember", False)
    parts += [beam((x, -1.10, 0), (x + lean, 0.30, 5.1), 0.28, 0.28, "bark", 100 + index, cuts=2, rough=0.08) for index, (x, lean) in enumerate(((-3.15, 0.35), (0.85, -0.35)))] + [beam((-3.15, 0.30, 4.95), (0.95, 0.30, 5.0), 0.30, 0.30, "bark", 103, cuts=2, rough=0.08)]
    parts += [part for index, (x, foot) in enumerate(((-1.9, -2.25), (-0.4, -0.05))) for part in remains.chain([(x, 0.30, 4.85), ((x + foot) / 2, 0.30, 3.8), (foot, 0.30, 2.85)], 0.24, 110 + index * 20)]
    parts += [beam((-1.15, -0.72, 2.35), (-1.12, -1.55, 1.95), 0.22, 0.10, "ember", 150, (0, 0, 1), 0, 0.03, 0), lathe([(0.10, 0.0), (0.07, 0.6), (0.09, 1.3)], "ember", 6, (-1.12, -1.55, 0.62), seed=151), *cauldron((-1.12, -1.55, 0), 0.46, 152, "ember")]
    parts += anvil((2.25, -0.75, 0), 20, 160) + anvil((0.15, -2.2, 0), 200, 170) + bellows((3.2, 1.2, 0.45), -90, 180) + hearth(2.15, 1.25, 1.5, 200)
    parts += cleavers_for_sale(2.85, -0.48, 2.0, 5, 220) + chimney_stack(2.15, 1.8, 2.4, 5.6, 240, 0.8) + hung((0.85, -0.45, 2.55), lantern((0, 0, 0), 250, 1.2), 0.15, 258)
    parts += woodpile(3.6, -1.45, 260) + skulls([(-2.6, -1.5, 0.14), (-0.75, -2.35, 0.13), (2.4, -1.8, 0.12)], 280, 0.28)
    parts += remains.beast_skull((-1.1, 0.12, 5.25), 1.0, (-14, 0, 0), 420, 290)
    stains = (Stain("soot", (-1.15, 0.3, 2.6), (1.6, 1.4, 0.9)), Stain("soot", (-1.15, 0.3, 0.9), (1.7, 1.3, 0.6)), Stain("soot", (2.15, 1.8, 5.4), (0.7, 0.7, 0.8)), Stain("soot", (-1.1, 0.3, 4.9), (1.5, 0.5, 0.4)))
    return Prop(parts, 1024, mud=0.5, moss=0.2, shade_reach=0.8, stains=stains)
