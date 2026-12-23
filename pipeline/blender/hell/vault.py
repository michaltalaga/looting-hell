"""Mammon's vaults, and the black jokes left about in them."""

from solids import bar, box, chain, column, disc, lathe, placed, prism, ring, rugged, skull, tapered


def coin_heap(m) -> list:
    """A drift of gold coins, a goblet and a skull in it."""
    built = [rugged("heap", (1.7, 1.4, 0.95), (0, 0, 0.0), m["gold"], seed=17, roughness=0.09), rugged("heap", (1.0, 0.9, 0.7), (-0.6, -0.3, 0.0), m["gold"], seed=18, roughness=0.09), rugged("heap", (0.9, 0.8, 0.6), (0.68, 0.25, 0.0), m["gold"], seed=19, roughness=0.09)]
    goblet = placed(lathe("goblet", [(0.0, 0.0), (0.13, 0.0), (0.04, 0.06), (0.04, 0.2), (0.15, 0.32), (0.16, 0.46), (0.0, 0.42)], m["marble"], 9), (0.42, -0.34, 0.32), (14, 10, 0))
    return [*built, goblet, *skull((-0.32, -0.42, 0.28), 0.34, m, turn=-15, lean=-10)]


def strongbox(m) -> list:
    """An iron-bound chest standing open, so full it can't be shut."""
    return [
        box("chest", (1.3, 0.75, 0.6), (0, 0, 0.32), m["dark_wood"]),
        *(box("band", (0.13, 0.8, 0.64), (x, 0, 0.32), m["iron"]) for x in (-0.55, 0, 0.55)),
        rugged("gold", (1.2, 0.68, 0.42), (0, 0, 0.62), m["gold"], seed=21, roughness=0.07),
        box("lid", (1.34, 0.16, 0.7), (0, 0.5, 0.92), m["dark_wood"], (-16, 0, 0)),
        *(box("band", (0.13, 0.2, 0.74), (x, 0.5, 0.92), m["iron"], (-16, 0, 0)) for x in (-0.55, 0, 0.55)),
        box("lock", (0.24, 0.08, 0.26), (0, -0.4, 0.46), m["bronze"]),
    ]


def vault_pillar(m) -> list:
    """A fat gilded pillar of a counting house."""
    return [box("base", (0.95, 0.95, 0.3), (0, 0, 0.15), m["cave_stone"]), lathe("shaft", [(0.42, 0.3), (0.42, 0.42), (0.32, 0.5), (0.3, 2.9), (0.4, 3.05), (0.0, 3.05)], m["marble"], 12), ring("band", 0.34, 0.12, (0, 0, 1.1), m["gold"], segments=12), ring("band", 0.34, 0.12, (0, 0, 2.3), m["gold"], segments=12), tapered("capital", (0.7, 0.7), (1.05, 1.05), 0.35, (0, 0, 3.0), m["gold"]), box("slab", (1.1, 1.1, 0.16), (0, 0, 3.42), m["cave_stone"])]


def soul_scales(m) -> list:
    """The scales souls are weighed on: a skull in one pan, gold in the other, and the gold heavier."""
    built = [box("base", (0.9, 0.7, 0.2), (0, 0, 0.1), m["cave_stone"]), lathe("post", [(0.12, 0.2), (0.07, 0.4), (0.07, 2.4), (0.0, 2.5)], m["bronze"], 9), bar("beam", (-1.05, 0, 2.55), (1.05, 0, 2.15), 0.065, m["bronze"]), rugged("knob", (0.26, 0.26, 0.26), (0, 0, 2.42), m["gold"], seed=1, roughness=0.02)]
    for x, top, low in ((-1.0, 2.52, 1.25), (1.0, 2.16, 0.85)):
        built += [part for y in (-0.3, 0.3) for part in chain("chain", (x, 0, top), (x, y, low + 0.1), m["iron"], 0.18)]
        built.append(placed(lathe("pan", [(0.0, 0.0), (0.28, 0.04), (0.42, 0.14), (0.0, 0.1)], m["bronze"], 11), (x, 0, low)))
    return built + skull((-1.0, 0.05, 1.36), 0.4, m) + [rugged("gold", (0.7, 0.7, 0.45), (1.0, 0, 0.98), m["gold"], seed=23, roughness=0.08)]


def ledger_desk(m) -> list:
    """The clerk of sins' standing desk: the great book open, a quill, a candle, scrolls to the floor."""
    return [
        box("desk", (1.1, 0.7, 1.05), (0, 0.1, 0.52), m["dark_wood"]),
        box("panel", (0.86, 0.06, 0.7), (0, -0.26, 0.52), m["wood"]),
        box("slope", (1.25, 0.85, 0.1), (0, 0.05, 1.15), m["wood"], (18, 0, 0)),
        *(box("page", (0.42, 0.56, 0.07), (side * 0.22, 0.02, 1.25), m["linen"], (18, side * -6, 0)) for side in (-1, 1)),
        *(box("line", (0.3, 0.03, 0.02), (side * 0.22, 0.12 - step * 0.12, 1.32 - step * 0.037), m["timber"], (18, 0, 0)) for side in (-1, 1) for step in range(3)),
        box("scroll", (0.34, 0.03, 1.1), (0.4, -0.36, 0.62), m["linen"], (4, 0, 0)),
        box("scroll", (0.34, 0.5, 0.03), (0.42, -0.62, 0.03), m["linen"], (0, 0, 8)),
        placed(lathe("candle", [(0.0, 0.0), (0.08, 0.0), (0.06, 0.32), (0.0, 0.32)], m["wax"], 7), (-0.48, 0.38, 1.25)),
        bar("flame", (-0.48, 0.38, 1.57), (-0.48, 0.38, 1.74), 0.045, m["flame"], 5, 0.0),
        bar("quill", (0.46, 0.3, 1.28), (0.56, 0.42, 1.7), 0.04, m["red_cloth"], 4, 0.0),
    ]


def mousetrap(m) -> list:
    """A mousetrap for people, baited with a gold coin as big as a plate."""
    return [
        box("board", (1.5, 2.4, 0.16), (0, 0, 0.08), m["wood"]),
        *(bar("bow", (side * 0.6, 0.1, 0.24), (side * 0.6, 0.98, 0.55), 0.055, m["iron"]) for side in (-1, 1)),
        bar("bow", (-0.62, 0.98, 0.55), (0.62, 0.98, 0.55), 0.055, m["iron"]),
        bar("spring", (-0.62, 0.1, 0.27), (0.62, 0.1, 0.27), 0.12, m["rust"], 8),
        bar("catch", (0.0, 1.05, 0.4), (0.0, -0.4, 0.36), 0.045, m["iron"]),
        box("plate", (0.6, 0.5, 0.05), (0, -0.6, 0.2), m["bronze"], (-6, 0, 0)),
        placed(disc("coin", 0.26, 0.07, (0, 0, 0), m["gold"], 14), (0, -0.62, 0.48), (0, 90, 70)),
        *(box("stain", (0.5, 0.3, 0.02), (x, y, 0.17), m["blood"]) for x, y in ((0.35, -1.0), (-0.3, -0.95))),
    ]


def laundry_line(m) -> list:
    """Washing day in Hell: sinners' shirts and hose pegged out over the smoke."""
    built = [*(box("post", (0.14, 0.14, 2.1), (x, 0, 1.05), m["timber"]) for x in (-1.75, 1.75)), *(box("arm", (0.12, 0.7, 0.1), (x, 0, 2.05), m["timber"]) for x in (-1.75, 1.75)), bar("line", (-1.75, 0, 2.02), (0, 0, 1.9), 0.03, m["rope"], 4), bar("line", (0, 0, 1.9), (1.75, 0, 2.02), 0.03, m["rope"], 4)]
    def shirt(x: float, mat: str) -> list:
        return [box("shirt", (0.5, 0.07, 0.68), (x, 0, 1.52), m[mat]), *(box("sleeve", (0.17, 0.07, 0.5), (x + side * 0.33, 0, 1.6), m[mat], (0, side * -18, 0)) for side in (-1, 1))]
    def hose(x: float, mats: tuple) -> list:
        return [box("waist", (0.42, 0.07, 0.2), (x, 0, 1.78), m[mats[0]]), *(box("leg", (0.18, 0.07, 0.8), (x + side * 0.12, 0, 1.34), m[mat], (0, side * -4, 0)) for side, mat in zip((-1, 1), mats))]
    return built + shirt(-1.15, "linen") + hose(-0.3, ("red_cloth", "sulphur")) + shirt(0.5, "red_cloth") + [box("sheet", (0.62, 0.05, 0.95), (1.25, 0, 1.44), m["linen"]), box("stain", (0.24, 0.07, 0.3), (1.3, 0, 1.4), m["blood"])]


def broken_cart(m) -> list:
    """A tumbril tipped on its side, its load of souls' goods spilt."""
    return [
        box("bed", (1.9, 1.1, 0.1), (0, 0.1, 0.62), m["wood"], (38, 0, 0)),
        box("side", (1.9, 0.08, 0.42), (0, 0.46, 1.08), m["dark_wood"], (38, 0, 0)),
        *(bar("shaft", (0.9, y, z), (2.2, y - 0.1, z - 0.42), 0.055, m["dark_wood"]) for y, z in ((-0.3, 0.42), (0.42, 0.98))),
        placed(disc("wheel", 0.58, 0.12, (0, 0, 0), m["dark_wood"]), (-0.2, 0.72, 0.9), (0, 90, 90)),
        placed(disc("spokes", 0.43, 0.15, (0, 0, 0), m["wood"], 8), (-0.2, 0.72, 0.9), (0, 90, 90)),
        placed(disc("wheel", 0.58, 0.12, (0, 0, 0), m["dark_wood"]), (-0.9, -0.75, 0.08), (0, 0, 0)),
        box("crate", (0.5, 0.5, 0.46), (0.45, -0.7, 0.23), m["wood"], (0, 0, 24)),
        rugged("sack", (0.55, 0.45, 0.5), (-0.1, -0.62, 0.16), m["rope"], seed=4, roughness=0.08),
        *skull((1.05, -0.62, 0.0), 0.32, m, turn=30),
    ]


def shrine(m) -> list:
    """A roadside shrine to the wrong side: a goat's skull under a little roof, candles before it."""
    return [
        column("step", (0, 0, 0), 0.72, 0.2, m["cave_stone"], 8),
        box("post", (0.34, 0.3, 1.2), (0, 0.1, 0.8), m["marble"]),
        box("niche", (0.95, 0.5, 0.9), (0, 0.1, 1.8), m["dis_brick"]),
        box("dark", (0.7, 0.08, 0.66), (0, -0.14, 1.8), m["pitch"]),
        prism("roof", 1.3, 0.85, 0.45, 2.25, m["dis_roof"]),
        *skull((0, -0.16, 1.5), 0.46, m, horns=True),
        *(placed(lathe("candle", [(0.0, 0.0), (0.07, 0.0), (0.06, tall), (0.0, tall)], m["wax"], 7), (x, -0.46, 0.2)) for x, tall in ((-0.36, 0.3), (0.0, 0.2), (0.34, 0.36))),
        *(bar("flame", (x, -0.46, 0.2 + tall), (x, -0.46, 0.37 + tall), 0.045, m["flame"], 5, 0.0) for x, tall in ((-0.36, 0.3), (0.0, 0.2), (0.34, 0.36))),
    ]


def bell(m) -> list:
    """A great cracked bell in its frame, for calling the damned to work."""
    return [
        *(box("post", (0.24, 0.24, 2.7), (x, 0, 1.35), m["timber"]) for x in (-1.0, 1.0)),
        *(bar("prop", (x, y, 0.0), (x, 0, 1.6), 0.08, m["timber"]) for x in (-1.0, 1.0) for y in (-0.6, 0.6)),
        box("beam", (2.5, 0.26, 0.26), (0, 0, 2.65), m["timber"]),
        lathe("bell", [(0.72, 0.95), (0.6, 1.1), (0.48, 1.5), (0.42, 2.0), (0.26, 2.3), (0.0, 2.38)], m["bronze"], 14),
        ring("lip", 0.68, 0.12, (0, 0, 1.0), m["bronze"], segments=14),
        lathe("under", [(0.0, 0.98), (0.62, 0.98), (0.0, 1.02)], m["pitch"], 14),
        bar("clapper", (0, 0, 1.0), (0, 0, 0.72), 0.12, m["iron"], 8),
        box("crack", (0.06, 0.12, 0.55), (0.16, -0.54, 1.3), m["pitch"], (-12, 8, 0)),
        box("strap", (0.3, 0.3, 0.3), (0, 0, 2.45), m["iron"]),
    ]


def harp(m) -> list:
    """Bosch's harp, a story high: a sinner was meant to be strung on it."""
    built = [box("foot", (1.6, 0.7, 0.2), (0.05, 0, 0.1), m["dark_wood"]), tapered("sound box", (0.62, 0.55), (0.34, 0.34), 2.7, (0.62, 0, 0.15), m["wood"], (0, -9, 0)), bar("pillar", (-0.75, 0, 0.18), (-0.98, 0, 3.0), 0.11, m["gold"], 8), bar("neck", (-0.98, 0, 3.0), (-0.38, 0, 2.62), 0.13, m["gold"], 8), bar("neck", (-0.4, 0, 2.62), (0.24, 0, 2.86), 0.13, m["gold"], 8), rugged("scroll", (0.42, 0.34, 0.42), (-1.0, 0, 3.05), m["gold"], seed=2, roughness=0.05)]
    for step in range(7):
        share = (step + 0.5) / 7
        x = -0.82 + share * 1.0
        top = 2.62 + abs(share - 0.5) * 0.45
        built.append(bar("string", (x, 0, top), (x + 0.22 + share * 0.1, 0, 0.35 + share * 0.9), 0.026, m["linen"], 4))
    return built


SHAPES = {
    "coin_heap": coin_heap,
    "strongbox": strongbox,
    "vault_pillar": vault_pillar,
    "soul_scales": soul_scales,
    "ledger_desk": ledger_desk,
    "mousetrap": mousetrap,
    "laundry_line": laundry_line,
    "broken_cart": broken_cart,
    "shrine": shrine,
    "bell": bell,
    "harp": harp,
}
