"""The arena of the damned: they fight for the pleasure of an audience that has been dead longer than they have."""
import math

from solids import bar, box, chain, column, crystal, lathe, placed, prism, ring, rugged, skull, tapered


def skull_stand(m) -> list:
    """Three steps of a grandstand, every seat taken by a skull, a banner behind the best places."""
    built = []
    for step in range(3):
        y, z = -0.7 + step * 0.72, 0.5 + step * 0.52
        built += [box("step", (3.4, 0.74, z), (0, y, z / 2), m["sandstone"]), box("edge", (3.44, 0.1, 0.12), (0, y - 0.35, z - 0.04), m["dis_brick"])]
        for seat in range(6 - step % 2):
            built += skull(((seat - (5 - step % 2) / 2) * 0.56, y + 0.02, z), 0.42, m, turn=((seat * 47 + step * 31) % 40) - 20, mat="bone" if (seat + step) % 3 else "old_bone", horns=(seat, step) in ((1, 1), (4, 2)))
    built += [bar("pole", (side * 1.5, 1.1, 0), (side * 1.5, 1.1, 3.3), 0.07, m["timber"], 5) for side in (-1, 1)] + [box("banner", (2.9, 0.06, 0.75), (0, 1.08, 2.85), m["red_cloth"])] + [tapered("tail", (0.08, 0.05), (0.7, 0.06), 0.45, (x, 1.08, 2.05), m["red_cloth"]) for x in (-1.05, -0.35, 0.35, 1.05)]
    return built + [box("sign", (0.5, 0.05, 0.5), (0, 1.03, 2.85), m["gold"], (0, 45, 0))]


def arena_gate(m) -> list:
    """A gate with its portcullis half up: whatever comes next is already awake behind it."""
    built = [tapered("tower", (1.1, 1.2), (0.9, 1.0), 3.2, (side * 1.5, 0.1, 0), m["sandstone"]) for side in (-1, 1)] + [box("lintel", (3.5, 1.0, 0.75), (0, 0.1, 3.1), m["sandstone"]), box("band", (3.6, 1.1, 0.14), (0, 0.1, 2.76), m["dis_brick"]), box("dark", (2.1, 0.1, 2.8), (0, 0.45, 1.4), m["pitch"])]
    built += [box("merlon", (0.42, 1.0, 0.4), (x, 0.1, 3.66), m["sandstone"]) for x in (-1.55, -0.78, 0, 0.78, 1.55)]
    built += [bar("bar", (x, -0.18, 1.15), (x, -0.18, 2.75), 0.055, m["iron"], 5) for x in (-0.8, -0.48, -0.16, 0.16, 0.48, 0.8)] + [bar("point", (x, -0.18, 1.18), (x, -0.18, 0.85), 0.07, m["iron"], 5, 0.01) for x in (-0.8, -0.48, -0.16, 0.16, 0.48, 0.8)] + [box("rail", (1.9, 0.1, 0.1), (0, -0.18, z), m["rust"]) for z in (1.35, 1.95, 2.5)]
    built += [box("eye", (0.17, 0.05, 0.1), (side * 0.22 - 0.1, 0.38, 0.62), m["red_window"], (0, side * -18, 0)) for side in (-1, 1)] + skull((0, -0.5, 2.85), 0.6, m, horns=True)
    for side in (-1, 1):
        built += [bar("torch", (side * 1.5, -0.5, 1.7), (side * 1.5, -0.8, 2.15), 0.06, m["iron"], 5), crystal("flame", (side * 1.5, -0.82, 2.1), 0.16, 0.5, m["flame"], sides=5, shoulder=0.35)]
    return built


def champion_statue(m) -> list:
    """The statue of a champion holding up a sword; the crowd took its head, and somebody else's was put back."""
    built = [box("plinth", (1.5, 1.4, 0.75), (0, 0, 0.38), m["cave_stone"]), box("cap", (1.65, 1.55, 0.14), (0, 0, 0.8), m["marble"]), box("plate", (0.9, 0.05, 0.3), (0, -0.72, 0.42), m["gold"])]
    built += [bar("leg", (side * 0.24, side * -0.08, 0.86), (side * 0.15, 0, 1.85), 0.17, m["marble"], 7, 0.2) for side in (-1, 1)] + [box("foot", (0.24, 0.42, 0.14), (side * 0.25, side * -0.08 - 0.08, 0.93), m["marble"]) for side in (-1, 1)]
    built += [tapered("skirt", (0.78, 0.55), (0.58, 0.42), 0.4, (0, 0, 1.6), m["marble"]), tapered("chest", (0.55, 0.38), (0.85, 0.48), 0.75, (0, 0, 1.95), m["marble"]), box("belt", (0.62, 0.46, 0.12), (0, 0, 1.98), m["gold"])]
    built += [bar("arm", (0.42, 0, 2.6), (0.72, -0.05, 3.05), 0.13, m["marble"], 6), bar("forearm", (0.72, -0.05, 3.05), (0.6, -0.1, 3.5), 0.11, m["marble"], 6), bar("sword", (0.58, -0.1, 3.5), (0.3, -0.12, 4.75), 0.075, m["iron"], 4, 0.02), box("guard", (0.42, 0.1, 0.1), (0.55, -0.1, 3.62), m["gold"], (0, -12, 0))]
    built += [bar("arm", (-0.42, 0, 2.6), (-0.68, -0.12, 2.2), 0.13, m["marble"], 6), placed(lathe("shield", [(0.0, 0.1), (0.3, 0.08), (0.5, 0.0), (0.0, 0.0)], m["bronze"], 10), (-0.72, -0.3, 2.1), (90, 0, -12))]
    return built + skull((0, 0, 2.68), 0.55, m, lean=4, horns=True)


def trophy_post(m) -> list:
    """A post hung with what the losers wore: helmets, shields and one good boot."""
    built = [bar("post", (0, 0, 0), (0, 0, 2.9), 0.13, m["timber"], 7, 0.1), bar("arm", (-0.95, 0, 2.35), (0.95, 0, 2.35), 0.08, m["timber"], 5), rugged("foot", (1.0, 0.9, 0.4), (0, 0, 0.08), m["cave_stone"], seed=111)]
    built += [placed(lathe("shield", [(0.0, 0.12), (0.2, 0.1), (0.46, 0.0), (0.0, 0.0)], m[name], 9), (x, -0.16, z), (90, 0, turn)) for x, z, name, turn in ((-0.32, 1.55, "blood", -8), (0.34, 1.2, "bronze", 10))] + [box("stripe", (0.14, 0.05, 0.8), (-0.32, -0.27, 1.55), m["linen"])]
    for x, name in ((-0.85, "iron"), (0.85, "rust")):
        built += [placed(lathe("helmet", [(0.25, 0.0), (0.27, 0.15), (0.22, 0.34), (0.0, 0.46)], m[name], 9), (x, 0, 1.75)), box("slit", (0.34, 0.06, 0.06), (x, -0.25, 1.88), m["pitch"]), *chain("chain", (x, 0, 2.3), (x, 0, 2.18), m["iron"], 0.08)]
    built += [bar("spear", (0.5, 0.2, 0), (-0.45, 0.12, 2.9), 0.04, m["wood"], 5), bar("head", (-0.45, 0.12, 2.88), (-0.53, 0.11, 3.2), 0.08, m["iron"], 4, 0.01), box("boot", (0.17, 0.36, 0.14), (0.42, -0.1, 1.95), m["bark"], (30, 0, 0)), box("boot", (0.17, 0.17, 0.36), (0.42, 0.0, 2.12), m["bark"])]
    return built + skull((0, -0.02, 2.88), 0.42, m)


def straw_dummy(m) -> list:
    """A straw man on a post to practise on, a painted heart where the blows should land, an axe in its head."""
    built = [bar("post", (0, 0.05, 0), (0, 0.05, 1.2), 0.09, m["timber"], 6), bar("arms", (-0.82, 0.03, 1.55), (0.82, 0.03, 1.62), 0.12, m["thatch"], 6), placed(lathe("body", [(0.0, 0.0), (0.3, 0.05), (0.4, 0.4), (0.34, 0.85), (0.14, 1.0), (0.0, 1.0)], m["thatch"], 9), (0, 0.03, 0.75)), rugged("head", (0.48, 0.46, 0.52), (0, 0.0, 1.98), m["linen"], seed=7, roughness=0.05)]
    built += [ring("rope", r, 0.07, (0, 0.03, z), m["rope"], segments=9) for r, z in ((0.37, 0.98), (0.4, 1.3), (0.2, 1.72))] + [box("heart", (0.24, 0.05, 0.24), (0, -0.37, 1.32), m["blood"], (0, 45, 0)), box("eye", (0.1, 0.04, 0.1), (-0.1, -0.23, 2.02), m["pitch"], (0, 45, 0)), box("eye", (0.1, 0.04, 0.1), (0.1, -0.23, 2.02), m["pitch"], (0, 45, 0)), box("mouth", (0.24, 0.04, 0.05), (0, -0.23, 1.86), m["pitch"])]
    built += [bar("haft", (0.12, 0.0, 2.2), (0.72, 0.1, 2.75), 0.04, m["wood"], 5), tapered("axe", (0.1, 0.06), (0.4, 0.06), 0.32, (0.1, 0.0, 2.12), m["iron"], (0, 45, 0)), bar("arrow", (-0.18, -0.36, 1.05), (-0.42, -0.95, 1.2), 0.028, m["wood"], 4), box("fletch", (0.04, 0.14, 0.14), (-0.42, -0.95, 1.2), m["red_cloth"])]
    return built + [rugged("straw", (1.0, 0.8, 0.22), (0, 0, 0.05), m["thatch"], seed=112)] + [bar("tuft", (side * 0.8, 0.03, 1.58), (side * 1.02, 0.0, 1.5 + index * 0.1), 0.04, m["thatch"], 4, 0.015) for side in (-1, 1) for index in range(3)]


def death_gong(m) -> list:
    """A bronze gong as wide as a man is tall in a black frame, struck when a round ends, or a fighter."""
    built = [bar("post", (side * 1.15, 0, 0), (side * 1.05, 0, 2.7), 0.12, m["dark_wood"], 6) for side in (-1, 1)] + [box("foot", (0.3, 1.1, 0.18), (side * 1.15, 0, 0.09), m["dark_wood"]) for side in (-1, 1)]
    built += [box("beam", (2.9, 0.24, 0.24), (0, 0, 2.75), m["red_cloth"]), *(bar("horn", (side * 1.4, 0, 2.75), (side * 1.68, 0, 3.15), 0.1, m["gold"], 6, 0.02) for side in (-1, 1))]
    built += [placed(lathe("gong", [(0.0, 0.16), (0.22, 0.13), (0.3, 0.06), (0.76, 0.06), (0.85, 0.0), (0.0, 0.0)], m["bronze"], 14), (0, 0.02, 1.5), (90, 0, 0)), ring("rim", 0.84, 0.09, (0, 0.0, 1.5), m["gold"], (90, 0, 0), 14), ring("inner", 0.5, 0.05, (0, -0.07, 1.5), m["gold"], (90, 0, 0), 12)]
    built += [bar("rope", (side * 0.55, 0, 2.68), (side * 0.5, 0, 2.18), 0.035, m["rope"], 4) for side in (-1, 1)]
    return built + [bar("mallet", (1.0, -0.42, 0.1), (0.72, -0.3, 1.0), 0.045, m["wood"], 5), rugged("head", (0.34, 0.34, 0.34), (0.7, -0.3, 1.08), m["linen"], seed=2, roughness=0.06)] + skull((0, 0, 2.87), 0.44, m)


def skull_abacus(m) -> list:
    """The scoreboard: two rows of skulls on rods, red for one side, white for the other."""
    built = [bar("post", (side * 1.35, 0, 0), (side * 1.35, 0, 2.75), 0.1, m["dark_wood"], 6) for side in (-1, 1)] + [box("beam", (3.1, 0.2, 0.18), (0, 0, z), m["dark_wood"]) for z in (0.75, 2.75)] + [box("board", (2.7, 0.08, 1.85), (0, 0.16, 1.75), m["timber"])]
    for row, (z, name, left) in enumerate(((2.05, "bone", 5), (1.1, "blood", 2))):
        built.append(bar("rod", (-1.35, -0.05, z + 0.2), (1.35, -0.05, z + 0.2), 0.035, m["iron"], 5))
        for index in range(7):
            x = -1.12 + index * 0.32 if index < left else 1.12 - (6 - index) * 0.32
            built += skull((x, -0.05, z), 0.36, m, mat=name)
    return built + [box("foot", (0.24, 0.9, 0.16), (side * 1.35, 0, 0.08), m["dark_wood"]) for side in (-1, 1)] + [bar("horn", (side * 1.45, 0, 2.8), (side * 1.7, 0, 3.2), 0.08, m["old_bone"], 6, 0.01) for side in (-1, 1)]


def lords_box(m) -> list:
    """The lord's box: a covered chair above the sand, red curtains, a rail, and two thumbs carved in it, both down."""
    built = [tapered("base", (2.5, 2.1), (2.2, 1.9), 1.5, (0, 0, 0), m["sandstone"]), box("floor", (2.5, 2.1, 0.14), (0, 0, 1.55), m["dis_brick"])]
    built += [bar("post", (sx * 1.1, sy * 0.9, 1.6), (sx * 1.1, sy * 0.9, 3.5), 0.08, m["gold"], 6) for sx in (-1, 1) for sy in (-1, 1)] + [tapered("canopy", (2.7, 2.3), (0.3, 0.3), 0.85, (0, 0, 3.5), m["red_cloth"]), box("valance", (2.72, 2.32, 0.28), (0, 0, 3.45), m["blood"]), rugged("knob", (0.26, 0.26, 0.3), (0, 0, 4.42), m["gold"], seed=2, roughness=0.03)]
    built += [tapered("curtain", (0.3, 0.2), (0.65, 0.22), 1.6, (side * 0.92, -0.86, 1.75), m["red_cloth"]) for side in (-1, 1)] + [box("rail", (2.3, 0.12, 0.12), (0, -0.98, 2.15), m["gold"]), box("front", (2.2, 0.08, 0.5), (0, -0.96, 1.85), m["dis_brick"])]
    built += [box("chair", (0.75, 0.6, 0.5), (0, 0.15, 1.85), m["dark_wood"]), tapered("back", (0.75, 0.14), (0.5, 0.12), 1.35, (0, 0.45, 1.85), m["dark_wood"]), box("cushion", (0.62, 0.5, 0.12), (0, 0.12, 2.15), m["blood"])] + skull((0, 0.38, 3.0), 0.36, m, horns=True)
    for side in (-1, 1):
        built += [box("fist", (0.36, 0.1, 0.26), (side * 0.55, -1.02, 0.95), m["marble"]), box("thumb", (0.12, 0.1, 0.34), (side * 0.48, -1.04, 0.72), m["marble"])]
    return built + [box("back curtain", (2.1, 0.08, 1.8), (0, 0.92, 2.5), m["blood"])]


SHAPES = {shape.__name__: shape for shape in (skull_stand, arena_gate, champion_statue, trophy_post, straw_dummy, death_gong, skull_abacus, lords_box)}
