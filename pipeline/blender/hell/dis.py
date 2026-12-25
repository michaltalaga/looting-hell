"""The city of Dis: iron-red brick, black slate, red windows, and the offices Hell runs its souls through."""
import math

from solids import bar, box, chain, lathe, prism, ring, skull, tapered


def arch(m, width: float, height: float, y: float, inside: str, x: float = 0, base: float = 0.0) -> list:
    """A pointed window or doorway in a wall facing -Y at `y`: its frame and what shows in it."""
    return [box("opening", (width, 0.1, height * 0.7), (x, y, base + height * 0.35), m[inside]), pointed(m[inside], width, height * 0.3, x, y, base + height * 0.7, 0.1), box("sill", (width + 0.24, 0.22, 0.12), (x, y - 0.03, base - 0.04), m["cave_stone"]), *(box("jamb", (0.12, 0.18, height * 0.72), (x + side * (width / 2 + 0.05), y - 0.02, base + height * 0.35), m["cave_stone"]) for side in (-1, 1))]


def pointed(mat, width: float, height: float, x: float, y: float, z: float, depth: float):
    """A gable-shaped piece standing in the wall's plane."""
    piece = prism("point", depth, width, height, 0.0, mat)
    piece.location, piece.rotation_euler = (x, y, z), (0, 0, math.radians(90))
    return piece


def spike(m, at: tuple, tall: float, radius: float = 0.09, mat: str = "iron"):
    return bar("spike", at, (at[0], at[1], at[2] + tall), radius, m[mat], 4, 0.0)


def dis_house(m) -> list:
    """A narrow leaning-gabled house of iron-red brick, red light in pointed windows, spikes along the ridge."""
    built = [
        box("footing", (4.3, 3.7, 0.5), (0, 0, 0.25), m["cave_stone"]),
        box("walls", (4.0, 3.4, 3.4), (0, 0, 1.95), m["dis_brick"]),
        tapered("jetty", (4.3, 3.8), (4.3, 3.8), 0.28, (0, 0, 2.0), m["timber"]),
        prism("gable", 3.98, 3.4, 2.7, 3.6, m["dis_brick"]),
        *(box("slates", (4.7, 3.55, 0.24), (0, side * 1.02, 4.82), m["dis_roof"], (-side * 58, 0, 0)) for side in (-1, 1)),
        *arch(m, 0.95, 2.0, -1.74, "pitch", x=0.0, base=0.42),
        *(part for x in (-1.3, 1.3) for part in arch(m, 0.6, 1.0, -1.74, "red_window", x=x, base=0.95)),
        *(part for x in (-1.1, 1.1) for part in arch(m, 0.62, 1.05, -1.74, "red_window", x=x, base=2.45)),
        box("chimney", (0.6, 0.6, 2.6), (1.35, 0.7, 5.3), m["dis_brick"]),
        box("chimney cap", (0.76, 0.76, 0.16), (1.35, 0.7, 6.6), m["cave_stone"]),
        box("smoulder", (0.4, 0.4, 0.06), (1.35, 0.7, 6.7), m["flame"]),
    ]
    built += [spike(m, (x, 0, 6.15), 0.62) for x in (-2.0, -1.2, -0.4, 0.4)]
    for side in (-1, 1):
        built += [box("window", (0.1, 0.55, 0.8), (side * 2.02, 0.2, 2.9), m["red_window"]), box("window bar", (0.14, 0.08, 0.86), (side * 2.02, 0.2, 2.9), m["iron"]), pointed(m["cave_stone"], 0.1, 0.1, side * 2.0, 0.2, 3.35, 0.2)]
    return built + skull((0, -1.86, 2.02), 0.42, m)


def dis_tower(m) -> list:
    """A round watch tower with a crown of battlements and a burning beacon on top."""
    built = [
        lathe("foot", [(0.0, 0.0), (1.75, 0.0), (1.6, 0.9), (0.0, 0.9)], m["cave_stone"], 12),
        lathe("shaft", [(1.5, 0.8), (1.32, 5.4), (0.0, 5.4)], m["dis_brick"], 12),
        lathe("crown", [(1.3, 5.1), (1.68, 5.6), (1.68, 6.05), (1.35, 6.05), (0.0, 6.0)], m["cave_stone"], 12),
        ring("band", 1.44, 0.16, (0, 0, 2.9), m["cave_stone"], segments=12),
        lathe("bowl", [(0.0, 6.3), (0.5, 6.4), (0.62, 6.75), (0.5, 6.75), (0.0, 6.6)], m["iron"], 10),
        lathe("beacon", [(0.0, 6.6), (0.52, 6.7), (0.0, 6.9)], m["flame"], 10),
        box("stand", (0.24, 0.24, 0.6), (0, 0, 6.15), m["iron"]),
        *arch(m, 0.9, 1.9, -1.5, "pitch", base=0.3),
    ]
    for step in range(8):
        a = math.tau * (step + 0.5) / 8
        built.append(box("merlon", (0.4, 0.62, 0.55), (1.52 * math.cos(a), 1.52 * math.sin(a), 6.3), m["dis_brick"], (0, 0, math.degrees(a))))
    for turn, z in ((-90, 3.7), (-150, 2.0), (-30, 2.2), (30, 3.9), (150, 3.7), (90, 2.6)):
        a = math.radians(turn)
        built += [box("slit", (0.5, 0.3, 0.85), (1.32 * math.cos(a), 1.32 * math.sin(a), z), m["red_window"], (0, 0, turn)), box("lintel", (0.6, 0.5, 0.14), (1.33 * math.cos(a), 1.33 * math.sin(a), z + 0.46), m["cave_stone"], (0, 0, turn))]
    return built


def dis_gate(m) -> list:
    """The way in, all hope to be left at it: two squat towers, a pointed arch between, its portcullis half down."""
    built = []
    for side in (-1, 1):
        x = side * 1.95
        built += [box("tower", (1.2, 1.4, 4.0), (x, 0, 2.0), m["dis_brick"]), box("foot", (1.4, 1.6, 0.6), (x, 0, 0.3), m["cave_stone"]), box("cap", (1.45, 1.65, 0.28), (x, 0, 4.1), m["cave_stone"]), tapered("spire", (1.3, 1.5), (0.1, 0.1), 1.3, (x, 0, 4.2), m["dis_roof"]), box("slit", (0.26, 0.12, 0.8), (x, -0.7, 2.7), m["red_window"]), *skull((x, -0.86, 1.15), 0.5, m, horns=True)]
    built += [
        box("wall", (2.9, 0.9, 1.1), (0, 0, 3.55), m["dis_brick"]),
        box("coping", (2.9, 1.1, 0.2), (0, 0, 4.15), m["cave_stone"]),
        *(box("haunch", (0.95, 0.88, 0.5), (side * 0.98, 0, 2.92), m["dis_brick"], (0, side * 42, 0)) for side in (-1, 1)),
        *(box("bar", (0.09, 0.09, 1.6), (x, 0, 2.5), m["iron"]) for x in (-1.0, -0.6, -0.2, 0.2, 0.6, 1.0)),
        *(bar("tooth", (x, 0, 1.72), (x, 0, 1.4), 0.08, m["rust"], 4, 0.0) for x in (-1.0, -0.6, -0.2, 0.2, 0.6, 1.0)),
        *(box("bar", (2.5, 0.09, 0.09), (0, 0, z), m["iron"]) for z in (1.95, 2.45)),
        *(spike(m, (x, 0, 4.2), 0.6) for x in (-0.9, -0.3, 0.3, 0.9)),
        box("sign", (1.7, 0.1, 0.42), (0, -0.52, 3.6), m["bronze"]),
    ]
    return built


def skull_lamp(m) -> list:
    """A street lamp: a horned skull on an iron post, a soul burning green in it."""
    return [
        lathe("post", [(0.2, 0.0), (0.14, 0.14), (0.08, 0.3), (0.06, 2.1), (0.0, 2.1)], m["iron"], 8),
        ring("collar", 0.13, 0.08, (0, 0, 1.4), m["rust"], segments=8),
        lathe("dish", [(0.0, 2.06), (0.14, 2.06), (0.3, 2.2), (0.0, 2.2)], m["rust"], 9),
        *skull((0, 0.0, 2.18), 0.52, m, horns=True),
        *(box("glow", (0.14, 0.06, 0.15), (side * 0.09, -0.24, 2.5), m["soul"]) for side in (-1, 1)),
        box("glow", (0.18, 0.06, 0.05), (0, -0.2, 2.25), m["soul"]),
    ]


def toll_booth(m) -> list:
    """Where a soul pays before it goes on: a striped booth, a barrier, and a bowl for the coin."""
    built = [
        box("floor", (1.5, 1.4, 0.16), (-0.75, 0, 0.08), m["cave_stone"]),
        box("booth", (1.25, 1.15, 0.95), (-0.75, 0, 0.62), m["red_cloth"]),
        *(box("stripe", (0.18, 1.17, 0.95), (-0.75 + x, 0, 0.62), m["linen"]) for x in (-0.36, 0.0, 0.36)),
        *(box("post", (0.12, 0.12, 2.2), (-0.75 + x, y, 1.1), m["timber"]) for x in (-0.6, 0.6) for y in (-0.55, 0.55)),
        box("counter", (1.5, 0.45, 0.1), (-0.75, -0.6, 1.12), m["wood"]),
        box("dark", (1.1, 0.95, 0.75), (-0.75, 0.05, 1.55), m["pitch"]),
        tapered("roof", (1.7, 1.6), (0.15, 0.15), 0.75, (-0.75, 0, 2.15), m["dis_roof"]),
        lathe("bowl", [(0.0, 0.0), (0.1, 0.0), (0.18, 0.1), (0.0, 0.08)], m["gold"], 9),
        box("block", (0.36, 0.36, 1.0), (0.2, -0.1, 0.5), m["cave_stone"]),
        bar("barrier", (0.2, -0.1, 0.92), (2.1, -0.1, 0.92), 0.07, m["linen"]),
        *(bar("stripe", (x, -0.1, 0.92), (x + 0.26, -0.1, 0.92), 0.078, m["red_cloth"]) for x in (0.55, 1.05, 1.55)),
        box("rest", (0.14, 0.14, 0.9), (2.0, -0.1, 0.45), m["timber"]),
    ]
    built[7].location = (-0.45, -0.6, 1.16)
    return built + skull((-0.75, 0, 2.82), 0.3, m)


def notice_board(m) -> list:
    """Hell's notices: decrees, a list of names with one torn off, sealed in red wax."""
    built = [*(box("post", (0.14, 0.14, 2.0), (x, 0, 1.0), m["timber"]) for x in (-0.85, 0.85)), box("board", (1.65, 0.1, 1.0), (0, 0, 1.35), m["dark_wood"]), prism("roof", 2.1, 0.55, 0.3, 1.95, m["dis_roof"])]
    sheets = [(-0.5, 1.42, 0.42, 0.62, 3), (0.05, 1.5, 0.4, 0.45, -4), (0.52, 1.36, 0.4, 0.66, 2), (0.04, 1.08, 0.34, 0.26, 6)]
    for x, z, wide, tall, lean in sheets:
        built += [box("sheet", (wide, 0.03, tall), (x, -0.07, z), m["linen"], (0, lean, 0)), *(box("line", (wide * 0.7, 0.03, 0.03), (x, -0.08, z + tall * share), m["timber"], (0, lean, 0)) for share in (0.25, 0.05, -0.15)), box("seal", (0.09, 0.04, 0.09), (x + wide * 0.3, -0.09, z - tall * 0.36), m["blood"])]
    return built


def spiked_wall(m) -> list:
    """A stretch of the city's wall: iron-red brick, a spiked coping, a chain slung along it."""
    built = [box("wall", (4.0, 0.55, 1.75), (0, 0, 0.98), m["dis_brick"]), box("foot", (4.06, 0.75, 0.32), (0, 0, 0.16), m["cave_stone"]), box("coping", (4.06, 0.75, 0.16), (0, 0, 1.92), m["cave_stone"])]
    built += [spike(m, (-1.8 + step * 0.45, 0, 1.98), 0.5) for step in range(9)]
    for x in (-1.35, 0.0, 1.35):
        built += [box("bolt", (0.16, 0.1, 0.16), (x, -0.3, 1.45), m["rust"])]
    for a, b in ((-1.35, 0.0), (0.0, 1.35)):
        middle = (a + b) / 2
        built += chain("chain", (a, -0.34, 1.4), (middle, -0.34, 1.08), m["iron"]) + chain("chain", (middle, -0.34, 1.08), (b, -0.34, 1.4), m["iron"])
    return built


def market_stall(m) -> list:
    """A stall selling what sinners leave: skulls in rows, jars, a striped awning."""
    built = [*(box("post", (0.1, 0.1, tall), (x, y, tall / 2), m["timber"]) for x in (-1.1, 1.1) for y, tall in ((-0.55, 2.0), (0.6, 2.4))), box("table", (2.3, 0.95, 0.1), (0, -0.05, 0.92), m["wood"]), box("cloth", (2.3, 0.06, 0.6), (0, -0.54, 0.65), m["red_cloth"])]
    for step in range(6):
        built.append(box("awning", (0.43, 1.6, 0.07), (-1.08 + step * 0.432, -0.05, 2.2), m["red_cloth" if step % 2 else "linen"], (17, 0, 0)))
        built.append(box("flap", (0.43, 0.05, 0.26), (-1.08 + step * 0.432, -0.8, 1.85), m["red_cloth" if step % 2 else "linen"]))
    for x in (-0.85, -0.45, -0.05):
        built += skull((x, -0.25, 0.97), 0.32, m)
    for x, mat in ((0.4, "soul"), (0.66, "sulphur"), (0.92, "blood")):
        jar = lathe("jar", [(0.0, 0.97), (0.11, 0.97), (0.11, 1.2), (0.06, 1.27), (0.0, 1.27)], m[mat], 8)
        jar.location = (x, -0.25, 0)
        built.append(jar)
    return built + [box("crate", (0.6, 0.5, 0.45), (-0.6, 0.2, 0.23), m["dark_wood"])]


def lava_channel(m) -> list:
    """A gutter of lava between kerbs, to lay end to end, closed at both ends so that it holds its lava wherever the row stops."""
    return [box("bed", (4.0, 1.5, 0.12), (0, 0, 0.06), m["lava"]), *(box("stop", (0.2, 1.5, 0.3), (end * 1.9, 0, 0.15), m["cave_stone"]) for end in (-1, 1)), *(box("kerb", (4.0, 0.3, 0.32), (0, side * 0.9, 0.16), m["cave_stone"]) for side in (-1, 1)), *(box("tie", (0.22, 2.1, 0.12), (x, 0, 0.32), m["iron"]) for x in (-1.5, 0, 1.5))]


SHAPES = {
    "dis_house": dis_house,
    "dis_tower": dis_tower,
    "dis_gate": dis_gate,
    "skull_lamp": skull_lamp,
    "toll_booth": toll_booth,
    "notice_board": notice_board,
    "spiked_wall": spiked_wall,
    "market_stall": market_stall,
    "lava_channel": lava_channel,
}
