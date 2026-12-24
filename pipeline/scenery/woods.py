"""What grows, or did: dead trees, a hanging oak, pines, thorns, a stump and rocks."""
import numpy as np

import remains
from forms import Form, ball, limb, placed, slab
from part import Part, Prop, Stain, lathe, panel, pole, sheet, turned
from sculpted import sculpted

BARE = "bark"


def grown(start: np.ndarray, way: np.ndarray, long: float, thick: float, rng: np.random.Generator, depth: int, seed: int, paint: str = BARE, bow: float = 0.28, reach: float = 0.62, sides: int = 6, forks: tuple[int, int] = (2, 3), droop: float = 0.0) -> list[Part]:
    """A branch, twisted as if in pain, and what grows out of it, down to twigs ending in points. `bow` is how much it turns from joint to joint, `reach` how long each fork is beside what it grows from, `droop` how much its ends hang."""
    steps = 4 if depth > 1 else 3
    line, heading = [start], way / np.linalg.norm(way)
    for _ in range(steps):
        heading = heading + rng.normal(0, bow, 3) + (0, 0, 0.10 - droop)
        heading /= np.linalg.norm(heading)
        line.append(line[-1] + heading * long / steps)
    last = 0.0 if depth == 0 else 0.52
    thickness = [thick * (1 + (last - 1) * share) for share in np.linspace(0, 1, steps + 1)]
    made = [pole(line, thickness, paint, max(sides, 3), 2 if depth > 1 else 1, seed, rough=0.13, ends=(False, False))]
    if depth == 0:
        return made
    count = rng.integers(forks[0], forks[1] + 1)
    turn = rng.uniform(0, 6.28)
    for index in range(count):
        joint = steps if index == 0 else int(rng.integers(max(steps // 2, 1), steps + 1))
        ahead = line[joint] - line[joint - 1]
        ahead /= np.linalg.norm(ahead)
        side = np.cross(ahead, (0.3, 0.2, 1.0))
        side /= np.linalg.norm(side)
        up = np.cross(side, ahead)
        angle = turn + 6.28 * index / count + rng.uniform(-0.5, 0.5)
        spread = rng.uniform(0.55, 1.05)
        onward = ahead * np.cos(spread) + (side * np.cos(angle) + up * np.sin(angle)) * np.sin(spread)
        made += grown(line[joint], onward, long * reach * rng.uniform(0.8, 1.2), thickness[joint] * rng.uniform(0.62, 0.85), rng, depth - 1, seed * 5 + index + 1, paint, bow, reach, sides - 1, forks, droop)
    return made


def roots(rng: np.random.Generator, count: int, thick: float, reach: float, seed: int, paint: str = BARE, high: float = 0.35) -> list[Part]:
    """Roots clawing over the ground from a trunk at the middle."""
    made = []
    for index in range(count):
        angle = 6.28 * index / count + rng.uniform(-0.35, 0.35)
        out, side = np.array((np.cos(angle), np.sin(angle), 0)), np.array((-np.sin(angle), np.cos(angle), 0))
        long, wander = reach * rng.uniform(0.7, 1.15), rng.uniform(-0.3, 0.3, 2) * reach
        line = [out * thick * 0.35 + (0, 0, high), out * long * 0.35 + (0, 0, high * 0.42), out * long * 0.7 + side * wander[0] + (0, 0, 0.05), out * long + side * wander[1] + (0, 0, -0.08)]
        made.append(pole(line, [thick * 0.55, thick * 0.42, thick * 0.26, thick * 0.08], paint, 5, 2, seed + index, rough=0.15, ends=(False, False)))
    return made


def dead_tree() -> Prop:
    """A dead tree grown like a hand clawing out of the ground, a noose left on it and skulls at its foot."""
    rng = np.random.default_rng(12)
    trunk = [(0, 0, -0.1), (0.05, 0.02, 0.45), (-0.10, 0.06, 1.15), (0.08, -0.05, 1.85), (0.02, 0.02, 2.45)]
    parts = [pole(trunk, [0.40, 0.27, 0.22, 0.20, 0.17], BARE, 9, 3, 1, rough=0.14, ends=(False, False))]
    parts += roots(rng, 6, 0.30, 1.05, 20)
    limbs = (((0.0, 0.02, 2.40), (-0.35, 0.10, 1.0), 1.35, 0.15), ((0.05, 0.0, 2.35), (0.65, -0.25, 0.85), 1.30, 0.14), ((-0.05, 0.03, 1.55), (-1.0, -0.35, 0.55), 1.15, 0.115), ((0.05, -0.02, 1.85), (0.95, 0.55, 0.45), 1.05, 0.105), ((0.0, 0.05, 2.1), (-0.1, 1.0, 0.6), 1.0, 0.10))
    for index, (start, way, long, thick) in enumerate(limbs):
        parts += grown(np.array(start), np.array(way), long, thick, rng, 2, 40 + index * 31)
    parts += noose((-0.72, -0.30, 2.05), 0.75, 90)
    parts += [remains.skull((0.52, -0.40, 0.12), 0.26, (10, 0, 30)), remains.skull((0.30, -0.62, 0.10), 0.24, (-16, 25, -20), jaw=False, seed=3)]
    return Prop(parts, 1024, mud=0.35, moss=0.5, shade_reach=0.5, stains=(Stain("soot", (0.1, 0, 2.6), (0.5, 0.5, 0.7)),))


def noose(at: tuple[float, float, float], drop: float, seed: int) -> list[Part]:
    """A hangman's noose on a branch."""
    x, y, z = at
    ring = [(x + 0.11 * np.sin(turn), y, z - drop - 0.17 - 0.16 * np.cos(turn) * -1) for turn in np.linspace(np.pi, 3 * np.pi, 9)]
    return [remains.rope([(x, y, z + 0.05), (x + 0.02, y, z - drop * 0.5), (x, y, z - drop)], 0.016, 1, seed), remains.lashing((x, y, z - drop + 0.06), (0, 0, 1), 0.030, 0.16, seed + 1, 5), remains.rope(ring, 0.016, 1, seed + 2)]


def leaves(tips: list[np.ndarray], each: int, reach: float, size: float, seed: int, paint: str = "dead_leaf") -> Part:
    """The last few leaves round the ends of twigs, curled and hanging: small, so all of them are one part."""
    rng = np.random.default_rng(seed)
    points, own, faces, uvs, axes = [], [], [], [], []
    for number, tip in enumerate(np.repeat(np.array(tips), each, 0)):
        out = rng.normal(0, 1, 3) * (1, 1, 0.6)
        out /= np.linalg.norm(out)
        way = out - (0, 0, rng.uniform(0.2, 1.4))
        way /= np.linalg.norm(way)
        side = np.cross(way, rng.normal(0, 1, 3))
        side /= np.linalg.norm(side)
        long, wide = size * rng.uniform(0.8, 1.6), size * rng.uniform(0.6, 1.0)
        flat = np.array([(0, 0.05 * wide, 0), (0.5 * long, 0.5 * wide, 0), (long, 0, 0), (0.45 * long, -0.5 * wide, 0)], np.float32)
        curl = np.array([0, 0.10, -0.12, 0.10]) * long
        turn = np.stack([way, side, np.cross(way, side)], -1)
        points.append(tip + out * reach * rng.uniform(0.1, 1.0) + flat @ turn.T + curl[:, None] * turn[:, 2])
        own.append(flat + rng.uniform(-3, 3, 3))
        faces += [tuple(4 * number + corner for corner in corners) for corners in ((0, 2, 1), (0, 3, 2))]
        uvs += [flat[list(corners), :2] for corners in ((0, 2, 1), (0, 3, 2))]
        axes += [turn, turn]
    return Part(np.concatenate(points).astype(np.float32), np.concatenate(own).astype(np.float32), tuple(faces), tuple(uvs), np.repeat(np.arange(len(points)), 2), np.array(axes, np.float32), paint, seed=seed)


def ends_of(branches: list[Part]) -> list[np.ndarray]:
    """Where twigs end: the last point of each branch that thins out to nothing."""
    last = [branch.points[-3:] for branch in branches]
    return [tip.mean(0) for tip in last if np.ptp(tip, 0).max() < 0.02]


def face_of(paint: str) -> list[Form]:
    """A face as tall as 1, looking to the front (-y) and screaming: what pushes out of old stone and older trees."""
    one = ("prop",)
    return [
        ball((0, 0.05, 0.02), (0.36, 0.30, 0.52), one, paint, melt=0.12),
        limb([(-0.30, -0.10, 0.20), (-0.15, -0.27, 0.27), (0, -0.23, 0.17), (0.15, -0.27, 0.27), (0.30, -0.10, 0.20)], [0.06, 0.075, 0.05, 0.075, 0.06], one, paint, melt=0.06),
        limb([(0, -0.22, 0.20), (0, -0.36, -0.02), (0, -0.25, -0.05)], [0.04, 0.065, 0.05], one, paint, melt=0.05),
        *[limb([(side * 0.29, -0.05, 0.02), (side * 0.21, -0.22, -0.06), (side * 0.16, -0.22, -0.30), (side * 0.10, -0.20, -0.44)], [0.05, 0.07, 0.05, 0.05], one, paint, melt=0.07) for side in (-1, 1)],
        *[ball((side * 0.155, -0.27, 0.115), (0.105, 0.15, 0.075), one, "hollow", turned((0, side * 16, 0)), melt=0.025, cut=True) for side in (-1, 1)],
        ball((0, -0.26, -0.25), (0.135, 0.22, 0.175), one, "hollow", melt=0.03, cut=True),
    ]


def broad_tree() -> Prop:
    """An oak older than the village, grown round something that screams, its last leaves dead on it and bones hung in it."""
    rng = np.random.default_rng(31)
    trunk = [
        limb([(0, 0, -0.15), (0.03, 0, 0.5), (-0.05, 0.03, 1.2), (0.02, 0, 1.9), (0.05, 0.02, 2.35)], [(0.56, 0.52), (0.44, 0.40), (0.42, 0.38), (0.40, 0.36), (0.26, 0.24)], ("prop",), "bark", grain=(0, 0, 1)),
        *[limb([(np.cos(turn) * 0.20, np.sin(turn) * 0.20, 0.75), (np.cos(turn) * 0.50, np.sin(turn) * 0.48, 0.22), (np.cos(turn + bow) * 1.05, np.sin(turn + bow) * 1.0, -0.06)], [0.18, 0.17, 0.06], ("prop",), "bark", melt=0.10) for turn, bow in ((-2.5, 0.2), (-0.7, -0.25), (0.35, 0.2), (1.6, 0.3), (2.8, -0.2))],
        *[placed(form, (-0.02, -0.26, 1.22), 0.98, turned((-10, 4, 0))) for form in face_of("bark")],
    ]
    parts = [sculpted(trunk, 0.038, 1300, seed=1)]
    limbs = (((0.0, 0, 2.05), (-0.95, -0.25, 0.50), 1.55, 0.21), ((0.05, 0, 2.10), (0.95, -0.15, 0.50), 1.50, 0.20), ((0.05, 0.02, 2.25), (0.10, 0.25, 1.0), 1.35, 0.21), ((0.0, 0.0, 1.95), (0.50, 0.85, 0.40), 1.30, 0.15), ((0.0, 0.0, 2.05), (-0.45, 0.85, 0.40), 1.30, 0.15), ((0.03, -0.05, 2.25), (0.15, -0.75, 0.80), 1.35, 0.15))
    for index, (start, way, long, thick) in enumerate(limbs):
        branches = grown(np.array(start), np.array(way), long, thick, rng, 2, 50 + index * 37, bow=0.34, reach=0.68, sides=5)
        parts += [*branches, leaves(ends_of(branches), 13, 0.36, 0.20, 700 + index)]
    parts += noose((-0.95, -0.42, 2.95), 0.85, 90)
    for x, y, long, seed in ((0.92, -0.35, 0.75, 95), (1.08, -0.20, 1.05, 97)):
        parts += [remains.rope([(x, y, 2.95), (x, y, 2.95 - long)], 0.012, 1, seed, sides=3), remains.bone((x - 0.13, y, 2.92 - long), (x + 0.13, y - 0.02, 2.95 - long), 0.024, seed)]
    parts += [remains.skull((0.62, -0.62, 0.10), 0.24, (-14, 20, 30), triangles=180, seed=3), remains.skull((-0.55, -0.66, 0.11), 0.25, (-8, -10, -24), triangles=180, seed=4)]
    return Prop(parts, 1024, mud=0.45, moss=0.6, shade_reach=0.7, stains=(Stain("blood", (-0.02, -0.55, 0.72), (0.14, 0.25, 0.42)),))


def bough(start: np.ndarray, turn: float, long: float, drop: float, wide: float, seed: int) -> list[Part]:
    """One bough of a pine, sagging under its own dead needles, its edge in tatters."""
    rng = np.random.default_rng(seed)
    out, side = np.array((np.cos(turn), np.sin(turn), 0)), np.array((-np.sin(turn), np.cos(turn), 0))
    steps = 4
    rows, flat = [], []
    for step in range(steps + 1):
        share = step / steps
        spine = start + out * long * share + (0, 0, -drop * share**1.4 + 0.10 * long * np.sin(np.pi * share))
        reach = wide * (0.30 + 1.0 * np.sin(np.pi * min(share * 0.82 + 0.10, 1))) * (0.62 if step % 2 else 1.12) * rng.uniform(0.75, 1.2)
        rows.append([spine + side * reach * across - (0, 0, 0.55 * reach * abs(across)) - out * 0.35 * reach * abs(across) * -1 * (step < steps) for across in (-1.0, -0.42, 0.0, 0.42, 1.0)])
        flat.append([(share * long, reach * across, 0.0) for across in (-1.0, -0.42, 0.0, 0.42, 1.0)])
    kept = np.ones((steps, 4), bool)
    kept[rng.integers(1, steps), rng.integers(0, 2) * 3] = False
    return [sheet(np.array(rows, np.float32), np.array(flat, np.float32), "needles", seed=seed, kept=kept)]


def pine() -> Prop:
    """A pine half dead, its boughs hanging in rags and its lower ones snapped to spikes."""
    rng = np.random.default_rng(8)
    top = 6.5
    parts = [pole([(0, 0, -0.1), (0.05, 0, 0.9), (-0.05, 0.05, 2.4), (0.06, 0, 4.2), (0.0, 0, 5.6), (0.02, 0, top)], [0.30, 0.20, 0.17, 0.12, 0.06, 0.005], BARE, 8, 2, 1, rough=0.10, ends=(False, False))]
    parts += roots(rng, 5, 0.24, 0.75, 20)
    for index in range(9):
        angle, high = index * 2.4 + rng.uniform(-0.3, 0.3), 0.85 + index * 0.17
        out = np.array((np.cos(angle), np.sin(angle), rng.uniform(-0.2, 0.25)))
        long = rng.uniform(0.35, 0.85)
        parts.append(pole([(0, 0, high), out * long * 0.55 + (0, 0, high), out * long + (0, 0, high - 0.05)], [0.045, 0.028, 0.004], BARE, 4, seed=40 + index, rough=0.1, ends=(False, False)))
    tiers = 10
    for tier in range(tiers):
        share = tier / (tiers - 1)
        high, long = 2.55 + (top - 2.75) * share, 1.42 * (1 - share) ** 0.80 + 0.20
        count = 7 if tier < 4 else 6 if tier < 7 else 5
        for index in range(count):
            if rng.uniform() < (0.24 if tier < 6 else 0.08):
                continue
            angle = 6.28 * index / count + tier * 0.9 + rng.uniform(-0.25, 0.25)
            reach = long * rng.uniform(0.72, 1.12)
            parts += bough(np.array((0, 0, high + rng.uniform(-0.12, 0.12))), angle, reach, reach * rng.uniform(0.55, 0.85), 0.16 + 0.22 * reach, 100 + tier * 11 + index)
    parts += remains.beast_skull((0, -0.25, 1.25), 0.56, (-6, 0, 0), 300)
    parts.append(remains.lashing((0, 0.01, 1.40), (0, 0, 1), 0.20, 0.10, 5, 8))
    return Prop(parts, 1024, mud=0.4, moss=0.5, shade_reach=0.6, stains=(Stain("blood", (0, -0.2, 0.85), (0.16, 0.18, 0.5)),))


def bush() -> Prop:
    """A thorn bush grown over somebody."""
    rng = np.random.default_rng(17)
    parts, ends, count = [], [], 22
    for index in range(count):
        angle = 6.28 * index / count + rng.uniform(-0.3, 0.3)
        out = np.array((np.cos(angle) * 0.72, np.sin(angle) * 0.52, 0))
        reach, high = rng.uniform(0.40, 1.08), rng.uniform(0.45, 0.95)
        foot = out * rng.uniform(0.05, 0.45)
        line = [foot + (0, 0, -0.05), foot + out * reach * 0.25 + (0, 0, high * 0.75), foot + out * reach * 0.60 + (0, 0, high), foot + out * reach * 0.90 + (0, 0, high * 0.60), foot + out * reach * 1.0 + rng.normal(0, 0.10, 3) + (0, 0, high * 0.20)]
        cane = pole(np.array(line) + rng.normal(0, 0.035, (5, 3)), [0.026, 0.022, 0.018, 0.012, 0.002], BARE, 3, 2, 10 + index, rough=0.12, ends=(False, False))
        parts.append(cane)
        rings = cane.points.reshape(-1, 3, 3).mean(1)
        ends += [rings[joint] for joint in range(4, len(rings), 3)]
        for joint in range(2, len(rings) - 1, 2):
            way = rng.normal(0, 1, 3)
            parts.append(pole([rings[joint], rings[joint] + way / np.linalg.norm(way) * 0.085], [0.012, 0.0005], BARE, 3, seed=index * 31 + joint, ends=(False, False)))
    parts.append(leaves(ends, 4, 0.10, 0.085, 300))
    parts.append(remains.skull((0.10, -0.34, 0.24), 0.24, (-10, 14, 16), triangles=200))
    parts += [remains.bone((-0.35, -0.46, 0.05), (-0.08, -0.52, 0.10), 0.018, 5), remains.rag(((0.26, -0.40, 0.60), (0.58, -0.30, 0.50)), 0.30, "black_cloth", 6, 6, 4, 0.06, fold=0.035, ragged=0.6)]
    return Prop(parts, 512, mud=0.12, moss=0.3, shade_reach=0.35)


def stump() -> Prop:
    """What is left of a tree that heads were cut off on: an axe left in it, and a basket's worth beside it."""
    rng = np.random.default_rng(23)
    parts = [
        lathe([(0.40, -0.05), (0.31, 0.14), (0.29, 0.36), (0.31, 0.47), (0.275, 0.475), (0.265, 0.45)], BARE, 12, seed=1, rough=0.08),
        lathe([(0.29, 0.455), (0.0, 0.465)], "pale_wood", 12, seed=1, rough=0.02, smooth_skin=False),
        *roots(rng, 6, 0.30, 0.50, 5, high=0.24),
    ]
    parts.append(pole([(-0.02, -0.03, 0.55), (0.20, 0.0, 0.76), (0.42, 0.03, 0.92)], [0.018, 0.016, 0.020], "wood", 5, 2, 8, rough=0.05))
    blade = np.stack([(0.72, 0.10, 0.70), (0.70, 0.08, -0.71), np.cross((0.72, 0.10, 0.70), (0.70, 0.08, -0.71))], -1).astype(np.float32)
    parts.append(panel([(-0.05, -0.04), (0.05, -0.04), (0.055, 0.05), (0.10, 0.15), (-0.10, 0.15), (-0.055, 0.05)], 0.028, "iron", (-0.07, -0.035, 0.555), blade, 9, 0.004))
    parts += [remains.skull((-0.30, -0.36, 0.10), 0.22, (-10, 16, -20), triangles=200), remains.skull((0.24, -0.40, 0.08), 0.20, (30, -30, 40), jaw=False, triangles=180, seed=3)]
    parts += remains.candle((-0.16, 0.13, 0.47), 0.09, 0.022, 3)
    return Prop(parts, 512, mud=0.20, moss=0.2, shade_reach=0.25, stains=(Stain("blood", (-0.03, -0.06, 0.47), (0.26, 0.22, 0.10)), Stain("blood", (-0.04, -0.32, 0.30), (0.20, 0.12, 0.28))))


def rock() -> Prop:
    """What looks like a boulder: the head of something huge, turned to stone while it screamed at the sky, and one of its hands."""
    stone = ("prop",)
    forms = [
        slab((0.05, 0.16, 0.24), (0.58, 0.36, 0.36), stone, "rock", turned((10, -8, 12)), 0.10),
        slab((-0.40, 0.10, 0.16), (0.30, 0.36, 0.30), stone, "rock", turned((-10, 18, -24)), 0.07, melt=0.04),
        slab((0.42, 0.18, 0.28), (0.26, 0.30, 0.36), stone, "rock", turned((-18, 24, 32)), 0.10, melt=0.07),
        slab((-0.05, 0.44, 0.34), (0.42, 0.18, 0.32), stone, "rock", turned((22, 10, -10)), 0.09, melt=0.07),
        *[placed(form, (-0.06, -0.16, 0.44), 0.86, turned((-44, 8, -6))) for form in face_of("rock")],
        *[limb([(at, -0.30, 0.16), (at * 1.02, -0.46, 0.14 + lift), (at * 1.03, -0.53, 0.02)], [0.048, 0.042, 0.030], stone, "rock", melt=0.03) for at, lift in ((0.36, 0.05), (0.45, 0.08), (0.54, 0.06), (0.62, 0.02))],
    ]
    return Prop([sculpted(forms, 0.026, 1500, seed=1)], 512, mud=0.20, moss=0.55, shade_reach=0.35)
