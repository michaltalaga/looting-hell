"""The devil's fair: games nobody wins, with the sinners' souls for prizes."""
import math

from solids import bar, box, disc, lathe, placed, prism, ring, rugged, skull, tapered


def puppet_booth(m) -> list:
    """A striped puppet booth taller than a man, two puppets hanged on its little stage."""
    built = [box("body", (1.5, 1.1, 1.45), (0, 0, 0.73), m["red_cloth"]), box("sill", (1.75, 1.3, 0.12), (0, -0.05, 1.48), m["wood"]), box("back", (1.5, 0.1, 1.3), (0, 0.5, 2.15), m["dis_roof"])]
    built += [box("stripe", (0.2, 1.12, 1.4), (x, 0, 0.72), m["linen"]) for x in (-0.5, 0.0, 0.5)] + [box("stripe", (0.2, 0.04, 1.4), (x, -0.56, 0.72), m["linen"]) for x in (-0.5, 0.0, 0.5)]
    built += [box("post", (0.12, 1.1, 1.3), (side * 0.72, 0, 2.15), m["dark_wood"]) for side in (-1, 1)] + [prism("roof", 1.9, 1.4, 0.7, 2.78, m["red_cloth"]), box("valance", (1.6, 0.08, 0.28), (0, -0.58, 2.68), m["gold"])]
    for x, name in ((-0.32, "leaves"), (0.32, "sulphur")):
        built += [bar("string", (x, -0.2, 2.7), (x, -0.2, 2.3), 0.025, m["rope"], 4), rugged("head", (0.24, 0.22, 0.26), (x, -0.22, 2.2), m["pale_flesh"], seed=3, roughness=0.05), tapered("coat", (0.34, 0.2), (0.16, 0.14), 0.42, (x, -0.2, 1.68), m[name]), *(box("eye", (0.05, 0.04, 0.05), (x + side * 0.06, -0.34, 2.22), m["pitch"]) for side in (-1, 1))]
    return built + [rugged("ball", (0.2, 0.2, 0.2), (side * 0.95, 0, 2.8), m["gold"], seed=2, roughness=0.02) for side in (-1, 1)]


def wheel_of_fate(m) -> list:
    """A wheel of fortune twice a man's height; every field on it is a different way to lose."""
    built = [bar("leg", (side * 0.95, 0.45, 0.0), (0, 0.2, 2.0), 0.11, m["timber"], 5) for side in (-1, 1)] + [box("foot", (2.3, 0.3, 0.16), (0, 0.45, 0.08), m["dark_wood"]), placed(disc("board", 1.35, 0.14, (0, 0, 0), m["dark_wood"], 16), (0, 0, 1.95), (0, 90, 90)), ring("rim", 1.33, 0.16, (0, -0.02, 1.95), m["gold"], (90, 0, 0), 16)]
    names = ("blood", "bone", "pitch", "gold", "blood", "bone", "pitch", "leaves")
    for index, name in enumerate(names):
        a = math.radians(index * 45 + 22.5)
        built += [placed(tapered("field", (0.26, 0.08), (0.92, 0.08), 0.95, (0, 0, 0), m[name]), (0.28 * math.sin(a), -0.1, 1.95 + 0.28 * math.cos(a)), (0, math.degrees(a), 0))]
    built += [placed(lathe("hub", [(0.24, 0.0), (0.2, 0.14), (0.0, 0.18)], m["gold"], 9), (0, -0.12, 1.95), (90, 0, 0)), box("pointer", (0.14, 0.12, 0.5), (0, -0.2, 3.42), m["rust"])]
    return built + [bar("peg", (1.33 * math.sin(math.radians(a)), -0.05, 1.95 + 1.33 * math.cos(math.radians(a))), (1.33 * math.sin(math.radians(a)), -0.26, 1.95 + 1.33 * math.cos(math.radians(a))), 0.05, m["iron"], 5) for a in range(0, 360, 45)] + skull((0, 0.05, 3.42), 0.5, m, horns=True)


def bone_dice(m) -> list:
    """Two dice of bone as big as barrels, lying as they fell: six and six and nothing won."""
    built = []
    for at, size, turn, faces in (((-0.6, 0.1, 0.55), 1.1, (0, 0, 18), ((6, "front"), (5, "top"))), ((0.75, -0.25, 0.5), 1.0, (0, 0, -24), ((3, "front"), (6, "top")))):
        built.append(box("die", (size,) * 3, at, m["bone"], turn))
        spots = {3: ((-1, -1), (0, 0), (1, 1)), 5: ((-1, -1), (-1, 1), (0, 0), (1, -1), (1, 1)), 6: ((-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1))}
        a = math.radians(turn[2])
        for count, face in faces:
            for u, v in spots[count]:
                local = (u * size * 0.27, -size * 0.5, v * size * 0.27) if face == "front" else (u * size * 0.27, v * size * 0.27, size * 0.5)
                where = (at[0] + local[0] * math.cos(a) - local[1] * math.sin(a), at[1] + local[0] * math.sin(a) + local[1] * math.cos(a), at[2] + local[2])
                built.append(box("spot", (size * 0.17, 0.05, size * 0.17) if face == "front" else (size * 0.17, size * 0.17, 0.05), where, m["blood"], turn))
    return built


def house_of_cards(m) -> list:
    """A house of cards twice as tall as a man, not one of them an ace."""
    built = []
    for level, count in enumerate((3, 2, 1)):
        z = level * 1.02
        for index in range(count):
            x = (index - (count - 1) / 2) * 0.86
            built += [box("card", (0.06, 0.72, 1.05), (x + side * 0.2, 0, z + 0.5), m["wax"], (0, side * -22, 0)) for side in (-1, 1)]
            built += [box("mark", (0.03, 0.3, 0.3), (x + side * 0.235, 0, z + 0.52), m["blood" if (index + level) % 2 else "pitch"], (45, side * -22, 0)) for side in (-1, 1)]
            built += [box("edge", (0.08, 0.05, 1.05), (x + side * 0.2, -0.37, z + 0.5), m["red_cloth"], (0, side * -22, 0)) for side in (-1, 1)]
        if count > 1:
            built.append(box("floor", ((count - 1) * 0.86 + 0.3, 0.74, 0.05), (0, 0, z + 1.0), m["wax"]))
    return built


def war_drum(m) -> list:
    """A drum as tall as a man, skin stretched over a red barrel, two thigh bones for sticks."""
    built = [bar("leg", (sx * 0.85, sy * 0.45, 0.0), (sx * 0.5, sy * 0.2, 0.9), 0.08, m["timber"], 5) for sx in (-1, 1) for sy in (-1, 1)]
    built += [placed(lathe("barrel", [(0.72, -0.5), (0.86, -0.2), (0.86, 0.2), (0.72, 0.5), (0.0, 0.5)], m["red_cloth"], 14), (0, 0, 1.25), (90, 0, 0)), placed(lathe("skin", [(0.0, 0.52), (0.72, 0.5)], m["bone"], 14), (0, 0, 1.25), (90, 0, 0)), ring("hoop", 0.74, 0.12, (0, -0.48, 1.25), m["gold"], (90, 0, 0), 14)]
    built += [bar("cord", (0.8 * math.cos(math.radians(a)), -0.46, 1.25 + 0.8 * math.sin(math.radians(a))), (0.84 * math.cos(math.radians(a + 18)), 0.3, 1.25 + 0.84 * math.sin(math.radians(a + 18))), 0.03, m["rope"], 4) for a in range(0, 360, 36)]
    built += [box("sign", (0.12, 0.04, 0.6), (0, -0.55, 1.25), m["blood"]), box("sign", (0.5, 0.04, 0.12), (0, -0.55, 1.1), m["blood"])]
    for side in (-1, 1):
        built += [bar("stick", (side * 0.95, -0.55, 0.05), (side * 0.7, -0.5, 1.0), 0.05, m["old_bone"], 5), rugged("knob", (0.2, 0.2, 0.18), (side * 0.69, -0.5, 1.04), m["old_bone"], seed=4, roughness=0.08)]
    return built


def beast_wagon(m) -> list:
    """A travelling cage on wheels with a gilded roof, its door open: room for a beast or a man."""
    built = [box("floor", (3.0, 1.6, 0.2), (0, 0, 0.75), m["dark_wood"]), box("roof", (3.2, 1.8, 0.16), (0, 0, 2.75), m["red_cloth"]), tapered("roof", (3.0, 1.6), (2.2, 0.6), 0.36, (0, 0, 2.82), m["red_cloth"]), box("trim", (3.25, 1.85, 0.12), (0, 0, 2.62), m["gold"]), box("trim", (3.05, 1.65, 0.12), (0, 0, 0.9), m["gold"])]
    built += [placed(disc("wheel", 0.52, 0.14, (0, 0, 0), m["wood"], 12), (sx * 0.95, sy * 0.88, 0.52), (0, 90, 90)) for sx in (-1, 1) for sy in (-1, 1)] + [ring("tyre", 0.5, 0.1, (sx * 0.95, sy * 0.92, 0.52), m["iron"], (90, 0, 0), 12) for sx in (-1, 1) for sy in (-1, 1)]
    built += [box("bar", (0.07, 0.07, 1.75), (-1.4 + index * 0.35, side * 0.74, 1.75), m["iron"]) for index in range(9) for side in (-1, 1) if not (side == -1 and index in (5, 6, 7))]
    built += [box("bar", (0.07, 0.07, 1.75), (side * 1.42, y, 1.75), m["iron"]) for y in (-0.37, 0.0, 0.37) for side in (-1, 1)] + [box("corner", (0.14, 0.14, 1.8), (sx * 1.42, sy * 0.74, 1.75), m["gold"]) for sx in (-1, 1) for sy in (-1, 1)]
    built += [box("door", (0.07, 0.07, 1.6), (1.36 + 0.16 * index, -0.86 - 0.3 * index, 1.7), m["iron"]) for index in range(4)] + [box("door", (0.09, 1.05, 0.09), (1.6, -1.3, z), m["rust"], (0, 0, 28)) for z in (0.95, 2.45)]
    return built + [box("straw", (2.4, 1.1, 0.12), (-0.1, 0, 0.9), m["thatch"]), bar("shaft", (-1.5, 0, 0.7), (-2.4, 0, 0.25), 0.07, m["timber"], 5)]


def knife_board(m) -> list:
    """A knife thrower's board with the outline of a man in knives, straps hanging open for the next one."""
    built = [placed(disc("board", 1.15, 0.14, (0, 0, 0), m["wood"], 16), (0, 0, 1.4), (0, 90, 90)), ring("rim", 1.12, 0.14, (0, 0, 1.4), m["red_cloth"], (90, 0, 0), 16), *(bar("leg", (side * 0.9, 0.55, 0.0), (side * 0.45, 0.1, 1.5), 0.08, m["timber"], 5) for side in (-1, 1)), box("foot", (2.0, 0.24, 0.14), (0, 0.55, 0.07), m["dark_wood"])]
    built += [box("shape", (0.5, 0.05, 0.75), (0, -0.09, 1.38), m["bone"]), box("shape", (0.3, 0.05, 0.32), (0, -0.09, 1.94), m["bone"]), *(box("shape", (0.7, 0.05, 0.16), (side * 0.5, -0.09, 1.66), m["bone"], (0, side * -24, 0)) for side in (-1, 1)), *(box("shape", (0.18, 0.05, 0.65), (side * 0.2, -0.09, 0.76), m["bone"], (0, side * -14, 0)) for side in (-1, 1))]
    for x, z in ((-0.32, 2.1), (0.34, 2.05), (-0.45, 1.3), (0.46, 1.36), (0.0, 0.62), (-0.62, 0.85), (0.1, 1.5)):
        built += [bar("knife", (x, -0.05, z), (x, -0.34, z + 0.03), 0.045, m["iron"], 4), bar("grip", (x, -0.3, z + 0.03), (x, -0.55, z + 0.05), 0.055, m["dark_wood"], 5)]
    return built + [box("stain", (0.3, 0.04, 0.36), (0.12, -0.1, 1.36), m["blood"]), *(box("strap", (0.2, 0.1, 0.09), (side * 0.78, -0.13, 1.82), m["bark"]) for side in (-1, 1))]


def swing_boat(m) -> list:
    """A swing in the shape of a dragon boat in its frame, spikes under it where the ground should be."""
    built = [bar("leg", (sx * 1.7, sy * 0.95, 0.0), (sx * 1.2, 0, 3.2), 0.12, m["timber"], 5) for sx in (-1, 1) for sy in (-1, 1)] + [box("beam", (2.9, 0.24, 0.24), (0, 0, 3.24), m["dark_wood"])]
    built += [bar("hanger", (x, y, 3.2), (x * 1.3, y, 1.45), 0.05, m["iron"], 5) for x in (-0.6, 0.6) for y in (-0.3, 0.3)]
    built += [tapered("hull", (1.5, 0.5), (2.2, 0.95), 0.55, (0, 0, 0.95), m["red_cloth"]), box("rail", (2.3, 1.0, 0.1), (0, 0, 1.5), m["gold"]), box("bench", (0.3, 0.8, 0.1), (-0.5, 0, 1.4), m["wood"]), box("bench", (0.3, 0.8, 0.1), (0.5, 0, 1.4), m["wood"])]
    built += [bar("neck", (1.05, 0, 1.4), (1.45, 0, 2.05), 0.15, m["red_cloth"], 6, 0.11), tapered("snout", (0.24, 0.24), (0.36, 0.3), 0.55, (1.85, 0, 1.98), m["red_cloth"], (0, -80, 0)), bar("horn", (1.4, 0, 2.15), (1.15, 0, 2.5), 0.06, m["gold"], 5, 0.01), box("eye", (0.08, 0.34, 0.08), (1.5, 0, 2.16), m["sulphur"]), bar("tail", (-1.05, 0, 1.4), (-1.55, 0, 2.1), 0.12, m["red_cloth"], 6, 0.03)]
    return built + [box("bed", (2.2, 1.2, 0.08), (0, 0, 0.04), m["dark_wood"])] + [bar("spike", (-0.9 + index * 0.45, y, 0.05), (-0.9 + index * 0.45, y, 0.62), 0.07, m["iron"], 4, 0.005) for index in range(5) for y in (-0.35, 0.35)]


SHAPES = {
    "puppet_booth": puppet_booth,
    "wheel_of_fate": wheel_of_fate,
    "bone_dice": bone_dice,
    "house_of_cards": house_of_cards,
    "war_drum": war_drum,
    "beast_wagon": beast_wagon,
    "knife_board": knife_board,
    "swing_boat": swing_boat,
}
