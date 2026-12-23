"""The Malebolge, Dante's ditches of the fraudulent: pitch, holes with burning feet, cloaks of lead, a head for a lantern."""
import math

from mathutils import Vector

from hell.acheron import river
from solids import bar, box, crystal, lathe, placed, ring, rugged, tapered


def foot(m, at: tuple, turn: float, lean: float, flame: bool = True) -> list:
    """A sinner's leg sticking straight up from the ground, its sole on fire."""
    x, y = at
    knee = (x + math.sin(math.radians(lean)) * 0.55, y, 0.85)
    ankle = (knee[0] - math.sin(math.radians(lean)) * 0.2, y - 0.05, 1.42)
    built = [bar("thigh", (x, y, 0.2), knee, 0.15, m["pale_flesh"], 7, 0.12), bar("shin", knee, ankle, 0.12, m["pale_flesh"], 7, 0.08), box("foot", (0.17, 0.42, 0.14), (ankle[0], ankle[1] - 0.12, ankle[2] + 0.06), m["pale_flesh"], (18, 0, turn))]
    return built + ([crystal("flame", (ankle[0], ankle[1] - 0.1 + index * 0.13, ankle[2] + 0.1), 0.1, 0.34 + 0.1 * (index % 2), m["flame"], (0, 6 - index * 6), 5, 0.4) for index in range(3)] if flame else [])


def burning_feet(m) -> list:
    """A round hole in the rock with a sinner stuck in it head first, his soles burning."""
    return [lathe("rim", [(0.95, 0.0), (0.88, 0.3), (0.62, 0.34), (0.56, 0.1)], m["cave_stone"], 12), lathe("hole", [(0.0, 0.14), (0.6, 0.14)], m["pitch"], 12), *foot(m, (-0.2, 0.0), 14, -14), *foot(m, (0.2, 0.06), -10, 16)]


def feet_field(m) -> list:
    """Three holes in one slab, three pairs of burning feet."""
    built = [rugged("slab", (3.4, 2.4, 0.44), (0, 0, 0.04), m["cave_stone"], seed=14, roughness=0.07)]
    for x, y, lean in ((-0.95, -0.25, 10), (0.15, 0.5, -8), (1.05, -0.3, 14)):
        built += [ring("rim", 0.44, 0.16, (x, y, 0.28), m["basalt"], segments=10), lathe("hole", [(0.0, 0.3), (0.42, 0.3)], m["pitch"], 10, at=Vector((x, y, 0))), *foot(m, (x - 0.14, y), 10, -lean), *foot(m, (x + 0.16, y + 0.04), -8, lean)]
    return built


def pitch_ditch(m) -> list:
    """A ditch of boiling pitch four metres long, to lay end to end, a hand reaching out of it."""
    bubbles = [rugged("bubble", (size, size, size * 0.7), (x, y, 0.1), m["pitch"], seed=index, roughness=0.04) for index, (x, y, size) in enumerate(((-1.1, 0.4, 0.42), (0.2, -0.5, 0.5), (1.2, 0.3, 0.36), (1.45, -0.55, 0.28)))]
    return [*river(m, "pitch", 83), *bubbles, bar("arm", (-0.5, 0.1, 0.0), (-0.36, 0.0, 0.62), 0.08, m["pale_flesh"], 6), *(bar("finger", (-0.36 + (index - 1) * 0.06, 0.0, 0.6), (-0.36 + (index - 1) * 0.13, -0.05, 0.82), 0.035, m["pale_flesh"], 4) for index in range(3))]


def pitch_pool(m) -> list:
    """A pool of boiling pitch, sinners' hands and a face at its surface, a demon's hook left in it."""
    built = [lathe("pool", [(0.0, 0.1), (1.4, 0.1), (1.4, 0.0)], m["pitch"], 14)]
    built += [rugged("bank", (0.75, 0.6, 0.5), (1.45 * math.cos(math.tau * index / 11), 1.45 * math.sin(math.tau * index / 11), 0.05), m["cave_stone"], seed=50 + index, roughness=0.16) for index in range(11)]
    built += [rugged("bubble", (size, size, size * 0.7), (x, y, 0.12), m["pitch"], seed=index, roughness=0.04) for index, (x, y, size) in enumerate(((0.6, 0.6, 0.5), (-0.7, -0.5, 0.42), (0.1, -0.8, 0.32)))]
    for x, y, lean in ((-0.45, 0.3, -0.12), (0.75, -0.2, 0.16)):
        built += [bar("arm", (x, y, 0.0), (x + lean, y - 0.05, 0.72), 0.085, m["pale_flesh"], 6), *(bar("finger", (x + lean + (index - 1) * 0.05, y - 0.05, 0.7), (x + lean + (index - 1) * 0.14, y - 0.1, 0.94), 0.036, m["pale_flesh"], 4) for index in range(3))]
    return built + [rugged("head", (0.36, 0.38, 0.4), (0.1, 0.0, 0.2), m["pale_flesh"], seed=2, roughness=0.05), box("mouth", (0.13, 0.08, 0.1), (0.1, -0.18, 0.16), m["pitch"]), bar("hook", (0.1, 0.9, 0.1), (0.9, 1.0, 2.3), 0.05, m["wood"], 5), bar("hook", (0.9, 1.0, 2.3), (0.98, 1.0, 2.6), 0.05, m["iron"], 5), bar("hook", (0.98, 1.0, 2.58), (1.24, 1.0, 2.4), 0.05, m["iron"], 5, 0.01)]


def lead_cloak(m) -> list:
    """A hypocrite bent under a cloak of lead, gilded outside, its hood down over his eyes."""
    return [
        lathe("base", [(0.72, 0.0), (0.68, 0.2), (0.0, 0.2)], m["cave_stone"], 10),
        placed(lathe("cloak", [(0.62, 0.0), (0.5, 0.6), (0.44, 1.1), (0.34, 1.4), (0.0, 1.55)], m["gold"], 11), (0, 0.12, 0.2), (12, 0, 0)),
        placed(lathe("hem", [(0.68, 0.0), (0.64, 0.14)], m["iron"], 11), (0, 0.12, 0.2), (12, 0, 0)),
        rugged("hood", (0.62, 0.66, 0.6), (0, -0.3, 1.62), m["gold"], seed=4, roughness=0.04),
        box("shade", (0.36, 0.14, 0.34), (0, -0.6, 1.56), m["pitch"], (14, 0, 0)),
        box("beard", (0.22, 0.1, 0.3), (0, -0.62, 1.34), m["marble"], (10, 0, 0)),
        bar("arm", (-0.3, -0.3, 1.1), (-0.52, -0.72, 0.95), 0.12, m["gold"], 6), bar("staff", (-0.55, -0.78, 0.2), (-0.5, -0.74, 1.7), 0.05, m["dark_wood"], 5),
    ]


def head_lantern(m) -> list:
    """A headless man who carries his own head by the hair like a lantern, its eyes and mouth alight."""
    built = [lathe("base", [(0.66, 0.0), (0.6, 0.24), (0.0, 0.24)], m["cave_stone"], 10)]
    built += [bar("leg", (side * 0.17, 0, 0.24), (side * 0.13, 0, 0.98), 0.13, m["dark_wood"], 6, 0.15) for side in (-1, 1)]
    built += [tapered("tunic", (0.62, 0.42), (0.46, 0.32), 0.45, (0, 0, 0.85), m["red_cloth"]), tapered("chest", (0.44, 0.3), (0.66, 0.36), 0.5, (0, 0, 1.25), m["red_cloth"]), box("belt", (0.5, 0.36, 0.1), (0, 0, 1.27), m["dark_wood"]), lathe("neck", [(0.14, 1.72), (0.13, 1.86), (0.0, 1.86)], m["blood"], 8)]
    built += [bar("arm", (0.32, 0, 1.68), (0.46, -0.16, 1.2), 0.09, m["pale_flesh"], 6), bar("arm", (-0.32, 0, 1.68), (-0.62, -0.35, 1.85), 0.1, m["pale_flesh"], 6), bar("arm", (-0.62, -0.35, 1.85), (-0.72, -0.62, 2.1), 0.08, m["pale_flesh"], 6)]
    built += [bar("hair", (-0.72, -0.62, 2.1), (-0.72, -0.62, 1.82), 0.09, m["bark"], 6, 0.16), rugged("head", (0.46, 0.46, 0.52), (-0.72, -0.64, 1.6), m["pale_flesh"], seed=6, roughness=0.04), lathe("scalp", [(0.19, 0.12), (0.15, 0.22), (0.0, 0.27)], m["bark"], 8, at=Vector((-0.72, -0.6, 1.6)))]
    built += [box("eye", (0.1, 0.08, 0.09), (-0.72 + side * 0.09, -0.86, 1.68), m["soul"]) for side in (-1, 1)] + [box("mouth", (0.16, 0.08, 0.09), (-0.72, -0.86, 1.49), m["soul"])]
    return built


def broken_bridge(m) -> list:
    """What an earthquake left of a bridge over the ditches: one arch, its road broken off in the air."""
    built = [tapered("pier", (1.1, 1.7), (0.95, 1.6), 1.5, (-1.35, 0, 0.0), m["stone"])]
    for index in range(6):
        a = math.radians(170 - index * 21)
        built.append(box("stone", (0.6, 1.6, 0.42), (0.35 + 1.5 * math.cos(a), 0, 1.25 + 1.0 * math.sin(a)), m["cave_stone" if index % 2 else "stone"], (0, 90 - math.degrees(a), 0)))
    built += [box("road", (1.5, 1.7, 0.3), (-0.95, 0, 2.05), m["stone"], (0, -14, 0)), *(box("rail", (0.5, 0.2, 0.42), (-1.35 + index * 0.62, side * 0.76, 2.32 + index * 0.15), m["cave_stone"], (0, -14, 0)) for index in range(2) for side in (-1, 1))]
    return built + [rugged("rubble", (0.8, 0.9, 0.6), (1.5, -0.2, 0.1), m["stone"], seed=31), rugged("rubble", (0.55, 0.5, 0.45), (0.85, 0.5, 0.08), m["cave_stone"], seed=32), box("rubble", (0.5, 0.6, 0.36), (1.0, -0.65, 0.16), m["stone"], (8, 12, 30))]


def hook_rack(m) -> list:
    """The demons' long hooks leaning in their rack, for pushing sinners back under."""
    built = [box("post", (0.16, 0.16, 1.4), (side * 0.9, 0, 0.7), m["timber"]) for side in (-1, 1)] + [box("rail", (2.1, 0.12, 0.14), (0, 0, 1.3), m["timber"]), box("foot", (2.1, 0.3, 0.14), (0, -0.4, 0.07), m["dark_wood"])]
    for index, x in enumerate((-0.6, -0.2, 0.22, 0.62)):
        top = (x + 0.06, 0.1, 2.3 + 0.16 * (index % 2))
        built += [bar("pole", (x, -0.42, 0.14), top, 0.05, m["wood"], 5), bar("spike", top, (top[0], top[1] + 0.05, top[2] + 0.38), 0.06, m["iron"], 5, 0.01), bar("hook", (top[0], top[1], top[2] + 0.06), (top[0] + 0.24, top[1], top[2] + 0.12), 0.05, m["iron"], 5), bar("hook", (top[0] + 0.23, top[1], top[2] + 0.13), (top[0] + 0.28, top[1], top[2] - 0.16), 0.05, m["iron"], 5, 0.01)]
    return built


SHAPES = {
    "burning_feet": burning_feet,
    "feet_field": feet_field,
    "pitch_ditch": pitch_ditch,
    "pitch_pool": pitch_pool,
    "lead_cloak": lead_cloak,
    "head_lantern": head_lantern,
    "broken_bridge": broken_bridge,
    "hook_rack": hook_rack,
}
