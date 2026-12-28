"""The siege of Dis: what an army that storms Hell leaves on the field."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, all_moved, lathe, panel, pole, turned
from sculpted import sculpted
from tents import pavilion
from things import halberd, keg, skulls
from timber import band, beam, boards, wheel

from infernal.bits import CLAY, bones, boulder, mound, rubble, spikes


def catapult() -> Prop:
    """A catapult with its arm thrown up, a cleft rock in its spoon and somebody's grin on its crossbeam."""
    parts = [beam((side * 0.75, -1.48, 0.62), (side * 0.75, 1.48, 0.62), 0.24, 0.22, "wood", 10 + side, (side, 0, 0), cuts=3, rough=0.09) for side in (-1, 1)]
    parts += [beam((-0.92, y, 0.62), (0.92, y, 0.62), 0.20, 0.19, "dark_wood", 14 + index, cuts=1) for index, y in enumerate((-1.30, 0.22, 1.30))]
    for side in (-1, 1):
        parts += [beam((side * 0.75, y, 0.70), (side * 0.70, 0.10, 2.02), 0.16, 0.16, "dark_wood", 18 + side + int(y * 2), (side, 0, 0), cuts=1, rough=0.10) for y in (-1.02, 1.02)] + [beam((side * 0.72, 0.10, 0.70), (side * 0.70, 0.10, 2.16), 0.18, 0.18, "wood", 24 + side, cuts=1, rough=0.10)]
        parts += [part for y in (-0.98, 0.98) for part in wheel((side * 1.00, y, 0.45), 0.45, (side, 0, 0.02), 8, 0.12, 30 + side * 20 + int(y * 10), broken=(4,) if (side, y) == (1, 0.98) else ())]
        parts += [remains.lashing((side * 0.70, 0.10, 2.05), (0, 0, 1), 0.16, 0.16, 80 + side)]
    parts += [beam((-0.95, y, 0.45), (0.95, y, 0.45), 0.10, 0.10, "dark_wood", 84 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-0.98, 0.98))] + [beam((-0.95, 0.06, 2.10), (0.95, 0.06, 2.10), 0.26, 0.24, "wood", 88, cuts=2, rough=0.10)]
    # The arm in its bundle of twisted sinew.
    parts += [pole([(-0.70, -0.28, 0.80), (0.70, -0.28, 0.80)], [0.17, 0.17], "lashing", 10, 3, 90, 0.10), pole([(0, -0.32, 0.70), (0, 0.24, 1.86), (0, 0.80, 2.92)], [0.115, 0.095, 0.080], "wood", 8, 2, 91, 0.10), *[remains.lashing((0, y, z), (0, 0.46, 0.89), 0.115, 0.10, 92 + index) for index, (y, z) in enumerate(((0.06, 1.45), (0.52, 2.38)))]]
    parts += [lathe([(0.0, 0.0), (0.24, 0.05), (0.36, 0.20), (0.38, 0.30), (0.33, 0.30), (0.22, 0.13), (0.0, 0.10)], "iron", 12, (0, 0.86, 2.86), turned((-14, 0, 0)), 96, 0.04), boulder((0, 0.84, 3.16), (0.27, 0.27, 0.24), "rock", 97, 110, 4)]
    parts += [remains.skull((0, -0.12, 2.12), 0.36, (-4, 0, 0), True, 320, seed=98), *remains.chain([(-0.46, -0.08, 2.02), (-0.24, -0.16, 1.80), (0.02, -0.14, 1.88), (0.26, -0.16, 1.80), (0.48, -0.08, 2.02)], 0.10, 100)]
    parts += [pole([(-0.98, -1.32, 0.92), (0.98, -1.32, 0.92)], [0.070, 0.070], "dark_wood", 7, seed=110, rough=0.08)] + spikes([((side * 0.90, -1.34, 0.92), (side * 0.90 + 0.18 * a, -1.62, 0.92 + 0.22 * b)) for side in (-1, 1) for a, b in ((0, 1), (0, -1))], 0.028, 111, "wood", 5)
    parts += [remains.rope([(0.05, -1.30, 1.00), (0.05, -0.7, 0.78), (0.03, -0.30, 0.92)], 0.022, 3, 116), *rubble([(0.36, -0.72, 0.13, 0.20), (0.06, -0.92, 0.12, 0.18), (0.34, -1.06, 0.11, 0.17)], 117, "rock", 60), *remains.parchment((0.95, -1.30, 0.62), (0, -1, 0), 0.17, 0.26, 121)]
    return Prop(parts, 1024, mud=0.45, moss=0.2, shade_reach=0.5, stains=(Stain("blood", (0, -0.15, 1.85), (0.14, 0.1, 0.3)), Stain("blood", (0, 0.85, 3.05), (0.35, 0.35, 0.12))))


def palisade() -> Prop:
    """Sharpened logs lashed side by side, to lay end to end; whoever climbed it is still up there."""
    rng = np.random.default_rng(7)
    parts = [pole([(-1.98, 0.19, z), (0, 0.18, z - 0.03), (1.98, 0.19, z + 0.02)], [0.065, 0.070, 0.062], "dark_wood", 6, seed=10 + index, rough=0.10) for index, z in enumerate((0.62, 1.46))]
    for step in range(11):
        x, tall, thick = -1.82 + step * 0.364, rng.uniform(1.78, 2.12), rng.uniform(0.150, 0.182)
        lean = rng.uniform(-0.04, 0.04)
        parts.append(pole([(x, 0, -0.05), (x + lean * 0.5, rng.uniform(-0.02, 0.02), tall * 0.55), (x + lean, 0, tall), (x + lean * 1.1, 0, tall + rng.uniform(0.26, 0.38))], [thick, thick * 0.97, thick * 0.93, 0.008], "bark" if step % 3 else "wood", 8, seed=14 + step, rough=0.08))
        if step % 2 == 0:
            parts += [remains.lashing((x + lean * 0.5, 0.05, z), (0, 0, 1), thick * 1.18, 0.11, 30 + step + index) for index, z in enumerate((0.62, 1.46))]
    parts += [remains.skull((0.20, -0.26, 1.22), 0.30, (-8, 0, 6), True, 300, seed=60), remains.nail((0.20, -0.34, 1.33), (0, -1, 0.2), 0.034, 61), *remains.parchment((0.93, -0.19, 1.42), (0, -1, 0), 0.24, 0.38, 62)]
    parts += [remains.rag(((-0.98, -0.20, 1.92), (-0.50, -0.20, 1.96)), 0.80, "red_cloth", 64, 6, 6, 0.05, (0, -0.04, 0)), *remains.claw((-0.73, -0.05, 2.18), 0.22, (-64, 0, -6), 0.7, 65, "dead_skin", 1.1)]
    parts += [pole([(-1.28, -0.38, 0.62), (-1.24, 0.08, 0.98)], [0.016, 0.014], "wood", 5, seed=66), *[panel([(0, 0), (0.035, 0.03), (0.035, 0.13), (0, 0.10)], 0.004, "bandage", (-1.28, -0.39, 0.61), turned((-52, 0, 120 * index)), 67 + index) for index in range(3)]]
    parts += [mound((x, -0.02, 0), 0.32, 0.14, "soil", 70 + index, 1.7) for index, x in enumerate((-1.44, -0.50, 0.48, 1.42))] + skulls([(1.52, -0.26, 0.17), (-0.30, -0.28, 0.16)], 74, 0.24)
    return Prop(parts, 1024, mud=0.55, moss=0.35, shade_reach=0.35, stains=(Stain("blood", (0.20, -0.2, 0.95), (0.14, 0.12, 0.35)), Stain("blood", (-0.73, -0.1, 1.85), (0.3, 0.2, 0.4)), Stain("soot", (1.5, -0.1, 1.9), (0.5, 0.3, 0.6))))


def war_tent() -> Prop:
    """A commander's striped tent with its flap open and its lord's trophies before it."""
    parts = pavilion((0, 0.12), 1.88, 1.38, 3.45, "red_stripes", 10, 14, 0.38)
    for index, a in enumerate((0.1, 1.2, 2.2, 3.1, 4.05, 5.35)):
        way = np.array((np.cos(a), np.sin(a)))
        peg = (*(way * np.array((2.38, 2.05)) + (0, 0.12)), 0.0)
        parts += [remains.rope([(*(way * 1.90 + (0, 0.12)), 1.42), peg], 0.014, 1, 70 + index, sides=3), pole([(peg[0], peg[1], 0.18), (peg[0] - way[0] * 0.06, peg[1] - way[1] * 0.06, -0.04)], [0.030, 0.016], "dark_wood", 4, seed=76 + index)]
    parts += [lathe([(1.78, 0.02), (0.0, 0.03)], "hide", 14, (0, 0.12, 0), seed=84), beam((-0.55, 0.9, 0.42), (0.55, 0.9, 0.42), 0.55, 0.40, "dark_wood", 85, (0, 0, 1), cuts=1), *remains.candle((0.30, 0.80, 0.62), 0.18, 0.04, 86), *remains.candle((-0.32, 0.86, 0.62), 0.12, 0.04, 87)]
    for side in (-1, 1):
        x = side * 0.98
        parts += [pole([(x, -1.86, 0), (x + 0.03, -1.86, 1.95)], [0.040, 0.030], "dark_wood", 6, seed=90 + side, rough=0.08), remains.skull((x + 0.03, -1.88, 2.06), 0.26, (-6, 0, side * -12), side < 0, 260, seed=92 + side), remains.rag(((x - 0.13, -1.90, 1.80), (x + 0.17, -1.90, 1.80)), 0.62, "black_cloth", 95 + side, 4, 4, 0.02)]
    parts += halberd((1.42, -1.62, 0.0), (1.26, -1.22, 2.30), 98) + remains.parchment((-0.95, -1.91, 1.30), (0, -1, 0), 0.18, 0.28, 102)
    return Prop(parts, 1024, mud=0.45, moss=0.1, shade_reach=0.6, stains=(Stain("blood", (0.95, -1.5, 0.6), (0.4, 0.4, 0.5)), Stain("soot", (-1.4, 0.4, 2.2), (0.6, 0.7, 0.6))))


def narrowing(share: float):
    """Bends a tower so that it is this much narrower for each metre up."""

    def warp(points: np.ndarray) -> np.ndarray:
        bent = points.copy()
        bent[:, :2] *= (1 - share * np.clip(points[:, 2:3], 0, None))
        return bent

    return warp


def storey(half: float, low: float, high: float, seed: int, lost: tuple[int, ...] = ()) -> list[Part]:
    """Four walls of planks, one floor of a siege tower."""
    made = []
    for index, (corner, across) in enumerate((((-half, -half, low), (2 * half, 0, 0)), ((half, -half, low), (0, 2 * half, 0)), ((half, half, low), (-2 * half, 0, 0)), ((-half, half, low), (0, -2 * half, 0)))):
        made += boards(corner, across, (0, 0, high - low), 7, 0.07, "wood", seed + index * 9, 0.04, 0.05, lost=lost if index == 0 else ())
    return made


def siege_tower() -> Prop:
    """A tower of raw planks on wheels, wet hides nailed to its front, its bridge half down, those who tried it before hung along it."""
    half = 1.24
    parts = storey(half, 0.50, 2.15, 10) + storey(half, 2.20, 3.62, 60) + storey(half, 3.66, 5.02, 110, (2, 3, 4)) + [beam((0, 0, 0.6), (0, 0, 4.9), 2 * half - 0.2, 2 * half - 0.2, "pit", 160, bend=0, rough=0, cuts=0)]
    for index, z in enumerate((0.55, 2.17, 3.64, 5.02)):
        parts += [beam((-half - 0.08, side * (half + 0.05), z), (half + 0.08, side * (half + 0.05), z), 0.19, 0.12, "dark_wood", 170 + index * 4 + side, (0, side, 0), cuts=2) for side in (-1, 1)] + [beam((side * (half + 0.05), -half - 0.08, z), (side * (half + 0.05), half + 0.08, z), 0.19, 0.12, "dark_wood", 190 + index * 4 + side, (side, 0, 0), cuts=2) for side in (-1, 1)]
    parts += [beam((x * half, y * half, 0.45), (x * half, y * half, 5.62), 0.20, 0.20, "dark_wood", 210 + x + 3 * y, cuts=3, ends=("sawn", "sharp")) for x in (-1, 1) for y in (-1, 1)]
    parts += [part for index, corner in enumerate((-1, 1)) for part in boards((corner * half - 0.38 if corner > 0 else -half + 0.05, -half - 0.02, 5.08), (0.33, 0, 0), (0, 0, 0.55), 2, 0.06, "wood", 220 + index * 3, 0.10)]
    parts += [part for index, side in enumerate((-1, 1)) for part in boards((side * (half + 0.02), -0.62, 5.08), (0, 1.24, 0), (0, 0, 0.55), 5, 0.06, "wood", 230 + index * 6, 0.10, lost=(2,) if side < 0 else ())]
    # The bridge, hung from ropes.
    parts += all_moved(boards((-0.62, -1.42, 0), (1.24, 0, 0), (0, 1.42, 0), 5, 0.08, "wood", 240, 0.05, broken=(1,)) + [beam((-0.66, y, 0.06), (0.66, y, 0.06), 0.12, 0.07, "iron", 246 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-1.2, -0.3))], (0, -half - 0.04, 3.72), turned((28, 0, 0)))
    parts += [remains.rope([(side * 0.60, -half - 0.02, 4.95), (side * 0.60, -half - 1.16, 3.14)], 0.026, 1, 250 + side) for side in (-1, 1)] + spikes([((x, -half - 1.24, 3.06), (x, -half - 1.46, 2.94)) for x in (-0.5, 0.0, 0.5)], 0.035, 253)
    parts += [remains.rag(((-1.08, -half - 0.10, 1.98), (-0.12, -half - 0.10, 2.02)), 1.18, "hide", 256, 7, 6, 0.04, ragged=0.45), remains.rag(((0.10, -half - 0.11, 2.02), (1.10, -half - 0.10, 1.96)), 1.05, "hide", 257, 7, 6, 0.04, ragged=0.45)]
    parts += remains.beast_skull((0, -half - 0.16, 2.92), 0.78, (-6, 0, 0), 460, 260) + [remains.skull((x, -half - 0.16, 3.36), 0.24, (-6, 0, x * 14), x < 0, 220, seed=266 + index) for index, x in enumerate((-0.92, 0.92))]
    for x, y in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        parts += wheel((x * 1.42, y * 0.82, 0.50), 0.50, (x, 0, 0.0), 8, 0.14, 270 + 20 * (x + 1) + 9 * (y + 1), broken=(1,) if (x, y) == (1, -1) else ())
    parts += [beam((-1.40, y, 0.50), (1.40, y, 0.50), 0.14, 0.14, "dark_wood", 350 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-0.82, 0.82))]
    parts += [pole([(x, y, z), (x * 0.99, y - 0.38, z - 0.18)], [0.014, 0.012], "wood", 4, seed=356 + index) for index, (x, y, z) in enumerate(((0.62, -1.24, 4.62), (-0.86, -1.26, 3.10), (0.42, -1.26, 1.36), (-0.40, -1.26, 1.66)))]
    return Prop(parts, 2048, narrowing(0.042), mud=0.5, moss=0.1, shade_reach=0.6, stains=(Stain("blood", (0, -1.3, 2.55), (0.3, 0.2, 0.5)), Stain("soot", (0.9, -1.2, 4.6), (0.7, 0.5, 0.7)), Stain("soot", (-1.2, 0.6, 1.4), (0.3, 0.8, 0.9)), Stain("blood", (0, -2.2, 3.3), (0.7, 0.5, 0.3))))


def powder_kegs() -> Prop:
    """Kegs of black powder, one split open, a candle far too near."""
    parts = keg((-0.32, 0.10, 0), 10, size=1.15) + keg((0.28, 0.16, 0), 40, turn=30, size=1.15) + keg((-0.02, 0.15, 0.735), 70, turn=60) + keg((0.10, -0.50, 0.0), 100, lying=True, turn=64)
    parts += [mound((0.86, -0.26, 0), 0.34, 0.16, "ink", 130, 1.05, 0.2), mound((0.52, -0.40, 0), 0.20, 0.08, "ink", 131, 1.3, 0.2)] + [panel([(-0.13, -0.13), (0.13, -0.13), (0.13, 0.13), (-0.13, 0.13)], 0.012, "red_cloth", (-0.32, -0.172, 0.37), seed=132)]
    parts += [remains.skull((-0.32, -0.190, 0.39), 0.17, (-4, 0, 0), False, 160, seed=133), *remains.candle((-0.08, 0.10, 1.355), 0.12, 0.036, 134), remains.skull((0.40, 0.06, 0.845), 0.21, (-8, 0, 24), True, 220, "charred", 136)]
    parts += [remains.rope([(-0.34, 0.06, 0.66), (-0.52, -0.22, 0.42), (-0.60, -0.40, 0.04), (-0.20, -0.62, 0.03), (0.40, -0.52, 0.05)], 0.015, 3, 137, "rope", 4), *bones([((0.92, 0.10, 0.03), (1.14, 0.32, 0.03))], 0.020, 138), pole([(1.02, -0.36, 0.10), (1.18, -0.62, 0.10)], [0.020, 0.022], "wood", 5, seed=139)]
    parts += [sculpted([limb([(-0.14, 0, 0.0), (0.0, 0, 0.03), (0.14, 0, 0.0)], [(0.10, 0.02), (0.11, 0.05), (0.02, 0.02)], CLAY, "iron")], 0.025, 60, (0.94, -0.22, 0.17), turned((0, -14, -58)), seed=140)]
    return Prop(parts, 512, mud=0.35, moss=0.15, shade_reach=0.3, stains=(Stain("soot", (0.8, -0.3, 0), (0.6, 0.45, 0.06)),))


def battering_ram() -> Prop:
    """A ram with a beast's iron head, hung under a peaked shelter of planks and hides on wheels."""
    parts = [beam((x, y, 0.42), (x * 0.92, y, 1.92), 0.17, 0.17, "dark_wood", 10 + index, cuts=1, rough=0.10) for index, (x, y) in enumerate((x, y) for x in (-0.82, 0.82) for y in (-1.22, 1.22))]
    parts += [beam((side * 0.82, -1.50, 0.50), (side * 0.82, 1.50, 0.50), 0.20, 0.18, "wood", 16 + side, (side, 0, 0), cuts=3, rough=0.10) for side in (-1, 1)] + [beam((-0.90, y, 0.50), (0.90, y, 0.50), 0.16, 0.14, "dark_wood", 19 + index, cuts=1) for index, y in enumerate((-1.36, 1.36))] + [beam((-0.84, y, 1.86), (0.84, y, 1.86), 0.16, 0.15, "wood", 22 + index, cuts=1) for index, y in enumerate((-1.22, 1.22))]
    for side in (-1, 1):
        # Each slope is planks from the ridge down.
        parts += boards((side * 0.03, -1.58, 2.60), (0, 3.16, 0), (side * 1.12, 0, -0.76), 10, 0.055, "wood" if side < 0 else "dark_wood", 30 + side * 12, 0.05, 0.05, broken=(3,) if side > 0 else (7,))
        parts += [part for y in (-0.98, 0.98) for part in wheel((side * 1.00, y, 0.42), 0.42, (side, 0, 0.02), 8, 0.12, 60 + side * 24 + int(8 * y))]
    parts += [beam((-0.98, y, 0.42), (0.98, y, 0.42), 0.12, 0.12, "dark_wood", 110 + index, (0, 0, 1), cuts=0) for index, y in enumerate((-0.98, 0.98))] + [pole([(0, -1.64, 2.60), (0, 1.62, 2.60)], [0.075, 0.075], "dark_wood", 6, seed=112, rough=0.10)]
    parts += [remains.rag(((-0.30, -1.10, 2.46), (-0.28, 0.30, 2.48)), 0.95, "hide", 113, 7, 6, 0.06, (-0.75, 0, 0.42), out=(-1, 0, 0.6)), pole([(0, 1.52, 1.06), (0, 0, 1.04), (0, -1.68, 1.04)], [0.20, 0.205, 0.19], "bark", 9, 2, 114, 0.07)]
    parts += [band(0.215, (0, y, 1.04), 0.10, 0.018, turned((90, 0, 0)), 10, 116 + index) for index, y in enumerate((-1.52, -0.72, 0.10, 0.92))]
    parts += ram_head()
    parts += [part for index, y in enumerate((-0.72, 0.92)) for part in remains.chain([(0.0, y, 1.26), (0.0, y, 2.52)], 0.13, 130 + index * 20)]
    parts += spikes([((side * 0.82, -1.52, 0.52), (side * 0.90, -1.90, 0.60)) for side in (-1, 1)], 0.06, 170, "wood", 5) + [remains.skull((side * 0.76, -1.35, 1.60), 0.24, (-6, 0, side * 10), side > 0, 220, seed=173 + side) for side in (-1, 1)]
    return Prop(parts, 1024, mud=0.5, moss=0.2, shade_reach=0.5, stains=(Stain("blood", (0, -2.0, 1.0), (0.4, 0.35, 0.35)), Stain("soot", (0.5, 0.6, 2.3), (0.6, 0.6, 0.4))))


def ram_head() -> list[Part]:
    """A goat's head of iron, its brow worn bright from doors."""
    iron = "iron"
    forms = [limb([(0, -1.50, 1.04), (0, -1.74, 1.05), (0, -1.96, 0.98), (0, -2.14, 0.86)], [(0.23, 0.24), (0.25, 0.27), (0.18, 0.20), (0.11, 0.11)], CLAY, iron), ball((0, -1.92, 1.18), (0.17, 0.16, 0.10), CLAY, iron, melt=0.05)]
    forms += [ball((side * 0.165, -1.90, 1.08), (0.045, 0.06, 0.04), CLAY, "hollow", melt=0.01, cut=True) for side in (-1, 1)] + [ball((side * 0.05, -2.24, 0.86), (0.025, 0.04, 0.03), CLAY, "hollow", cut=True) for side in (-1, 1)]
    forms += [limb([(side * 0.12, -1.78, 1.26), (side * 0.34, -1.62, 1.42), (side * 0.52, -1.72, 1.30), (side * 0.50, -1.92, 1.10), (side * 0.40, -2.02, 1.14)], [0.080, 0.075, 0.062, 0.045, 0.015], CLAY, iron, melt=0.03) for side in (-1, 1)]
    return [sculpted(forms, 0.034, 620, seed=120)]


def spear_rack() -> Prop:
    """Halberds and spears leaning in a rack, a split shield at its foot, not all of their owners gone."""
    parts = [pole([(side * 1.00, y, 0), (side * 0.99, y * 0.2, 1.05), (side * 0.98, -y * 0.10, 1.40)], [0.055, 0.050, 0.044], "dark_wood", 7, seed=10 + side + int(y * 5), rough=0.10) for side in (-1, 1) for y in (-0.42, 0.42)]
    parts += [beam((-1.10, 0, 1.28), (1.10, 0.01, 1.30), 0.12, 0.10, "wood", 16, cuts=2, rough=0.10), beam((-1.02, 0.10, 0.34), (1.02, 0.10, 0.36), 0.11, 0.09, "dark_wood", 17, cuts=2, rough=0.10)] + [remains.lashing((side * 0.985, 0, 1.28), (1, 0, 0), 0.105, 0.14, 18 + side) for side in (-1, 1)]
    for step, x in enumerate((-0.76, -0.38, 0.02, 0.40, 0.76)):
        top = (x + 0.06 * (-1) ** step, 0.24, 2.52 - 0.14 * (step % 2))
        if step % 2:
            parts += halberd((x, -0.46, 0.0), (top[0], top[1], top[2] - 0.02), 30 + step * 4)
        else:
            parts += [pole([(x, -0.46, 0.0), top], [0.023, 0.020], "wood", 6, seed=30 + step * 4), pole([top, (top[0], top[1] + 0.03, top[2] + 0.12), (top[0], top[1] + 0.09, top[2] + 0.40)], [0.026, 0.056, 0.003], "iron", 4, seed=31 + step * 4)]
    parts += all_moved(shield(), (-0.24, -0.54, 0.42), turned((14, 0, 6))) + [remains.skull((0.78, 0.05, 2.36), 0.25, (-8, 0, -12), True, 240, seed=70), remains.rag(((0.28, 0.12, 2.26), (0.52, 0.14, 2.28)), 0.50, "red_cloth", 71, 4, 4, 0.02)]
    parts += [sculpted([ball((0, 0, 0), (0.15, 0.17, 0.13), CLAY, "iron"), ball((0, -0.02, -0.08), (0.13, 0.15, 0.10), CLAY, "hollow", cut=True), limb([(-0.17, -0.02, -0.03), (0, -0.24, -0.02), (0.17, -0.02, -0.03)], [0.025, 0.03, 0.025], CLAY, "iron", melt=0.02), limb([(0, -0.20, 0.06), (0, 0, 0.15), (0, 0.18, 0.05)], [0.012, 0.03, 0.012], CLAY, "iron", melt=0.01)], 0.024, 200, (0.52, -0.42, 0.12), turned((-14, 12, 24)), seed=72)]
    return Prop(parts, 512, mud=0.35, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0.05, 0.2, 2.7), (0.10, 0.12, 0.3)), Stain("blood", (0.40, 0.2, 2.35), (0.25, 0.14, 0.2)), Stain("blood", (-0.35, -0.55, 0.35), (0.2, 0.2, 0.25))))


def shield() -> list[Part]:
    """A round shield of planks standing on its edge, split by an axe."""
    made = [panel([(x0, -np.sqrt(max(0.1764 - x0 * x0, 0.0))), (x1, -np.sqrt(max(0.1764 - x1 * x1, 0.0))), (x1, np.sqrt(max(0.1764 - x1 * x1, 0.0))), (x0, np.sqrt(max(0.1764 - x0 * x0, 0.0)))], 0.028, "red_boards", (0, 0, 0), seed=50 + index) for index, (x0, x1) in enumerate(zip(np.linspace(-0.40, 0.40, 6)[:-1] + 0.006, np.linspace(-0.40, 0.40, 6)[1:] - 0.006))]
    rim = [(0.42 * np.cos(a), 0, 0.42 * np.sin(a)) for a in np.linspace(0.55, 0.55 + 1.9 * np.pi, 16)]
    return made + [pole(rim, [0.022] * 16, "iron", 4, seed=56), lathe([(0.11, 0.0), (0.09, 0.06), (0.0, 0.09)], "iron", 9, (0, -0.014, 0), turned((90, 0, 0)), 57), beam((-0.38, 0.03, 0.02), (0.38, 0.03, 0.0), 0.06, 0.03, "dark_wood", 58, cuts=0)]


SHAPES = {
    "grim_battering_ram": battering_ram,
    "grim_catapult": catapult,
    "grim_palisade": palisade,
    "grim_powder_kegs": powder_kegs,
    "grim_siege_tower": siege_tower,
    "grim_spear_rack": spear_rack,
    "grim_war_tent": war_tent,
}
