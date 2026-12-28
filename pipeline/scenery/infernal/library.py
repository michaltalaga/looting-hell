"""The library of sins, where everything anyone did wrong is written down."""
import numpy as np

import remains
from forms import ball, limb
from part import Part, Prop, Stain, all_moved, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import band, beam, boards
from walls import FRONT, facing

from infernal.bits import CLAY, arm, beast_paw, page, ring, screaming, spikes
from infernal.chapel import book, running


def shut_book(at: tuple[float, float, float], size: tuple[float, float, float], turn: tuple[float, float, float], seed: int) -> list[Part]:
    """A book lying closed, its middle here: as long, as deep and as thick as this, its spine at the back."""
    long, deep, thick = size
    made = [beam((-long / 2, 0, side * (thick / 2 - 0.010)), (long / 2, 0, side * (thick / 2 - 0.010)), deep, 0.020, "book_cover", seed, (0, 0, 1), 0, 0.015, 0) for side in (-1, 1)]
    made += [beam((-long / 2 + 0.018, -0.012, 0), (long / 2 - 0.018, -0.012, 0), deep - 0.035, thick - 0.030, "pages", seed, (0, 0, 1), 0, 0.01, 0), beam((-long / 2, deep / 2, 0), (long / 2, deep / 2, 0), thick, 0.022, "book_cover", seed, (0, 1, 0), 0, 0.01, 0)]
    return all_moved(made, at, turned(turn))


def book_heap() -> Prop:
    """A hill of books nobody will read again, one of its readers in it, one book open on top."""
    rng = np.random.default_rng(11)
    parts = [lathe([(0.98, 0.0), (0.80, 0.22), (0.50, 0.50), (0.22, 0.72), (0.0, 0.78)], "pit", 11, seed=9, rough=0.05)]
    parts[0] = parts[0].but(points=(parts[0].points * (1, 0.8, 1)).astype(np.float32))
    seed = 10
    for layer, (count, reach) in enumerate(((13, 0.94), (9, 0.66), (6, 0.42), (3, 0.20))):
        for index in range(count):
            a = 6.283 * (index + rng.random() * 0.5) / count
            seed += 7
            parts += shut_book((reach * np.cos(a), reach * 0.8 * np.sin(a), 0.10 + layer * 0.19), (rng.uniform(0.44, 0.64), rng.uniform(0.32, 0.42), rng.uniform(0.12, 0.19)), (rng.uniform(-14, 14), rng.uniform(-14, 14), rng.uniform(0, 360)), seed)
    parts += book((0.02, -0.04, 0.93), 12, 400, 1.35)
    parts += [arm((-0.46, -0.62, 0.30), (52, -20, -10), 0.44, 410, triangles=220, grip=1.0), remains.skull((0.52, -0.66, 0.34), 0.27, (-14, 0, 16), True, 260, seed=411), *remains.candle((0.62, 0.18, 0.62), 0.12, 0.038, 412), *remains.candle((-0.52, 0.10, 0.66), 0.09, 0.034, 414)]
    parts += [page((x, y, 0.01), turn, 0.26, 0.34, 420 + index * 3) for index, (x, y, turn) in enumerate(((-0.92, -0.66, 20), (0.96, -0.50, -30), (0.14, -0.90, 5)))]
    return Prop(parts, 1024, mud=0.1, moss=0.05, shade_reach=0.25, stains=(Stain("blood", (-0.46, -0.7, 0.35), (0.22, 0.2, 0.15)), Stain("soot", (0.4, 0.4, 0.4), (0.5, 0.3, 0.3))))


def shelf_of_books(wide: float, corner: tuple[float, float, float], rng: np.random.Generator, seed: int, deep: float = 0.36) -> list[Part]:
    """Books side by side along x from this corner, of different heights, one now and then gone or leaning."""
    made, x = [], corner[0]
    while x < corner[0] + wide - 0.1:
        thick, tall, back = rng.choice((0.10, 0.13, 0.17, 0.21)), rng.uniform(0.34, 0.49), rng.uniform(0.0, 0.05)
        seed += 1
        if rng.random() > 0.12:
            tome = beam((0, 0, 0), (0, 0, tall), thick * 0.93, deep, "book_cover", seed, FRONT, 0, 0.02, 0)
            made.append(moved(tome, (x + thick / 2, corner[1] + back, corner[2]), turned((0, 7 if rng.random() > 0.88 else 0, 0))))
        x += thick
    return made


def bookshelf() -> Prop:
    """A bookcase twice as tall as a man, chained shut; the books get out all the same."""
    rng = np.random.default_rng(3)
    parts = boards((-1.10, 0.25, 0.10), (2.20, 0, 0), (0, 0, 3.12), 6, 0.06, "dark_wood", 10, 0.0, 0.03) + [beam((side * 1.13, 0, 0.0), (side * 1.13, 0, 3.22), 0.15, 0.62, "dark_wood", 18 + side, cuts=1, rough=0.03) for side in (-1, 1)]
    parts += [beam((-1.30, -0.01, 3.27), (1.30, -0.01, 3.27), 0.76, 0.15, "dark_wood", 21, (0, 0, 1), 0, 0.03, 1), beam((-1.22, -0.02, 3.15), (1.22, -0.02, 3.15), 0.68, 0.10, "wood", 22, (0, 0, 1), 0, 0.03, 0), beam((-1.26, 0, 0.09), (1.26, 0, 0.09), 0.72, 0.19, "dark_wood", 23, (0, 0, 1), 0, 0.04, 1)]
    for shelf in range(5):
        z = 0.20 + shelf * 0.6
        parts += [beam((-1.08, 0, z), (1.08, 0, z - (0.02 if shelf == 2 else 0)), 0.56, 0.065, "wood", 24 + shelf, (0, 0, 1), 0, 0.03, 1)] + shelf_of_books(2.05, (-1.03, 0.0, z + 0.03), rng, 40 + shelf * 40)
    # Carved posts, a face over them, and the chains.
    parts += [screaming((0, -0.36, 3.42), 0.50, (0, 0, 0), "dark_wood", 260, 320, 0.7), *[screaming((side * 1.13, -0.31, 2.72), 0.36, (0, 0, 0), "dark_wood", 262 + side, 220, 0.5) for side in (-1, 1)], *[beast_paw((side * 1.13, -0.30, 0.0), 0, 0.17, 266 + side, "dark_wood", 90) for side in (-1, 1)]]
    parts += remains.chain([(-1.13, -0.36, 2.12), (-0.40, -0.40, 1.82), (0.45, -0.39, 1.72), (1.13, -0.36, 1.74)], 0.13, 270) + remains.chain([(-1.13, -0.36, 1.12), (-0.30, -0.39, 1.24), (0.50, -0.40, 1.46), (1.13, -0.36, 1.66)], 0.13, 276) + [screaming((0.02, -0.42, 1.62), 0.25, (0, 0, 0), "iron", 282, 200, 0.6)]
    parts += [remains.skull((0.62, -0.05, 3.47), 0.28, (-4, 0, -14), True, 260, seed=284), *shut_book((-0.62, 0, 3.42), (0.58, 0.42, 0.15), (0, 0, 14), 286), *shut_book((-0.58, 0, 3.55), (0.48, 0.34, 0.12), (0, 0, -8), 290), *remains.candle((-0.58, -0.02, 3.61), 0.12, 0.036, 294), *remains.claw((-0.42, -0.28, 2.76), 0.22, (56, 0, 10), 0.7, 296, "dead_skin", 1.1), *remains.parchment((0.52, -0.31, 1.06), FRONT, 0.18, 0.34, 298)]
    return Prop(parts, 1024, mud=0.1, moss=0.0, shade_reach=0.4, stains=(Stain("blood", (-0.42, -0.28, 2.45), (0.16, 0.12, 0.3)),))


def stack(x: float, y: float, count: int, rng: np.random.Generator, seed: int) -> list[Part]:
    """Papers in bundles, one on another, none of them straight."""
    made, high = [], 0.0
    for index in range(count):
        thick = rng.uniform(0.09, 0.14)
        made.append(moved(beam((-0.27, 0, 0), (0.27, 0, 0), 0.43, thick, "pages", seed + index, (0, 0, 1), 0, 0.03, 0), (x + rng.uniform(-0.05, 0.05), y + rng.uniform(-0.05, 0.05), high + thick / 2), turned((0, 0, rng.uniform(-10, 10)))))
        high += thick
    return made


def candle_desk() -> Prop:
    """A clerk's high desk, a stack of papers taller than the clerk on each side; the clerk is still at it."""
    rng = np.random.default_rng(21)
    parts = boards((-0.62, -0.30, 0.06), (0, 0, 0.92), (1.24, 0, 0), 4, 0.05, "dark_wood", 10, 0.0, 0.03) + [part for side in (-1, 1) for part in boards((side * 0.62, -0.30, 0.06), (0, 0, 0.94), (0, 0.60, 0), 3, 0.05, "wood", 16 + side * 4, 0.0, 0.03)] + [beam((-0.66, 0.0, 0.05), (0.66, 0.0, 0.05), 0.70, 0.10, "dark_wood", 26, (0, 0, 1), cuts=0)]
    slope = turned((16, 0, 0))
    parts += [moved(beam((-0.72, 0, 0), (0.72, 0, 0), 0.86, 0.065, "wood", 27, (0, 0, 1), 0, 0.03, 1), (0, -0.02, 1.08), slope), moved(beam((-0.72, -0.41, 0.045), (0.72, -0.41, 0.045), 0.05, 0.05, "dark_wood", 28, cuts=0), (0, -0.02, 1.08), slope), screaming((0, -0.32, 0.56), 0.46, (0, 0, 0), "dark_wood", 29, 280, 0.5)]
    parts += [page((0.06, -0.05, 1.108), 4, 0.48, 0.56, 32, 16)]
    # What is left of him holds the pen.
    parts += [*remains.claw((0.36, 0.10, 1.20), 0.22, (70, 0, 24), 1.2, 36, "bone", 1.2), pole([(0.24, -0.04, 1.14), (0.40, 0.06, 1.38), (0.48, 0.12, 1.58)], [0.005, 0.008, 0.003], "bone", 4, seed=39), panel([(0.0, 0.0), (0.05, 0.10), (0.05, 0.22), (0.0, 0.32), (-0.035, 0.20), (-0.03, 0.08)], 0.006, "black_cloth", (0.38, 0.06, 1.32), turned((0, 0, 20)) @ turned((70, 0, 0)), 40), lathe([(0.055, 0.0), (0.060, 0.03), (0.030, 0.06), (0.036, 0.075), (0.0, 0.06)], "ink", 8, (0.56, 0.18, 1.165), seed=41)]
    parts += [beam((-0.22, 0.85, 0.72), (0.22, 0.85, 0.72), 0.44, 0.07, "wood", 42, (0, 0, 1), cuts=0), *[pole([(sx * 0.24, 0.85 + sy * 0.24, 0.0), (sx * 0.14, 0.85 + sy * 0.14, 0.70)], [0.032, 0.030], "dark_wood", 5, seed=43 + sx + 2 * sy) for sx in (-1, 1) for sy in (-1, 1)], *spikes([((x, y, 0.74), (x, y, 0.80)) for x in (-0.12, 0.0, 0.12) for y in (0.75, 0.87)], 0.012, 50)]
    parts += stack(-1.06, 0.0, 14, rng, 60) + stack(1.12, 0.0, 10, rng, 80)
    parts += [remains.skull((1.10, -0.04, 1.28), 0.25, (-4, 0, 14), True, 230, seed=100), *remains.candle((-0.50, 0.20, 1.14), 0.22, 0.046, 101), *remains.candle((-0.36, 0.26, 1.17), 0.10, 0.036, 103), pole([(-1.10, -0.02, 1.60), (-1.12, -0.03, 1.72)], [0.010, 0.003], "iron", 4, seed=105)]
    parts += remains.chain([(0.62, -0.30, 0.90), (0.72, -0.42, 0.40), (0.60, -0.44, 0.04)], 0.08, 106) + remains.shackle((0.52, -0.44, 0.03), 0.055, 0.013, (0, 0, 0), 108)
    return Prop(parts, 1024, mud=0.1, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.1, -0.1, 1.12), (0.22, 0.2, 0.08)), Stain("soot", (-0.45, 0.22, 1.3), (0.12, 0.12, 0.12))))


def giant_inkwell() -> Prop:
    """An inkwell as big as a barrel, a black feather in it, and somebody who was drowned in the letter of the law."""
    parts = [lathe([(0.70, 0.0), (0.76, 0.06), (0.79, 0.30), (0.78, 0.60), (0.66, 0.78), (0.52, 0.88), (0.44, 0.92), (0.46, 1.00), (0.48, 1.05), (0.42, 1.06), (0.37, 1.00), (0.36, 0.95), (0.0, 0.95)], "marble", 16, seed=10, rough=0.012), lathe([(0.375, 0.965), (0.0, 0.975)], "ink", 12, seed=11), band(0.795, (0, 0, 0.30), 0.10, 0.02, sides=16, seed=12).but(paint="old_gold")]
    parts += [remains.skull((0.80 * np.cos(turn), 0.80 * np.sin(turn), 0.31), 0.24, (0, 0, float(np.degrees(turn)) + 90), False, 160, "old_gold", 14 + index) for index, turn in enumerate(np.radians((-90, -42, -138, 10, 170, 90)))]
    parts += [screaming((0.0, -0.66, 0.68), 0.42, (-22, 0, 0), "marble", 22, 260, 0.6)]
    # Ink runs down it and lies about.
    ink = [limb([(x * 0.80, y * 0.80, 1.05), (x * 1.02, y * 1.02, 0.95), (x * 1.55, y * 1.55, 0.76), (x * 1.78, y * 1.78, 0.60), (x * 1.79, y * 1.79, end)], [0.06, 0.055, 0.052, 0.045, 0.040], CLAY, "ink") for x, y, end in ((-0.24, -0.38, 0.05), (0.20, -0.40, 0.44), (-0.40, -0.18, 0.34))]
    parts += [sculpted(ink, 0.040, 360, seed=24), lathe([(0.60, 0.0), (0.52, 0.022), (0.0, 0.03)], "ink", 13, (-0.44, -0.76, 0.0), seed=25, rough=0.10), lathe([(0.20, 0.0), (0.16, 0.018), (0.0, 0.022)], "ink", 9, (0.34, -1.08, 0.0), seed=26, rough=0.12)]
    parts += [arm((-0.14, -0.22, 0.92), (24, -14, -10), 0.44, 28, "ink", 220, 0.6), *remains.claw((0.10, -0.46, 1.06), 0.20, (64, 0, 180), 0.5, 29, "ink", 1.4)]
    # The quill, its barbs torn into tongues.
    foot, top = np.array((0.06, 0.02, 0.92)), np.array((0.86, 0.14, 2.76))

    def bow(share: float) -> np.ndarray:
        return foot + (top - foot) * share + np.array((-0.10, 0, 0.05)) * np.sin(share * np.pi)

    parts += [pole([tuple(bow(share)) for share in np.linspace(0, 1, 6)], [0.040, 0.038, 0.032, 0.025, 0.016, 0.004], "bone", 6, seed=34)]
    way = (top - foot) / np.linalg.norm(top - foot)
    side = np.cross((0, 1, 0), way)
    side /= np.linalg.norm(side)
    for of in (-1, 1):
        for index in range(9):
            share = 0.30 + index * 0.075
            wide = (0.36 if of < 0 else 0.26) * np.sin(np.pi * min(1.0, 0.20 + index * 0.095)) + 0.05
            root, tail = bow(share), bow(min(1.0, share + 0.085))
            tip = root + side * of * wide + way * 0.24
            points = [tuple(root), tuple(tip), tuple(tip + way * 0.12 - side * of * 0.05), tuple(tail)]
            axes = np.stack([side, way, np.cross(side, way)], -1).astype(np.float32)
            flat = [(float((np.array(point) - root) @ side), float((np.array(point) - root) @ way)) for point in points]
            parts.append(panel(flat if of > 0 else flat[::-1], 0.010, "black_cloth", tuple(root), axes, 40 + index + 10 * (of > 0)))
    parts += [remains.skull((0.50, -0.92, 0.13), 0.25, (-16, 0, 20), True, 220, seed=70), page((0.72, -0.62, 0.012), -30, 0.32, 0.42, 72)]
    return Prop(parts, 1024, mud=0.0, moss=0.0, shade_reach=0.3)


def lectern() -> Prop:
    """A church's eagle gone wrong: a bat with spread wings holds up a chained book."""
    black = "old_bronze"
    parts = [lathe([(0.50, 0.0), (0.49, 0.06), (0.40, 0.11), (0.38, 0.17), (0.20, 0.24), (0.12, 0.32), (0.105, 0.50), (0.15, 0.55), (0.105, 0.60), (0.10, 0.82), (0.17, 0.89), (0.22, 0.95), (0.0, 0.98)], "old_bronze", 12, seed=10, rough=0.01)] + [beast_paw((0.42 * np.sin(turn), -0.42 * np.cos(turn), 0.0), float(np.degrees(turn)), 0.13, 12 + index, "old_bronze", 80) for index, turn in enumerate((-0.8, 0.8, 2.36, -2.36))]
    bat = [ball((0, 0.02, 1.20), (0.17, 0.16, 0.26), CLAY, black), ball((0, -0.17, 1.47), (0.125, 0.125, 0.12), CLAY, black, melt=0.05), ball((0, -0.27, 1.43), (0.065, 0.07, 0.055), CLAY, black, melt=0.03), ball((0, -0.32, 1.405), (0.045, 0.045, 0.028), CLAY, "hollow", cut=True, lined=True)]
    bat += [limb([(side * 0.06, -0.14, 1.55), (side * 0.12, -0.13, 1.68), (side * 0.135, -0.12, 1.78)], [0.050, 0.040, 0.006], CLAY, black, melt=0.02) for side in (-1, 1)] + [ball((side * 0.055, -0.268, 1.49), (0.026, 0.022, 0.022), CLAY, "ember", melt=0.004) for side in (-1, 1)] + [limb([(side * 0.10, -0.02, 1.02), (side * 0.12, -0.13, 0.96)], [0.05, 0.035], CLAY, black, melt=0.03) for side in (-1, 1)]
    bat += [limb([(side * 0.13, 0.03, 1.32), (side * 0.42, 0.06, 1.58), (side * 0.72, 0.03, 1.66)], [0.055, 0.042, 0.026], CLAY, black, melt=0.03) for side in (-1, 1)]
    parts += [sculpted(bat, 0.024, 1150, seed=20)]
    for side in (-1, 1):
        # Its fingers, and the skin between them.
        tips = [(side * 0.82, 0.03, 1.42), (side * 0.74, 0.00, 1.06), (side * 0.52, 0.00, 0.90), (side * 0.30, 0.02, 0.96)]
        wrist = (side * 0.72, 0.03, 1.66)
        parts += [pole([wrist, tuple((np.array(wrist) + tip) / 2 + (side * 0.05, -0.02, 0.0)), tip], [0.020, 0.015, 0.004], black, 4, seed=24 + index) for index, tip in enumerate(tips)]
        outline = [(0.13, 1.34), (0.42, 1.58), (0.72, 1.66), (0.82, 1.42), (0.72, 1.28), (0.74, 1.06), (0.60, 1.08), (0.52, 0.90), (0.42, 1.02), (0.30, 0.96), (0.15, 1.10)]
        flat = [(x * side, z) for x, z in outline]
        parts.append(panel(flat if side < 0 else flat[::-1], 0.012, "hide", (0, 0.045, 0), facing(FRONT), 34 + side))
    parts += [moved(beam((-0.47, 0, 0), (0.47, 0, 0), 0.62, 0.055, "dark_wood", 40, (0, 0, 1), 0, 0.03, 1), (0, 0.06, 1.72), turned((28, 0, 0))), moved(beam((-0.47, -0.30, 0.04), (0.47, -0.30, 0.04), 0.05, 0.05, "dark_wood", 41, cuts=0), (0, 0.06, 1.72), turned((28, 0, 0))), *book((0.0, 0.045, 1.775), 28, 42, 1.42)]
    parts += remains.chain([(0.40, -0.16, 1.62), (0.46, -0.22, 1.10), (0.40, -0.26, 0.30)], 0.085, 50) + [remains.rag(((-0.01, -0.22, 1.66), (0.06, -0.22, 1.66)), 0.44, "red_cloth", 56, 3, 5, 0.01, ragged=0.5), *remains.candle((-0.40, 0.26, 1.88), 0.10, 0.030, 58), *remains.candle((0.40, 0.26, 1.88), 0.07, 0.030, 60), remains.skull((-0.30, -0.36, 0.17), 0.21, (-10, 0, -20), False, 180, seed=62)]
    return Prop(parts, 1024, mud=0.1, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.1, -0.1, 1.72), (0.2, 0.2, 0.12)),))


def rings_of_hell() -> Prop:
    """The scholars' model of Hell: nine terraces down into a hole, in a bronze stand, its last ring lit."""
    parts = []
    for index, a in enumerate(np.radians((-135, -45, 45, 135))):
        out = np.array((np.cos(a), np.sin(a), 0.0))
        parts += [pole([tuple(out * 0.72 + (0, 0, 0.06)), tuple(out * 0.62 + (0, 0, 0.34)), tuple(out * 0.74 + (0, 0, 0.78)), tuple(out * 0.90 + (0, 0, 1.24))], [0.060, 0.045, 0.055, 0.050], "old_bronze", 7, 2, 10 + index), beast_paw(tuple(out * 0.72), float(np.degrees(a)) + 90, 0.19, 14 + index, "old_bronze", 100)]
    # The hole itself: steps going down within, rock without.
    profile = [(0.0, 0.52), (0.22, 0.56), (0.50, 0.78), (0.80, 1.08), (0.97, 1.30), (0.97, 1.36)]
    parts += [lathe(profile, "cave_stone", 18, seed=20, rough=0.05)]
    names = ("cave_stone", "ice", "red_cloth", "old_gold", "mud", "dis_brick", "gore", "basalt", "ice")
    for index, paint in enumerate(names):
        outer, inner, high = 0.95 - index * 0.095, 0.95 - (index + 1) * 0.095, 1.36 - index * 0.078
        parts.append(lathe([(inner, high - 0.085), (inner, high), (outer, high), (outer, high + 0.01)], paint, 18, seed=22 + index, rough=0.02, smooth_skin=False))
    parts += [lathe([(0.10, 0.665), (0.05, 0.72), (0.0, 0.74)], "soul", 8, seed=34), band(0.985, (0, 0, 1.38), 0.11, 0.030, sides=18, seed=35).but(paint="old_bronze"), ring((0, 0, 1.44), 0.985, 0.026, (0, 0, 0), "old_bronze", 18, 36), ring((0, 0, 0.36), 0.62, 0.022, (0, 0, 0), "old_bronze", 14, 37)]
    # Who is in which ring, for the pupils: a tower, a tomb, a tree, sinners.
    rng = np.random.default_rng(40)
    for index in range(24):
        ring_of = int(rng.integers(0, 8))
        out, high, a = 0.95 - ring_of * 0.095 - 0.048, 1.36 - ring_of * 0.078, rng.uniform(0, 6.283)
        x, y = out * np.cos(a), out * np.sin(a)
        parts.append(pole([(x, y, high), (x + rng.uniform(-0.01, 0.01), y, high + rng.uniform(0.05, 0.10))], [0.016, rng.choice((0.004, 0.014))], ("bone", "charred", "iron", "old_bone")[index % 4], 4, seed=42 + index))
    parts += [remains.skull((0.985 * np.cos(a), 0.985 * np.sin(a), 1.36), 0.17, (0, 0, float(np.degrees(a)) + 90), False, 150, "old_bronze", 70 + index) for index, a in enumerate(np.radians((-90, -45, -135, 0, 180, 45, 135, 90)))]
    parts += [pole([(0.72, -0.04, 1.36), (1.06, -0.08, 1.66), (1.38, -0.12, 2.02)], [0.012, 0.018, 0.020], "old_gold", 5, seed=80), *remains.claw((1.36, -0.12, 1.98), 0.20, (0, 40, 90), 0.6, 81, "bone", 1.6), *remains.chain([(-0.98, -0.10, 1.34), (-1.0, -0.14, 0.90), (-0.92, -0.16, 0.52)], 0.07, 86), *remains.parchment((0, -1.02, 1.16), FRONT, 0.26, 0.20, 90)]
    return Prop(parts, 1024, mud=0.05, moss=0.0, shade_reach=0.09)


def scroll_rack() -> Prop:
    """Pigeonholes full of rolled confessions; the hand that filed them is still at it."""
    rng = np.random.default_rng(8)
    parts = boards((-1.10, 0.25, 0.14), (2.20, 0, 0), (0, 0, 1.82), 5, 0.05, "dark_wood", 10, 0.0, 0.03) + [beam((-1.20, 0, 0.08), (1.20, 0, 0.08), 0.66, 0.16, "dark_wood", 16, (0, 0, 1), 0, 0.04, 1), beam((-1.20, 0, 1.98), (1.20, 0, 1.98), 0.70, 0.12, "dark_wood", 17, (0, 0, 1), 0, 0.04, 1)]
    parts += [beam((-1.10 + index * 0.55, 0, 0.14), (-1.10 + index * 0.55, 0, 1.94), 0.075, 0.56, "wood", 18 + index, FRONT, 0, 0.03, 0) for index in range(5)] + [beam((-1.10, 0, 0.62 + index * 0.46), (1.10, 0, 0.62 + index * 0.46), 0.55, 0.06, "wood", 24 + index, (0, 0, 1), 0, 0.03, 1) for index in range(3)]
    seed = 30
    for column in range(4):
        for row in range(4):
            for index in range(int(rng.choice((0, 3, 4, 5)))):
                x, z = -0.96 + column * 0.55 + (index % 3) * 0.13 + 0.065 * (index // 3), 0.235 + row * 0.46 + 0.115 * (index // 3)
                out = -0.30 - rng.uniform(0.0, 0.08)
                seed += 3
                parts += [pole([(x, 0.18, z), (x + rng.uniform(-0.01, 0.01), out, z)], [0.056, 0.056], "parchment", 7, seed=seed), lathe([(0.028, 0.0), (0.0, 0.016)], "gore", 6, (x, out, z), turned((90, 0, 0)), seed + 1)]
    parts += [pole([(-0.70, -0.75, 0.06), (-0.20, -0.62, 0.06)], [0.060, 0.060], "parchment", 7, seed=300), pole([(0.45, -0.55, 0.06), (0.80, -0.85, 0.06)], [0.060, 0.060], "parchment", 7, seed=301), page((0.05, -0.82, 0.012), 24, 0.36, 0.52, 302)]
    parts += [arm((0.13, 0.02, 1.32), (84, 0, 6), 0.42, 306, triangles=220, grip=1.4), remains.skull((-0.74, -0.04, 2.17), 0.27, (-4, 0, -12), True, 240, seed=308), *remains.candle((0.70, -0.08, 2.04), 0.13, 0.038, 310), *remains.candle((0.54, -0.14, 2.04), 0.07, 0.034, 312), screaming((0, -0.34, 1.98), 0.24, (0, 0, 0), "dark_wood", 314, 200, 0.6), *remains.chain([(-1.10, -0.32, 1.42), (-0.55, -0.40, 1.26), (0.0, -0.32, 1.40)], 0.09, 316)]
    parts += running([(0.13, -0.33, 1.22, 0.42)], 330)
    return Prop(parts, 1024, mud=0.1, moss=0.0, shade_reach=0.3, stains=(Stain("blood", (0.13, -0.3, 1.1), (0.14, 0.1, 0.35)),))


SHAPES = {
    "grim_book_heap": book_heap,
    "grim_bookshelf": bookshelf,
    "grim_candle_desk": candle_desk,
    "grim_giant_inkwell": giant_inkwell,
    "grim_lectern": lectern,
    "grim_rings_of_hell": rings_of_hell,
    "grim_scroll_rack": scroll_rack,
}
