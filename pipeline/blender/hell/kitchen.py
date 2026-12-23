"""Hell's kitchen, where cooks do to sinners what sinners did to geese."""
import math

from solids import bar, box, chain, column, lathe, placed, ring, rugged, skull


def spit(m) -> list:
    """A spit over a bed of coals, long enough to roast a sinner on; the crank at one end."""
    built = [box("bed", (2.0, 0.8, 0.2), (0, 0, 0.1), m["cave_stone"]), box("coals", (1.8, 0.62, 0.08), (0, 0, 0.23), m["flame"]), bar("spit", (-1.45, 0, 1.2), (1.35, 0, 1.2), 0.055, m["iron"]), bar("point", (-1.45, 0, 1.2), (-1.7, 0, 1.2), 0.055, m["blood"], 6, 0.0)]
    for side in (-1, 1):
        built += [bar("leg", (side * 1.22, lean * 0.4, 0.0), (side * 1.18, lean * -0.08, 1.38), 0.065, m["rust"]) for lean in (-1, 1)]
    built += [box("crank", (0.08, 0.08, 0.44), (1.36, 0, 1.38), m["iron"]), bar("handle", (1.36, 0, 1.58), (1.62, 0, 1.58), 0.055, m["wood"])]
    built += [rugged("coal", (0.24, 0.2, 0.18), (-0.75 + step * 0.3, 0.16 * (-1) ** step, 0.27), m["charred"], seed=step) for step in range(6)]
    return built


def frying_pan(m) -> list:
    """A pan the size of a cart on a brick hearth, sinners' grease in it, its handle sticking out for two cooks."""
    built = [
        *(column("brick", (0.6 * math.cos(math.radians(turn)), 0.6 * math.sin(math.radians(turn)), 0), 0.26, 0.55, m["dis_brick"], 4, turn + 45) for turn in (45, 135, 225, 315)),
        lathe("coals", [(0.0, 0.0), (0.7, 0.0), (0.4, 0.16), (0.0, 0.22)], m["flame"], 10),
        lathe("pan", [(0.0, 0.56), (0.95, 0.56), (1.12, 0.9), (1.02, 0.92), (0.9, 0.68), (0.0, 0.68)], m["iron"], 18),
        lathe("grease", [(0.0, 0.72), (0.93, 0.72), (0.0, 0.74)], m["sulphur"], 18),
        bar("handle", (0.75, -0.75, 0.8), (1.75, -1.75, 1.05), 0.1, m["rust"], 6, 0.12),
        rugged("egg white", (0.72, 0.6, 0.08), (-0.2, 0.15, 0.76), m["wax"], seed=5, roughness=0.12),
        rugged("yolk", (0.26, 0.26, 0.16), (-0.2, 0.15, 0.8), m["flame"], seed=5, roughness=0.02),
    ]
    return built + [box("sausage", (0.42, 0.14, 0.14), (0.35, -0.3, 0.8), m["flesh"], (0, 0, 40)), box("sausage", (0.42, 0.14, 0.14), (0.45, -0.02, 0.8), m["flesh"], (0, 0, 60))]


def meat_rack(m) -> list:
    """A butcher's rail with hooks: hams, ribs and strings of sausage of a kind best not asked about."""
    built = [*(bar("leg", (side * 1.15, y, 0.0), (side * 1.1, 0, 2.1), 0.065, m["timber"]) for side in (-1, 1) for y in (-0.4, 0.4)), bar("rail", (-1.25, 0, 2.1), (1.25, 0, 2.1), 0.07, m["iron"])]
    for x in (-0.82, -0.3, 0.26, 0.8):
        built += chain("hook", (x, 0, 2.1), (x, 0, 1.78), m["rust"], 0.12)
    built += [
        placed(lathe("ham", [(0.0, 0.0), (0.2, 0.08), (0.24, 0.3), (0.12, 0.62), (0.05, 0.74), (0.0, 0.8)], m["flesh"], 9), (-0.82, 0, 1.02)),
        placed(lathe("bone", [(0.0, 0.0), (0.05, 0.0), (0.05, 0.14), (0.0, 0.14)], m["bone"], 6), (-0.82, 0, 1.74)),
        box("side", (0.4, 0.16, 0.95), (-0.3, 0, 1.3), m["flesh"]),
        *(box("rib", (0.44, 0.19, 0.055), (-0.3, 0, 1.0 + step * 0.17), m["bone"]) for step in range(4)),
        *(rugged("sausage", (0.16, 0.16, 0.26), (0.26 + 0.05 * (-1) ** step, 0, 1.64 - step * 0.22), m["pale_flesh"], seed=step, roughness=0.04) for step in range(5)),
        placed(lathe("leg", [(0.0, 0.0), (0.09, 0.02), (0.07, 0.3), (0.13, 0.62), (0.15, 0.8), (0.0, 0.86)], m["pale_flesh"], 8), (0.8, 0, 0.92)),
        box("foot", (0.13, 0.3, 0.1), (0.8, -0.08, 0.92), m["pale_flesh"]),
        lathe("bucket", [(0.0, 0.0), (0.2, 0.0), (0.26, 0.34), (0.0, 0.32)], m["dark_wood"], 9),
        lathe("blood", [(0.0, 0.33), (0.23, 0.33), (0.0, 0.35)], m["blood"], 9),
    ]
    built[-1].location = built[-2].location = (-0.3, 0, 0)
    return built


def butcher_table(m) -> list:
    """A heavy table with a cleaver standing in it and work half done."""
    return [
        box("top", (1.9, 1.0, 0.18), (0, 0, 0.85), m["wood"]),
        *(box("leg", (0.2, 0.2, 0.78), (x, y, 0.39), m["dark_wood"]) for x in (-0.76, 0.76) for y in (-0.34, 0.34)),
        box("stain", (0.95, 0.66, 0.03), (-0.2, -0.02, 0.95), m["blood"]),
        box("drip", (0.2, 0.03, 0.4), (-0.35, -0.51, 0.76), m["blood"]),
        box("cleaver", (0.42, 0.06, 0.3), (0.55, 0.05, 1.1), m["iron"], (0, -12, 20)),
        bar("handle", (0.74, 0.12, 1.16), (1.02, 0.22, 1.28), 0.045, m["dark_wood"]),
        rugged("joint", (0.5, 0.36, 0.3), (-0.45, 0.08, 1.06), m["flesh"], seed=3, roughness=0.1),
        bar("bone", (-0.3, 0.05, 1.08), (0.0, -0.08, 1.12), 0.05, m["bone"]),
        *skull((-0.72, 0.3, 0.94), 0.3, m, turn=20),
    ]


def blood_barrel(m) -> list:
    """An open barrel of blood, its staves stained where it was filled."""
    profile = [(0.0, 0.0), (0.27, 0.0), (0.32, 0.45), (0.28, 0.9), (0.23, 0.9), (0.23, 0.8), (0.0, 0.8)]
    return [lathe("staves", profile, m["dark_wood"], SIDES), lathe("blood", [(0.0, 0.82), (0.25, 0.82), (0.0, 0.84)], m["blood"], SIDES), *(ring("band", r, 0.06, (0, 0, z), m["rust"], segments=SIDES) for r, z in ((0.29, 0.14), (0.315, 0.45), (0.295, 0.76))), box("run", (0.12, 0.05, 0.42), (0.04, -0.3, 0.68), m["blood"])]


# Sides of a barrel or a pot.
SIDES = 12


def oil_vat(m) -> list:
    """A vat of boiling pitch on legs over coals, a ladle in it."""
    return [
        lathe("vat", [(0.0, 0.4), (0.62, 0.42), (0.68, 1.1), (0.58, 1.12), (0.58, 0.98), (0.0, 0.98)], m["rust"], SIDES),
        lathe("pitch", [(0.0, 1.0), (0.6, 1.0), (0.0, 1.02)], m["pitch"], SIDES),
        *(rugged("bubble", (0.18, 0.18, 0.12), at, m["pitch"], seed=3, roughness=0.04) for at in ((0.2, 0.15, 1.02), (-0.24, -0.1, 1.02))),
        *(bar("leg", (0.62 * math.cos(math.radians(turn)), 0.62 * math.sin(math.radians(turn)), 0.0), (0.5 * math.cos(math.radians(turn)), 0.5 * math.sin(math.radians(turn)), 0.6), 0.07, m["iron"]) for turn in (45, 135, 225, 315)),
        lathe("coals", [(0.0, 0.0), (0.5, 0.0), (0.3, 0.16), (0.0, 0.2)], m["flame"], 9),
        bar("ladle", (0.15, 0.1, 1.0), (0.75, 0.55, 1.75), 0.045, m["wood"]),
    ]


def bread_oven(m) -> list:
    """A domed oven, its mouth aglow, bones stacked beside it for fuel."""
    return [
        box("base", (2.1, 1.9, 0.55), (0, 0, 0.28), m["cave_stone"]),
        lathe("dome", [(0.95, 0.5), (0.92, 1.0), (0.66, 1.5), (0.0, 1.75)], m["dis_brick"], 12),
        box("surround", (0.9, 0.5, 0.85), (0, -0.78, 0.92), m["cave_stone"]),
        box("mouth", (0.6, 0.08, 0.55), (0, -1.05, 0.88), m["flame"]),
        box("chimney", (0.42, 0.42, 1.3), (0.2, 0.45, 1.95), m["dis_brick"]),
        box("shelf", (1.1, 0.4, 0.1), (0, -1.1, 0.5), m["iron"]),
        *(bar("bone", (-0.98, -0.9 + step * 0.16, 0.66 + 0.1 * (step % 2)), (-0.98 + 0.02, 0.1 + step * 0.05, 0.66 + 0.1 * (step % 2)), 0.055, m["bone"], 5) for step in range(4)),
    ]


SHAPES = {
    "spit": spit,
    "frying_pan": frying_pan,
    "meat_rack": meat_rack,
    "butcher_table": butcher_table,
    "blood_barrel": blood_barrel,
    "oil_vat": oil_vat,
    "bread_oven": bread_oven,
}
