"""What more than one thing in Hell is made of: rings, rubble, mounds, beds of coals, spikes, arms that reach."""
from collections.abc import Sequence
import numpy as np

import remains
from forms import ball, cut_off, limb, placed, slab
from part import Part, Vector, all_moved, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import beam
from woods import face_of

CLAY = ("prop",)


def ring(at: Vector, radius: float, thick: float, turn: Vector = (0, 0, 0), paint: str = "iron", sides: int = 12, seed: int = 0, around: int = 5) -> Part:
    """A round bar bent into a ring, lying flat until it is turned."""
    turns = np.linspace(0, 2 * np.pi, sides + 1)
    line = [(radius * np.cos(each), radius * np.sin(each), 0.0) for each in turns]
    return moved(pole(line, [thick] * len(line), paint, around, seed=seed, ends=(False, False)), at, turned(turn))


def rubble(places: list[tuple[float, float, float, float]], seed: int, paint: str = "rock", triangles: int = 44) -> list[Part]:
    """Broken stones: where the middle of each is, and half its size."""
    rng = np.random.default_rng(seed)
    made = []
    for index, (x, y, z, size) in enumerate(places):
        half = size * rng.uniform(0.62, 1.0, 3)
        made.append(sculpted([slab((0, 0, 0), half, CLAY, paint, turned(rng.uniform(-26, 26, 3)), 0.18 * size)], size / 4.5, triangles, (x, y, z), turned((0, 0, rng.uniform(0, 360))), seed=seed + index))
    return made


def boulder(at: Vector, radii: Vector, paint: str, seed: int, triangles: int = 140, lumps: int = 4) -> Part:
    """A stone too big to lift, of a few lumps grown together."""
    rng = np.random.default_rng(seed)
    x, y, z = radii
    forms = [slab((0, 0, 0), (x * 0.72, y * 0.72, z * 0.74), CLAY, paint, turned(rng.uniform(-18, 18, 3)), 0.12 * min(radii))]
    for turn in np.linspace(0, 2 * np.pi, lumps, endpoint=False) + rng.uniform(0, 1):
        forms.append(slab((x * 0.50 * np.cos(turn), y * 0.50 * np.sin(turn), rng.uniform(-0.3, 0.25) * z), (x * 0.42, y * 0.42, z * rng.uniform(0.40, 0.70)), CLAY, paint, turned(rng.uniform(-35, 35, 3)), 0.10 * min(radii), melt=0.10 * min(radii)))
    return sculpted(forms, max(radii) / 11, triangles, at, seed=seed)


def mound(at: Vector, radius: float, high: float, paint: str = "soil", seed: int = 0, long: float = 1.0, rough: float = 0.14, sides: int = 11) -> Part:
    """Something heaped on the ground, `long` times as long across as it is deep."""
    heap = lathe([(radius, 0.0), (radius * 0.86, high * 0.42), (radius * 0.55, high * 0.86), (0.0, high)], paint, sides, seed=seed, rough=rough)
    return moved(heap.but(points=heap.points * np.array((long, 1, 1), np.float32)), at)


def coal_bed(at: Vector, radius: float, high: float, seed: int, long: float = 1.0) -> Part:
    return mound(at, radius, high, "coals", seed, long, 0.12, 12)


def logs(at: Vector, out: float, near: float, count: int, thick: float, seed: int, up: float = 0.10, paints: tuple[str, ...] = ("charred", "bark", "charred")) -> list[Part]:
    """Firewood laid like spokes, its far ends burnt through in the middle."""
    rng = np.random.default_rng(seed)
    x, y, z = at
    made = []
    for index in range(count):
        turn = 2 * np.pi * (index + rng.uniform(-0.25, 0.25)) / count
        way = np.array((np.cos(turn), np.sin(turn)))
        made.append(pole([(x + out * way[0], y + out * way[1], z + thick), (x + near * way[0], y + near * way[1], z + thick + up)], [thick, thick * 0.72], paints[index % len(paints)], 6, seed=seed + index, rough=0.10))
    return made


def spikes(places: Sequence[tuple[Vector, Vector]], thick: float, seed: int, paint: str = "iron", sides: int = 4) -> list[Part]:
    """Spikes from a foot to a point."""
    return [pole([foot, tip], [thick, thick * 0.08], paint, sides, seed=seed + index) for index, (foot, tip) in enumerate(places)]


def bones(places: Sequence[tuple[Vector, Vector]], thick: float, seed: int) -> list[Part]:
    return [remains.bone(start, end, thick, seed + index) for index, (start, end) in enumerate(places)]


def round_places(count: int, radius: float, high: float = 0.0, first: float = 0.0, at: tuple[float, float] = (0.0, 0.0)) -> list[tuple[float, float, float, float]]:
    """Places evenly round a middle: x, y, their height, and the turn (in degrees) of what looks outward there when made looking to the front."""
    turns = [first + 360 * index / count for index in range(count)]
    return [(at[0] + radius * float(np.cos(np.radians(turn))), at[1] + radius * float(np.sin(np.radians(turn))), high, turn + 90) for turn in turns]


def screaming(at: Vector, size: float, turn: Vector, paint: str, seed: int, triangles: int = 320, deep: float = 1.0) -> Part:
    """A face pushing out of something, screaming; `deep` squeezes it flatter against what it is on."""
    face = sculpted(face_of(paint), 0.045, triangles, seed=seed)
    return moved(face.but(points=face.points * np.array((size, size * deep, size), np.float32), scale=size), at, turned(turn))


def arm(at: Vector, turn: Vector, size: float, seed: int, paint: str = "dead_skin", triangles: int = 260, grip: float = 0.6) -> Part:
    """Somebody's arm reaching up out of something, from a hand's breadth over the elbow, its palm to the front; 1 tall before it is made this `size`."""
    return sculpted([limb([(0.02, 0.03, -0.10), (0, 0, 0.18), (0, -0.01, 0.50), (0, 0, 0.66)], [0.085, 0.080, 0.062, 0.046], CLAY, paint), *hand(paint, grip)], 0.022, triangles, at, turned(turn), size, seed)


def hand(paint: str, grip: float) -> list:
    """The forms of a hand on such an arm, its wrist at 0.68; `grip` 0 is a flat one, 2 a fist."""
    forms = [ball((0, 0, 0.75), (0.085, 0.040, 0.10), CLAY, paint, melt=0.05)]
    for index, (x, long, lean) in enumerate(((-0.066, 0.17, -0.05), (-0.022, 0.21, -0.012), (0.022, 0.20, 0.018), (0.064, 0.16, 0.055))):
        bent = grip * (0.7 + 0.2 * index)
        forms.append(limb([(x, 0, 0.82), (x + lean * 0.6, -0.05 * bent, 0.82 + long * 0.55), (x + lean, -0.17 * bent, 0.82 + long * (1 - 0.30 * bent))], [0.024, 0.021, 0.015], CLAY, paint, melt=0.015))
    return [*forms, limb([(-0.07, -0.01, 0.70), (-0.15, -0.04, 0.78), (-0.17, -0.09, 0.87)], [0.030, 0.024, 0.017], CLAY, paint, melt=0.02)]


def beast_paw(at: Vector, turn: float, size: float, seed: int, paint: str = "iron", triangles: int = 120) -> Part:
    """A clawed foot that something heavy stands on, 1 tall, its claws to the front."""
    forms = [limb([(0, 0.25, 1.0), (0, 0.10, 0.62), (0, 0.16, 0.30), (0, -0.05, 0.14)], [0.20, 0.15, 0.13, 0.20], CLAY, paint)]
    forms += [limb([(x * 0.4, -0.05, 0.16), (x, -0.32, 0.15), (x * 1.25, -0.52, 0.02)], [0.10, 0.085, 0.02], CLAY, paint, melt=0.05) for x in (-0.20, 0.0, 0.20)]
    return sculpted(forms, 0.06, triangles, at, turned((0, 0, turn)), size, seed)


def flames(at: Vector, size: float, seed: int, count: int = 3, wide: float = 0.35) -> list[Part]:
    """A small fire of its own, tongues this tall licking up; what burns on a battlefield's prop is drawn by the game instead."""
    rng = np.random.default_rng(seed)
    x, y, z = at
    made = []
    for index in range(count):
        turn, out = 2 * np.pi * index / count + rng.uniform(-0.4, 0.4), 0.0 if index == 0 else wide * size * 0.8
        tall, thick = size * (1.0 if index == 0 else rng.uniform(0.5, 0.8)), size * wide * (0.62 if index == 0 else 0.45)
        foot = np.array((x + out * np.cos(turn), y + out * np.sin(turn), z))
        lean = rng.uniform(-0.12, 0.12, 2) * size
        made.append(pole([foot, foot + (0, 0, tall * 0.28), foot + (lean[0], lean[1], tall * 0.62), foot + (lean[0] * 0.4, lean[1] * 0.4, tall)], [thick * 0.55, thick, thick * 0.55, thick * 0.05], "flame", 5, 1, seed + index, 0.10))
    return made


def shore(radius: float, tall: float, seed: int, paint: str = "crag") -> list[Part]:
    """What lies round a pool: stones this tall in uneven bunches, small ones between them and in the shallows."""
    rng = np.random.default_rng(seed)
    made = []
    for index in range(8):
        turn, wide = 2 * np.pi * (index + rng.uniform(-0.30, 0.30)) / 8, rng.uniform(0.26, 0.42)
        made.append(boulder((radius * np.cos(turn), radius * np.sin(turn), tall * 0.12), (wide, wide * rng.uniform(0.65, 0.9), tall * rng.uniform(0.35, 0.62)), paint, seed + index, 90, 3))
    places = [(out * np.cos(turn), out * np.sin(turn), 0.03, size) for turn, out, size in zip(rng.uniform(0, 6.28, 10), radius * rng.uniform(0.80, 1.06, 10), rng.uniform(0.08, 0.16, 10))]
    return made + rubble(places, seed + 20, paint)


def in_place(parts: list[Part], at: Vector, turn: Vector = (0, 0, 0)) -> list[Part]:
    return all_moved(parts, at, turned(turn))


def put(forms: list, at: Vector, scale: float = 1.0, turn: Vector = (0, 0, 0)) -> list:
    """Forms made about their own middle, for a larger sculpture to melt into."""
    return [placed(form, at, scale, turned(turn)) for form in forms]


def crystal(at: Vector, radius: float, tall: float, paint: str, lean: Vector = (0, 0, 0), sides: int = 5, shoulder: float = 0.55, seed: int = 0) -> Part:
    """A crystal standing on its end, widest at its shoulder, its point off its middle."""
    rng = np.random.default_rng(seed)
    grown = lathe([(radius * 0.72, 0.0), (radius, tall * shoulder), (radius * 0.10, tall)], paint, sides, turn=turned((0, 0, rng.uniform(0, 90))), seed=seed, rough=0.10, smooth_skin=False, rounded=0.012)
    aside = rng.uniform(-0.45, 0.45, 2) * radius
    points = grown.points.copy()
    points[:, :2] += aside * np.clip(points[:, 2:3] / tall - shoulder, 0, 1) / (1 - shoulder)
    return moved(grown.but(points=points), at, turned(lean))


def drift(humps: list[tuple[float, float, float, float, float]], paint: str, seed: int, triangles: int = 260, step: float = 0.10) -> Part:
    """A bank of sand, snow or mud on the ground, of humps melted together: where the middle of each is, its two radii and its height."""
    forms = [ball((x, y, -0.5 * high), (wide * 1.06, deep * 1.06, 1.5 * high), CLAY, paint, melt=0.0 if index == 0 else 0.22) for index, (x, y, wide, deep, high) in enumerate(humps)]
    far = max(max(abs(x) + wide, abs(y) + deep) for x, y, wide, deep, _ in humps) + 0.5
    forms.append(cut_off((0, 0, -0.03), (0, 0, -1), far, CLAY, paint))
    return sculpted(forms, step, triangles, seed=seed)


def devil_face(paint: str) -> list:
    """A devil's face in low relief, as tall as 1 without its horns, looking to the front (-y): what is beaten out of a gong or cut into a wall."""
    forms = [ball((0, 0.0, 0.02), (0.40, 0.16, 0.44), CLAY, paint, melt=0.05), *[ball((side * 0.17, -0.13, 0.10), (0.095, 0.075, 0.050), CLAY, "hollow", turned((0, side * 18, 0)), cut=True, lined=True) for side in (-1, 1)], ball((0, -0.13, -0.20), (0.22, 0.11, 0.115), CLAY, "hollow", cut=True, lined=True)]
    forms += [limb([(side * 0.32, -0.08, 0.26), (side * 0.18, -0.16, 0.18), (side * 0.03, -0.17, 0.09)], [0.030, 0.048, 0.036], CLAY, paint, melt=0.03) for side in (-1, 1)] + [limb([(0, -0.15, 0.10), (0, -0.23, -0.06)], [0.036, 0.062], CLAY, paint, melt=0.03)] + [limb([(side * 0.20, -0.06, 0.34), (side * 0.40, -0.07, 0.46), (side * 0.44, -0.06, 0.66)], [0.070, 0.050, 0.010], CLAY, paint, melt=0.03) for side in (-1, 1)]
    return forms + [limb([(x, -0.13, -0.105 if up else -0.30), (x * 0.95, -0.15, -0.175 if up else -0.235)], [0.026, 0.006], CLAY, paint, melt=0.006) for x in (-0.12, -0.04, 0.04, 0.12) for up in (True, False)]


def hound_head(paint: str) -> list:
    """A snarling hound's head, about 1 long from its nape to its nose, looking to the front (-y)."""
    forms = [ball((0, 0.05, 0.02), (0.25, 0.30, 0.24), CLAY, paint), limb([(0, -0.12, 0.03), (0, -0.50, 0.0), (0, -0.70, -0.01)], [(0.19, 0.15), (0.125, 0.095), (0.100, 0.075)], CLAY, paint, melt=0.06), limb([(0, 0.0, -0.13), (0, -0.32, -0.29), (0, -0.56, -0.37)], [(0.17, 0.09), (0.105, 0.060), (0.070, 0.040)], CLAY, paint, melt=0.05)]
    forms += [ball((0, -0.36, -0.145), (0.095, 0.27, 0.060), CLAY, "hollow", turned((12, 0, 0)), cut=True, lined=True), ball((0, -0.75, 0.035), (0.070, 0.050, 0.050), CLAY, paint, melt=0.02)]
    for side in (-1, 1):
        forms += [limb([(side * 0.04, -0.34, 0.10), (side * 0.13, -0.22, 0.175), (side * 0.22, -0.06, 0.13)], [0.040, 0.055, 0.040], CLAY, paint, melt=0.04), ball((side * 0.145, -0.235, 0.075), (0.050, 0.060, 0.035), CLAY, "hollow", turned((0, side * 22, 0)), cut=True, lined=True)]
        forms += [limb([(side * 0.15, 0.10, 0.18), (side * 0.235, 0.14, 0.36), (side * 0.25, 0.20, 0.55)], [(0.095, 0.055), (0.070, 0.035), (0.012, 0.010)], CLAY, paint, melt=0.04), limb([(side * 0.10, -0.62, 0.0), (side * 0.14, -0.42, -0.05), (side * 0.18, -0.18, -0.10)], [0.035, 0.045, 0.040], CLAY, paint, melt=0.03)]
        forms += [limb([(side * x, y, z), (side * x, y - 0.01, z - long)], [0.024, 0.006], CLAY, "old_bone", melt=0.004) for x, y, z, long in ((0.070, -0.64, -0.06, 0.14), (0.105, -0.50, -0.075, 0.07), (0.125, -0.38, -0.085, 0.07))] + [limb([(side * x, y, z), (side * x, y - 0.01, z + long)], [0.022, 0.006], CLAY, "old_bone", melt=0.004) for x, y, z, long in ((0.045, -0.555, -0.345, 0.13), (0.080, -0.43, -0.30, 0.07))]
    return forms


def feathered(shoulder: Vector, wrist: Vector, tips: list[Vector], paint: str, wide: float = 0.10) -> list:
    """A wing of feathers cut in stone, from where it grows, over its bend, to where each of its feathers ends."""
    shoulder, wrist = np.array(shoulder, np.float32), np.array(wrist, np.float32)
    forms = [limb([tuple(shoulder), tuple(0.5 * (shoulder + wrist) + (0, 0, 0.05)), tuple(wrist)], [0.095, 0.085, 0.060], CLAY, paint, melt=0.04)]
    for index, tip in enumerate(tips):
        root, tip = wrist + (shoulder - wrist) * 0.80 * index / max(1, len(tips) - 1), np.array(tip, np.float32)
        across = np.cross(tip - root, (0, 1, 0))
        middle = 0.55 * root + 0.45 * tip + (0, -0.03, 0)
        forms.append(limb([tuple(root), tuple(middle), tuple(tip)], [(wide * 0.62, 0.030), (wide, 0.026), (wide * 0.35, 0.014)], CLAY, paint, tuple(across), melt=0.008))
        # A second, shorter row lies over the first.
        forms.append(limb([tuple(root + (0, -0.04, 0)), tuple(0.70 * root + 0.30 * tip + (0, -0.065, 0)), tuple(0.45 * root + 0.55 * tip + (0, -0.045, 0))], [(wide * 0.60, 0.026), (wide * 0.80, 0.022), (wide * 0.30, 0.012)], CLAY, paint, tuple(across), melt=0.006))
    return forms


def noble_face(paint: str, eyes: str = "hollow") -> list:
    """The calm face of a statue, as tall as 1, looking to the front (-y): a king's, a saint's, an idol's."""
    return [
        ball((0, 0.05, 0.02), (0.37, 0.42, 0.48), CLAY, paint),
        ball((0, -0.10, -0.24), (0.27, 0.26, 0.24), CLAY, paint, melt=0.10),
        *[ball((side * 0.20, -0.24, -0.10), (0.12, 0.13, 0.13), CLAY, paint, melt=0.08) for side in (-1, 1)],
        *[ball((side * 0.150, -0.375, 0.045), (0.100, 0.085, 0.060), CLAY, eyes, melt=0.03, cut=True) for side in (-1, 1)],
        limb([(-0.30, -0.24, 0.12), (-0.15, -0.36, 0.165), (0, -0.375, 0.115), (0.15, -0.36, 0.165), (0.30, -0.24, 0.12)], [0.035, 0.045, 0.050, 0.045, 0.035], CLAY, paint, melt=0.04),
        limb([(0, -0.375, 0.11), (0, -0.475, -0.10)], [0.035, 0.065], CLAY, paint, melt=0.03),
        ball((0, -0.42, -0.215), (0.13, 0.05, 0.014), CLAY, "hollow", cut=True),
        limb([(-0.115, -0.335, -0.195), (0, -0.395, -0.180), (0.115, -0.335, -0.195)], [0.014, 0.027, 0.014], CLAY, paint, melt=0.015),
        limb([(-0.100, -0.330, -0.245), (0, -0.390, -0.255), (0.100, -0.330, -0.245)], [0.014, 0.030, 0.014], CLAY, paint, melt=0.015),
        ball((0, -0.30, -0.375), (0.13, 0.11, 0.10), CLAY, paint, melt=0.06),
        *[ball((side * 0.37, 0.05, 0.0), (0.045, 0.10, 0.14), CLAY, paint, melt=0.03) for side in (-1, 1)],
    ]


def page(at: Vector, turn: float, wide: float, tall: float, seed: int, slope: float = 0.0) -> Part:
    """A written sheet lying down, its middle here, its foot to the front before it is turned, curling up a little; on something that falls to the front by this `slope`."""
    return moved(remains.parchment((0, 0, tall / 2), (0, -1, 0), wide, tall, seed, curl=0.16)[0], at, turned((slope, 0, 0)) @ turned((-90, 0, turn)))


def repainted(parts: list[Part], paints: dict[str, str]) -> list[Part]:
    """The same things of other stuff, such as a wheel burnt black."""
    return [part.but(paint=paints[part.paint]) if part.paint in paints else part for part in parts]


def skeleton(hips: Vector, neck: Vector, hands: tuple[Vector, Vector], feet: tuple[Vector, Vector], seed: int, looks: Vector = (0, 0, 0), size: float = 1.0, paint: str = "bone") -> list[Part]:
    """Somebody's bones still in one piece, from where their hips and neck are to where their left and right hands and feet got to; they face the front (-y) more or less, and `looks` turns their head."""
    hips, neck = np.array(hips, np.float32), np.array(neck, np.float32)
    back = (neck - hips) / np.linalg.norm(neck - hips)
    chest = neck - back * 0.24 * size
    front = np.cross((1, 0, 0), back)
    lean = float(np.degrees(np.arctan2(-back[1], back[2])))
    made = [pole([hips, (hips + chest) / 2 + front * 0.02, neck + back * 0.04], [0.030 * size, 0.024 * size, 0.022 * size], paint, 5, seed=seed, rough=0.12)]
    made += remains.ribs(tuple(chest - front * 0.0), 0.40 * size, (lean, 0, 0), 5, seed + 1, paint)
    made.append(sculpted([ball((-0.09, 0, 0.03), (0.085, 0.055, 0.085), CLAY, paint), ball((0.09, 0, 0.03), (0.085, 0.055, 0.085), CLAY, paint), ball((0, 0.03, 0), (0.07, 0.05, 0.09), CLAY, paint, melt=0.03)], 0.028, 90, tuple(hips), turned((lean * 0.5, 0, 0)), size, seed + 2))
    made.append(remains.skull(tuple(neck + back * 0.17 * size), 0.25 * size, looks, True, 260, paint, seed + 3))
    for index, (hand, foot) in enumerate(zip(hands, feet)):
        side = -1 if index == 0 else 1
        shoulder, hand = neck + np.array((side * 0.18 * size, 0, -0.03 * size), np.float32) - back * 0.02, np.array(hand, np.float32)
        elbow = bent_between(shoulder, hand, 0.30 * size, 0.27 * size, np.array((side * 0.5, 0.35, -0.8)))
        made += [remains.bone(shoulder, elbow, 0.018 * size, seed + 10 + index), remains.bone(elbow, hand, 0.015 * size, seed + 12 + index)]
        way = hand - elbow
        tilt = float(np.degrees(np.arctan2(np.hypot(way[0], way[1]), way[2])))
        made += all_moved(remains.claw((0, 0, 0), 0.18 * size, (0, 0, 0), 0.0, seed + 14 + index, paint, 1.2), tuple(hand), turned((0, 0, float(np.degrees(np.arctan2(way[0], -way[1]))))) @ turned((tilt, 0, 0)))
        joint, foot = hips + np.array((side * 0.10 * size, 0, 0), np.float32), np.array(foot, np.float32)
        knee = bent_between(joint, foot, 0.43 * size, 0.40 * size, np.array((side * 0.15, -0.6, 0.8)))
        made += [remains.bone(joint, knee, 0.022 * size, seed + 20 + index), remains.bone(knee, foot, 0.019 * size, seed + 22 + index), pole([foot, foot + np.array((0, -0.10, -0.015)) * size, foot + np.array((0, -0.19, -0.02)) * size], [0.026 * size, 0.030 * size, 0.014 * size], paint, 5, seed=seed + 24 + index)]
    return made


def bent_between(start: np.ndarray, end: np.ndarray, first: float, second: float, way: np.ndarray) -> np.ndarray:
    """Where a joint is between two places, with bones this long, bending the way given; straight where they hardly reach."""
    apart = end - start
    far = float(np.linalg.norm(apart))
    along = apart / max(far, 1e-6)
    share = np.clip((first * first - second * second + far * far) / (2 * max(far, 1e-6)), 0, first)
    off = way - along * (way @ along)
    return (start + along * share + off / np.linalg.norm(off) * np.sqrt(max(first * first - share * share, 0.0))).astype(np.float32)


def sword(tip: Vector, pommel: Vector, seed: int, face: Vector = (0, -1, 0), blade: str = "iron", wide: float = 0.055, hilt: str = "old_bronze") -> list[Part]:
    """A sword from its tip to its pommel, its flat side to `face`."""
    start, end = np.array(tip, np.float32), np.array(pommel, np.float32)
    long = float(np.linalg.norm(end - start))
    way = (end - start) / long
    guard = end - way * 0.24
    aside = np.cross(way, np.array(face, np.float32))
    aside /= np.linalg.norm(aside)
    outline = [(-0.004, 0.0), (0.004, 0.0), (wide * 0.42, 0.10), (wide * 0.5, long - 0.24), (-wide * 0.5, long - 0.24), (-wide * 0.42, 0.10)]
    axes = np.stack([aside, way, np.cross(aside, way)], -1).astype(np.float32)
    return [
        panel(outline, 0.014, blade, tuple(start), axes, seed),
        beam(tuple(guard - aside * 0.13), tuple(guard + aside * 0.13), 0.034, 0.030, hilt, seed + 1, face, cuts=0),
        pole([tuple(guard), tuple(end - way * 0.02)], [0.017, 0.015], "lashing", 6, seed=seed + 2),
        lathe([(0.0, -0.028), (0.030, 0.0), (0.0, 0.028)], hilt, 7, tuple(end), seed=seed + 3),
    ]
