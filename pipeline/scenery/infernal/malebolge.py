"""The Malebolge, Dante's ditches of the fraudulent: pitch, holes with burning feet, cloaks of lead, a head for a lantern."""
import numpy as np

import remains
from forms import ball, limb, slab
from part import Part, Prop, Stain, lathe, moved, panel, pole, turned
from sculpted import sculpted
from timber import beam
from walls import FRONT, facing
from woods import face_of

from infernal.acheron import river
from infernal.bits import CLAY, arm, bones, flames, hand, noble_face, put, ring, rubble, shore


def leg_up(at: tuple[float, float, float], lean: float, turn: float, paint: str = "dead_skin") -> tuple[list, tuple[float, float, float]]:
    """The forms of a leg sticking straight up out of a hole, bent at its knee by `lean`, and where its sole is. The foot points the way of `turn`."""
    x, y, z = at
    aside = np.sin(np.radians(lean))
    knee, ankle = np.array((x + aside * 0.55, y - 0.04, z + 0.70)), np.array((x + aside * 0.32, y + 0.03, z + 1.24))
    way = np.array((np.sin(np.radians(turn)), -np.cos(np.radians(turn)), 0.0))
    forms = [limb([(x, y, z), (x + aside * 0.30, y - 0.02, z + 0.36), tuple(knee)], [0.105, 0.098, 0.064], CLAY, paint), limb([tuple(knee), tuple(knee * 0.6 + ankle * 0.4 + (0, 0.035, 0)), tuple(ankle)], [0.062, 0.070, 0.042], CLAY, paint, melt=0.03)]
    # The sole looks up, a little curled.
    forms += [ball(tuple(ankle + (0, 0, 0.045) - way * 0.035), (0.046, 0.046, 0.050), CLAY, paint, melt=0.03), limb([tuple(ankle + (0, 0, 0.040)), tuple(ankle + way * 0.10 + (0, 0, 0.055)), tuple(ankle + way * 0.185 + (0, 0, 0.040))], [(0.045, 0.040), (0.050, 0.030), (0.046, 0.020)], CLAY, paint, wide=(-way[1], way[0], 0), melt=0.03)]
    return forms, tuple(ankle + way * 0.05 + (0, 0, 0.08))


def feet(at: tuple[float, float, float], spread: float, leans: tuple[float, float], seed: int) -> list[Part]:
    """Both legs of a sinner stuck head first in the rock, their soles on fire."""
    x, y, z = at
    left, left_sole = leg_up((x - spread, y, z), leans[0], 14)
    right, right_sole = leg_up((x + spread, y + 0.05, z), leans[1], -10)
    return [sculpted([*left, *right], 0.030, 760, seed=seed), *flames(left_sole, 0.40, seed + 2, 4, 0.30), *flames(right_sole, 0.44, seed + 8, 4, 0.30)]


def hole(at: tuple[float, float], radius: float, seed: int) -> list[Part]:
    """A round hole worn smooth by those who went in, black inside."""
    x, y = at
    lip = [limb([(x + radius * 1.18 * np.cos(turn), y + radius * 1.18 * np.sin(turn), 0.16) for turn in np.linspace(0, 2 * np.pi, 13)], [radius * 0.36] * 13, CLAY, "cave_stone"), ball((x, y, 0.0), (radius * 1.5, radius * 1.5, 0.16), CLAY, "cave_stone", melt=0.10), ball((x, y, 0.36), (radius * 0.94, radius * 0.94, 0.30), CLAY, "hollow", melt=0.03, cut=True)]
    return [sculpted(lip, 0.055, 420, seed=seed)]


def burning_feet() -> Prop:
    """A hole in the rock with a sinner stuck in it head first; scratches show he did not go willingly."""
    parts = hole((0, 0), 0.58, 10) + feet((0, 0, 0.14), 0.16, (-14, 16), 12) + [ring((0, 0, 0.36), 0.47, 0.030, seed=30, sides=16)]
    parts += remains.chain([(0.47, 0.02, 0.36), (0.80, -0.22, 0.20), (0.86, -0.42, 0.04)], 0.095, 31) + remains.claw((-0.34, -0.46, 0.34), 0.20, (40, 0, -30), 0.5, 34, "dead_skin", 1.4) + remains.claw((0.36, -0.44, 0.34), 0.20, (40, 0, 28), 0.5, 35, "dead_skin", 1.4)
    parts += rubble([(-0.80, -0.38, 0.05, 0.14), (0.78, 0.44, 0.05, 0.16), (-0.70, 0.55, 0.05, 0.13)], 40, "cave_stone") + remains.parchment((-0.12, -0.92, 0.22), (0, -1, 0.7), 0.20, 0.24, 42) + [remains.skull((0.44, -0.80, 0.13), 0.22, (-18, 0, 22), True, 200, "charred", 44)]
    return Prop(parts, 1024, mud=0.3, moss=0.0, shade_reach=0.4, stains=(Stain("soot", (0, 0, 0.35), (0.6, 0.6, 0.16)),))


def feet_field() -> Prop:
    """A slab with three such holes, all of them taken."""
    places = ((-0.95, -0.25), (0.15, 0.50), (1.05, -0.30))
    stone = [slab((0, 0, 0.02), (1.42, 0.98, 0.17), CLAY, "cave_stone", turned((0, 0, 3)), 0.12), slab((-0.9, -0.35, 0.03), (0.56, 0.72, 0.17), CLAY, "cave_stone", turned((0, 2, -16)), 0.12, melt=0.12), slab((0.95, 0.10, 0.03), (0.54, 0.90, 0.17), CLAY, "cave_stone", turned((0, -2, 14)), 0.12, melt=0.12)]
    for x, y in places:
        stone += [limb([(x + 0.46 * np.cos(turn), y + 0.46 * np.sin(turn), 0.20) for turn in np.linspace(0, 2 * np.pi, 11)], [0.13] * 11, CLAY, "cave_stone", melt=0.05), ball((x, y, 0.36), (0.36, 0.36, 0.26), CLAY, "hollow", melt=0.03, cut=True)]
    parts = [sculpted(stone, 0.075, 1000, seed=10)]
    for index, ((x, y), leans) in enumerate(zip(places, ((-10, 12), (12, -8), (-16, 14)))):
        parts += feet((x, y, 0.14), 0.15, leans, 20 + index * 20)
    parts += [remains.skull((-0.15, -0.80, 0.30), 0.23, (-16, 0, 10), True, 220, "charred", 80), *remains.chain([(-0.55, -0.55, 0.26), (-0.15, -0.35, 0.24), (0.30, -0.20, 0.24), (0.62, -0.10, 0.28)], 0.11, 82), *remains.claw((0.50, 0.12, 0.28), 0.20, (30, 0, 20), 0.5, 86, "dead_skin", 1.4)]
    return Prop(parts, 1024, mud=0.3, moss=0.0, shade_reach=0.4, stains=tuple(Stain("soot", (x, y, 0.30), (0.5, 0.5, 0.14)) for x, y in places))


def pitch_ditch() -> Prop:
    """A ditch of boiling pitch, to lay end to end; the corrupt come up in it for air."""
    parts = [*river(83, "crag"), arm((-0.50, 0.10, -0.10), (6, 12, 10), 0.86, 60, "charred", grip=0.5), arm((0.82, -0.42, -0.14), (-8, -20, 190), 0.70, 61, "charred", grip=0.9), sculpted(face_of("charred"), 0.045, 340, (0.22, 0.30, 0.08), turned((-52, 0, -14)), 0.40, seed=62)]
    parts += [pole([(1.30, 1.42, 0.10), (1.02, 1.10, 0.42), (0.70, 0.72, 0.60)], [0.026, 0.024, 0.020], "wood", 5, seed=64), pole([(0.70, 0.72, 0.60), (0.60, 0.60, 0.64), (0.54, 0.52, 0.56), (0.60, 0.56, 0.46)], [0.022, 0.022, 0.018, 0.005], "iron", 5, seed=65), remains.skull((-1.45, 1.28, 0.36), 0.25, (-12, 0, 24), False, 200, "charred", 66)]
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.4, stains=tuple(Stain("soot", (x, side * 1.10, 0.05), (0.72, 0.40, 0.30)) for x in (-1.4, -0.4, 0.6, 1.5) for side in (-1, 1)))


def hooked_pole(foot: tuple[float, float, float], top: tuple[float, float, float], turn: float, seed: int) -> list[Part]:
    """A demon's long hook for pushing sinners back under: a spike to stab with and a barb to drag."""
    a, b = np.array(foot, np.float32), np.array(top, np.float32)
    up = (b - a) / np.linalg.norm(b - a)
    side = turned((0, 0, turn)) @ np.array((1.0, 0, 0))
    made = [pole([a, (a + b) / 2 + side * 0.012, b], [0.026, 0.028, 0.024], "wood", 6, 1, seed, 0.06), pole([b - up * 0.10, b + up * 0.12, b + up * 0.40], [0.034, 0.030, 0.004], "iron", 5, seed=seed + 1)]
    made += [pole([b + up * 0.04, b + up * 0.13 + side * 0.13, b + up * 0.08 + side * 0.25, b - up * 0.13 + side * 0.25], [0.024, 0.024, 0.021, 0.004], "iron", 5, 1, seed + 2)]
    return made + [remains.lashing(b - up * 0.16, up, 0.032, 0.12, seed + 3, 5)]


def pitch_pool() -> Prop:
    """A pool of boiling pitch, sinners at its surface, and the hook that keeps them there."""
    parts = shore(1.45, 0.50, 50) + [arm((-0.45, 0.30, -0.08), (4, -10, 20), 0.95, 60, "charred", grip=0.5), arm((0.75, -0.20, -0.10), (-6, 12, 160), 0.90, 61, "charred", grip=0.8), arm((-0.72, -0.52, -0.16), (16, 22, 40), 0.70, 62, "charred", grip=1.2)]
    parts += [sculpted([*face_of("charred"), ball((0, 0.12, 0.05), (0.34, 0.34, 0.46), CLAY, "charred", melt=0.05)], 0.05, 420, (0.10, 0.02, 0.10), turned((-34, 0, 8)), 0.46, seed=63)] + hooked_pole((0.12, 0.98, 0.10), (0.86, 1.02, 2.18), 0, 64)
    parts += [remains.skull((-1.05, -1.05, 0.34), 0.25, (-14, 0, -20), False, 200, "charred", 70), *remains.chain([(1.20, 0.70, 0.34), (0.95, 0.55, 0.14), (0.72, 0.42, -0.02)], 0.11, 71)]
    return Prop(parts, 1024, mud=0.2, moss=0.0, shade_reach=0.4, stains=tuple(Stain("soot", (1.25 * np.cos(turn), 1.25 * np.sin(turn), 0.05), (0.62, 0.62, 0.32)) for turn in np.arange(6) * 1.047))


def lead_cloak() -> Prop:
    """A hypocrite bent double under a cloak of lead, gilded where people see it; he has walked through his feet."""
    gold, lead = "old_gold", "lead"
    cloak = [limb([(0, 0.16, 0.22), (0, 0.17, 0.72), (0, 0.10, 1.14), (0, -0.08, 1.42)], [(0.56, 0.50), (0.46, 0.40), (0.44, 0.33), (0.30, 0.24)], CLAY, gold), ball((0, 0.06, 1.28), (0.43, 0.30, 0.24), CLAY, gold, melt=0.10)]
    # Heavy folds from the shoulders to the hem.
    cloak += [limb([(0.32 * np.sin(turn), 0.10 - 0.26 * np.cos(turn), 1.18), (0.47 * np.sin(turn), 0.17 - 0.42 * np.cos(turn), 0.70), (0.60 * np.sin(turn), 0.17 - 0.54 * np.cos(turn), 0.20)], [0.045, 0.062, 0.080], CLAY, gold, melt=0.05) for turn in np.radians(np.arange(24, 360, 28))]
    cloak += [limb([(0.62 * np.sin(turn), 0.17 - 0.55 * np.cos(turn), 0.20) for turn in np.linspace(0, 2 * np.pi, 17)], [(0.050, 0.075)] * 17, CLAY, lead, melt=0.03)]
    cloak += [ball((0, -0.30, 1.56), (0.29, 0.33, 0.30), CLAY, gold, turned((14, 0, 0)), melt=0.10), limb([(0, -0.16, 1.80), (0, 0.06, 1.72), (0, 0.24, 1.44)], [0.16, 0.13, 0.05], CLAY, gold, melt=0.08), ball((0, -0.60, 1.50), (0.200, 0.26, 0.225), CLAY, "hollow", turned((14, 0, 0)), melt=0.02, cut=True, lined=True), slab((0, -0.62, 0.62), (0.075, 0.30, 0.46), CLAY, "hollow", turned((-10, 0, 0)), 0.04, melt=0.02, cut=True)]
    parts = [lathe([(0.0, 0.20), (0.60, 0.20), (0.67, 0.14), (0.72, 0.0)], "cave_stone", 9, seed=9, rough=0.08, smooth_skin=False), sculpted(cloak, 0.038, 1700, seed=10)]
    # What can be seen of him: a chin, a beard, and the hands that hold him up.
    parts += [sculpted([*put(noble_face("dead_skin"), (0, 0, 0), 1.0), limb([(0, -0.34, -0.36), (0, -0.44, -0.72), (0.02, -0.46, -1.10)], [(0.17, 0.10), (0.14, 0.08), (0.02, 0.02)], CLAY, "bandage", melt=0.05)], 0.045, 420, (0, -0.42, 1.50), turned((20, 0, 0)), 0.36, seed=12)]
    sleeve = [limb([(-0.34, -0.10, 1.18), (-0.52, -0.38, 0.98), (-0.50, -0.66, 1.02)], [0.13, 0.13, 0.115], CLAY, gold), ball((-0.49, -0.74, 1.03), (0.085, 0.06, 0.085), CLAY, "hollow", melt=0.01, cut=True), *put(hand("dead_skin", 2.0), (-0.50, -0.34, 0.72), 0.62, (52, 0, 0))]
    parts += [sculpted(sleeve, 0.030, 420, seed=14), pole([(-0.58, -0.76, 0.02), (-0.54, -0.75, 0.85), (-0.50, -0.73, 1.66)], [0.028, 0.030, 0.026], "dark_wood", 6, 1, 16, 0.08), ring((-0.50, -0.73, 1.72), 0.055, 0.014, (90, 0, 0), seed=17)]
    parts += remains.chain([(0.30, -0.44, 0.30), (0.46, -0.66, 0.24), (0.66, -0.52, 0.08)], 0.10, 18) + [ball_and_ring((0.52, -0.62, 0.10), 20)] + [remains.skull((0.30, -0.70, 0.12), 0.21, (-20, 0, 24), False, 180, "old_bone", 22)]
    return Prop(parts, 1024, mud=0.45, moss=0.15, shade_reach=0.4)


def ball_and_ring(at: tuple[float, float, float], seed: int) -> Part:
    return sculpted([ball((0, 0, 0), 0.115, CLAY, "iron"), ball((0, 0, 0.115), 0.035, CLAY, "iron", melt=0.02)], 0.032, 100, at, seed=seed)


def head_lantern() -> Prop:
    """A headless man in a torn tunic who carries his own head by the hair for a lantern."""
    skin, cloth = "dead_skin", "red_cloth"
    body = [limb([(side * 0.12, 0.0, 0.98), (side * 0.15, -0.03 - 0.06 * (side < 0), 0.62), (side * 0.17, 0.02 - 0.10 * (side < 0), 0.30)], [0.105, 0.072, 0.050], CLAY, "sacking") for side in (-1, 1)] + [limb([(side * 0.17, 0.03 - 0.10 * (side < 0), 0.28), (side * 0.18, -0.14 - 0.10 * (side < 0), 0.25)], [0.055, 0.040], CLAY, "hide", melt=0.03) for side in (-1, 1)]
    body += [limb([(0, 0, 0.86), (0, 0.0, 1.12), (0, 0.01, 1.42), (0, 0.02, 1.62)], [(0.255, 0.185), (0.170, 0.130), (0.215, 0.145), (0.190, 0.105)], CLAY, cloth, melt=0.04), limb([(0.19 * np.sin(turn), -0.14 * np.cos(turn), 1.10) for turn in np.linspace(0, 2 * np.pi, 13)], [(0.022, 0.045)] * 13, CLAY, "strap", melt=0.01)]
    body += [limb([(0.21 * np.sin(turn), -0.15 * np.cos(turn), 0.98), (0.27 * np.sin(turn), -0.20 * np.cos(turn), 0.80 + 0.06 * (index % 3))], [0.040, 0.030], CLAY, cloth, melt=0.03) for index, turn in enumerate(np.radians(np.arange(0, 360, 36)))]
    body += [limb([(0, 0.02, 1.64), (0, 0.01, 1.78)], [0.082, 0.072], CLAY, skin, melt=0.05), ball((0, 0.0, 1.80), (0.070, 0.070, 0.028), CLAY, "gore", melt=0.01), limb([(0.01, 0.03, 1.78), (0.01, 0.035, 1.85)], [0.028, 0.026], CLAY, "bone", melt=0.01)]
    body += [limb([(0.19, 0.02, 1.58), (0.34, 0.02, 1.30), (0.44, -0.14, 1.08)], [0.085, 0.066, 0.050], CLAY, cloth, melt=0.05), *put(hand(skin, 1.4), (0.40, 0.07, 1.44), 0.62, (150, 0, 12)), limb([(-0.19, 0.02, 1.58), (-0.46, -0.16, 1.62), (-0.70, -0.55, 1.98)], [0.085, 0.064, 0.050], CLAY, cloth, melt=0.05), *put(hand(skin, 2.0), (-0.58, -0.43, 1.67), 0.62, (24, -12, -20))]
    parts = [lathe([(0.0, 0.24), (0.56, 0.24), (0.61, 0.16), (0.66, 0.0)], "cave_stone", 9, seed=9, rough=0.08, smooth_skin=False), sculpted(body, 0.030, 1700, seed=10)]
    at = np.array((-0.72, -0.62, 1.56))
    head = [*noble_face(skin, "soul"), ball((0, -0.30, -0.24), (0.13, 0.20, 0.085), CLAY, "soul", melt=0.02, cut=True, lined=True), ball((0, 0.10, 0.14), (0.40, 0.42, 0.42), CLAY, "hollow", melt=0.03), limb([(0, 0.06, 0.45), (0, 0.04, 0.80), (0, 0.02, 1.12)], [0.24, 0.12, 0.075], CLAY, "hollow", melt=0.06), limb([(0, 0.06, -0.36), (0, 0.08, -0.54)], [0.17, 0.15], CLAY, skin, melt=0.05), ball((0, 0.08, -0.56), (0.14, 0.14, 0.04), CLAY, "gore", melt=0.01)]
    head += [limb([(side * 0.34, -0.02, 0.24), (side * 0.40, 0.04, -0.10), (side * 0.34, 0.08, -0.42)], [0.08, 0.075, 0.02], CLAY, "hollow", melt=0.04) for side in (-1, 1)]
    parts += [sculpted(head, 0.045, 900, tuple(at), turned((0, 0, -8)), 0.42, seed=12)]
    parts += [pole([(-0.72 + x, -0.60, 1.32), (-0.72 + x * 1.2, -0.60, 1.32 - long)], [0.012, 0.004], "gore", 4, seed=16 + index) for index, (x, long) in enumerate(((-0.03, 0.10), (0.02, 0.16), (0.05, 0.08)))]
    parts += remains.chain([(0.16, -0.05, 0.40), (0.34, -0.30, 0.27), (0.50, -0.20, 0.27)], 0.08, 20) + remains.shackle((0.165, 0.0, 0.40), 0.062, 0.014, (0, 0, -40), 24) + [remains.skull((-0.34, -0.42, 0.10), 0.20, (-16, 0, -10), False, 170, "old_bone", 26)]
    return Prop(parts, 1024, mud=0.3, moss=0.1, shade_reach=0.35, stains=(Stain("blood", (0, -0.08, 1.60), (0.20, 0.16, 0.24)), Stain("blood", (-0.72, -0.62, 1.30), (0.12, 0.14, 0.08))))


def broken_bridge() -> Prop:
    """What an earthquake left of a bridge over the ditches: one arch, its road broken off in the air."""
    parts = [beam((-1.36, 0, -0.05), (-1.36, 0, 0.22), 1.18, 1.74, "cave_stone", 11, bend=0, rough=0.05, cuts=0)]
    # The pier it stands on, course upon course.
    parts += [beam((-1.36 + aside, y0, 0.36 + row * 0.31), (-1.36 + aside, y1, 0.36 + row * 0.31), 1.04 - 0.03 * row, 0.30, "cob", 80 + row * 2 + (y0 > -0.5), (0, 0, 1), 0, 0.05, 1) for row, (aside, joint) in enumerate(((0.0, 0.10), (0.02, -0.22), (-0.02, 0.26), (0.02, -0.08))) for y0, y1 in ((-0.78, joint - 0.01), (joint + 0.01, 0.78))]
    for index in range(7):
        a = np.radians(168 - index * 18)
        middle, out = np.array((0.35 + 1.45 * np.cos(a), 0, 1.24 + 0.98 * np.sin(a))), np.array((np.cos(a), 0, np.sin(a)))
        half = 0.80 - (0.10 if index == 5 else 0.24 if index == 6 else 0)
        parts.append(beam((middle[0], -half, middle[2]), (middle[0], half + 0.02 * index, middle[2]), 0.46, 0.44, "cave_stone", 12 + index, tuple(out), 0.0, 0.05, 1, ("sawn", "broken") if index > 4 else ("sawn", "sawn")))
    # Its road, and a low wall of blocks along each side, some of them gone over the edge.
    parts += [beam((-1.78, 0, 1.74), (0.42, 0, 2.20), 1.66, 0.20, "cave_stone", 25, (0, 0, 1), 0, 0.04, 3, ("sawn", "broken"))]
    parts += [beam((x + 0.02, side * 0.74, 1.80 + (x + 1.78) * 0.209), (x + long, side * 0.74, 1.80 + (x + long + 1.78) * 0.209), 0.44 + high, 0.17, "cob", 60 + index * 2 + (side > 0), (0, side, 0), 0, 0.05, 1) for side in (-1, 1) for index, (x, long, high) in enumerate(((-1.76, 0.56, 0.10), (-1.18, 0.52, 0.0), (-0.64, 0.48, 0.05), (-0.14, 0.40, -0.10))) if index < 3 or side < 0]
    parts += [sculpted([*put(face_of("cave_stone"), (0, 0, 0), 1.0), ball((0, 0.22, 0), (0.46, 0.20, 0.56), CLAY, "cave_stone", melt=0.05)], 0.055, 380, (-1.35, -0.84, 0.96), turned((4, 0, 0)), 0.62, seed=27)]
    parts += rubble([(1.52, -0.22, 0.20, 0.40), (0.86, 0.50, 0.15, 0.28), (1.02, -0.62, 0.15, 0.28), (1.60, 0.42, 0.12, 0.24), (0.55, -0.20, 0.10, 0.20), (0.30, 0.62, 0.08, 0.16)], 30, "cave_stone", 70)
    parts += [remains.skull((-1.60, -0.72, 2.46), 0.27, (-8, 0, -10), True, 240, seed=40), *remains.chain([(0.10, -0.60, 2.28), (0.16, -0.66, 1.70), (0.12, -0.64, 1.16)], 0.12, 41), *remains.claw((0.12, -0.64, 1.14), 0.20, (176, 0, 0), 0.6, 44), *remains.claw((1.30, -0.56, 0.24), 0.22, (6, -14, 10), 0.8, 45), panel([(-0.16, -0.24), (0.16, -0.24), (0.16, 0.24), (-0.16, 0.24)], 0.04, "iron", (-0.72, -0.86, 2.20), facing(FRONT), 46)]
    parts += [remains.rag(((-1.10, -0.86, 1.98), (-0.86, -0.86, 2.02)), 0.62, "red_cloth", 48, 5, 5, 0.03), *bones([((0.62, -0.78, 0.04), (0.98, -0.90, 0.04))], 0.024, 49)]
    return Prop(parts, 1024, mud=0.35, moss=0.35, shade_reach=0.6, stains=(Stain("soot", (0.3, 0, 2.1), (0.5, 0.9, 0.5)),))


def hook_rack() -> Prop:
    """The demons' hooks leaning in their rack; what they last held is still on one."""
    parts = [beam((side * 0.92, 0.0, 0.0), (side * 0.90, 0.02, 1.46), 0.16, 0.16, "dark_wood", 10 + side, cuts=1, rough=0.10, ends=("sawn", "broken")) for side in (-1, 1)] + [beam((-1.03, 0.0, 1.28), (1.03, 0.0, 1.31), 0.15, 0.12, "wood", 14, cuts=2, rough=0.10), beam((-1.04, -0.40, 0.08), (1.04, -0.40, 0.08), 0.30, 0.14, "dark_wood", 15, (0, 0, 1), cuts=1), *[beam((side * 0.94, -0.44, 0.08), (side * 0.94, 0.14, 0.08), 0.14, 0.13, "dark_wood", 17 + side, (0, 0, 1), cuts=0) for side in (-1, 1)]]
    for index, x in enumerate((-0.62, -0.22, 0.20, 0.60)):
        parts += hooked_pole((x, -0.42, 0.14), (x + 0.05, 0.08, 2.24 + 0.14 * (index % 2)), 8 - index * 6, 20 + index * 5)
    parts += [remains.lashing((side * 0.90, 0.0, 1.30), (0, 0, 1), 0.12, 0.14, 44 + side) for side in (-1, 1)] + [moved(remains.skull((0, 0, 0), 0.26, (-6, 0, 10), True, 240, seed=48), (0.90, -0.02, 1.58)), *remains.claw((0.335, -0.02, 2.18), 0.22, (184, 0, 20), 0.9, 50, "dead_skin", 1.2), remains.skull((-0.42, -0.40, 0.26), 0.21, (-14, 0, -20), False, 180, "charred", 52), remains.rag(((-0.80, -0.08, 1.27), (-0.36, -0.08, 1.28)), 0.46, "red_cloth", 54, 6, 5, 0.05)]
    return Prop(parts, 1024, mud=0.35, moss=0.1, shade_reach=0.4, stains=(Stain("blood", (0.30, 0, 2.3), (0.35, 0.3, 0.35)), Stain("blood", (-0.6, 0, 2.35), (0.25, 0.3, 0.30))))


SHAPES = {
    "grim_broken_bridge": broken_bridge,
    "grim_burning_feet": burning_feet,
    "grim_feet_field": feet_field,
    "grim_head_lantern": head_lantern,
    "grim_hook_rack": hook_rack,
    "grim_lead_cloak": lead_cloak,
    "grim_pitch_ditch": pitch_ditch,
    "grim_pitch_pool": pitch_pool,
}
