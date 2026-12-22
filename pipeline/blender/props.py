"""Props made from simple shapes: houses, furniture, lights, trees, rocks and walls. Placeholders until
made or imported models replace them.

Each is built roughly to the size asked, then fitted to it exactly: width along X, depth along Y and
height along Z, standing on the origin at the bottom centre of its footprint, its front facing -Y (glTF's +Z).
"""
import math
import random

import bpy  # must load before bmesh
import bmesh
from mathutils import Matrix, Vector

import blib
import parts
from parts import join, lathe, material, mesh_object, placed

SEGMENTS = 14
# How brightly a glowing material shines: its own colour, not washed out to white.
GLOW_STRENGTH = 1.2
# Shapes built sunk into the ground, cut flat where it is.
SUNK = {"rock", "cliff", "stalagmite", "bush", "ruin", "stump"}


def mats() -> dict[str, bpy.types.Material]:
    return {
        "plaster": material("plaster", (0.62, 0.55, 0.45), rough=0.95),
        "timber": material("timber", (0.2, 0.13, 0.08)),
        "roof": material("roof", (0.32, 0.1, 0.07), rough=0.9),
        "wood": material("wood", (0.36, 0.24, 0.14)),
        "dark_wood": material("dark_wood", (0.16, 0.1, 0.06)),
        "charred": material("charred", (0.07, 0.06, 0.05), rough=1.0),
        "iron": material("iron", (0.22, 0.21, 0.2), metal=0.8, rough=0.6),
        "stone": material("stone", (0.36, 0.33, 0.3), rough=1.0),
        "cave_stone": material("cave_stone", (0.24, 0.2, 0.18), rough=1.0),
        "window": material("window", (0.05, 0.04, 0.03), rough=0.3),
        "thatch": material("thatch", (0.36, 0.26, 0.12), rough=1.0),
        "bark": material("bark", (0.14, 0.09, 0.06), rough=1.0),
        "leaves": material("leaves", (0.13, 0.17, 0.06), rough=1.0),
        "needles": material("needles", (0.05, 0.1, 0.06), rough=1.0),
        "lit_window": glowing("lit_window", (1.0, 0.6, 0.2)),
        "flame": glowing("flame", (1.0, 0.45, 0.1)),
        "lamp_glass": glowing("lamp_glass", (1.0, 0.7, 0.3)),
    }


def glowing(name: str, color: tuple) -> bpy.types.Material:
    mat = material(name, color, rough=0.5)
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Emission Color"].default_value = (*color, 1)
    bsdf.inputs["Emission Strength"].default_value = GLOW_STRENGTH
    return mat


def box(name: str, size: tuple, at: tuple, mat, turn: tuple = (0, 0, 0)) -> bpy.types.Object:
    """A box of this size, its centre at `at`."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1)))
    return placed(mesh_object(name, bm, mat, smooth=False), at, turn)


def prism(name: str, width: float, depth: float, height: float, base: float, mat) -> bpy.types.Object:
    """A roof: a triangular prism with its ridge along X, its base at z = base."""
    bm = bmesh.new()
    hw, hd = width / 2, depth / 2
    corners = [(-hw, -hd, base), (-hw, hd, base), (-hw, 0, base + height), (hw, -hd, base), (hw, hd, base), (hw, 0, base + height)]
    v = [bm.verts.new(c) for c in corners]
    for face in ((0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)):
        bm.faces.new([v[i] for i in face])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return mesh_object(name, bm, mat, smooth=False)


def rugged(name: str, size: tuple, at: tuple, mat, seed: int, roughness: float = 0.22) -> bpy.types.Object:
    """A lumpy stone: a sphere pushed in and out at random, the same each time for the same seed."""
    rng = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.5)
    for vert in bm.verts:
        vert.co *= 1 + rng.uniform(-roughness, roughness)
        vert.co = Vector((vert.co.x * size[0], vert.co.y * size[1], vert.co.z * size[2]))
    return placed(mesh_object(name, bm, mat, smooth=False), at)


def house(m, storeys: float = 1.0) -> list[bpy.types.Object]:
    wall_height = 3.2 * storeys
    built = [
        box("walls", (6, 5, wall_height), (0, 0, wall_height / 2), m["plaster"]),
        prism("roof", 6.6, 5.8, 2.6 + storeys * 0.6, wall_height, m["roof"]),
        box("door", (1.0, 0.08, 2.0), (0, -2.52, 1.0), m["dark_wood"]),
        box("chimney", (0.6, 0.6, 2.0), (1.8, 0.8, wall_height + 1.6), m["stone"]),
    ]
    for storey in range(math.ceil(storeys)):
        z = 1.7 + storey * 3.0
        built += [box("beam", (6.05, 5.05, 0.18), (0, 0, z + 1.3), m["timber"]), box("window", (0.8, 0.08, 0.9), (-1.8, -2.52, z), m["window"]), box("window", (0.8, 0.08, 0.9), (1.8, -2.52, z), m["window"])]
    for x in (-2.95, 2.95):
        built.append(box("post", (0.2, 0.2, wall_height), (x, -2.45, wall_height / 2), m["timber"]))
    return built


def tall_house(m) -> list[bpy.types.Object]:
    return house(m, storeys=2.0)


def barrel(m) -> list[bpy.types.Object]:
    profile = [(0.0, 0.0), (0.26, 0.0), (0.3, 0.45), (0.26, 0.9), (0.0, 0.9)]
    bands = [lathe("band", [(r + 0.008, z - 0.03), (r + 0.008, z + 0.03)], m["iron"], SEGMENTS) for r, z in ((0.27, 0.12), (0.3, 0.45), (0.27, 0.78))]
    return [lathe("staves", profile, m["wood"], SEGMENTS), *bands]


def crate(m) -> list[bpy.types.Object]:
    built = [box("crate", (0.8, 0.8, 0.8), (0, 0, 0.4), m["wood"])]
    for x in (-0.38, 0.38):
        for y in (-0.38, 0.38):
            built.append(box("edge", (0.06, 0.06, 0.82), (x, y, 0.41), m["dark_wood"]))
    return built


def chair(m) -> list[bpy.types.Object]:
    built = [box("seat", (0.48, 0.46, 0.05), (0, 0, 0.47), m["wood"]), box("back", (0.48, 0.05, 0.48), (0, 0.21, 0.72), m["wood"])]
    for x in (-0.21, 0.21):
        for y in (-0.2, 0.2):
            built.append(box("leg", (0.05, 0.05, 0.45), (x, y, 0.225), m["dark_wood"]))
    return built


def table(m) -> list[bpy.types.Object]:
    built = [box("top", (1.6, 0.9, 0.07), (0, 0, 0.765), m["wood"])]
    for x in (-0.7, 0.7):
        for y in (-0.36, 0.36):
            built.append(box("leg", (0.08, 0.08, 0.73), (x, y, 0.365), m["dark_wood"]))
    return built


def lamp_post(m) -> list[bpy.types.Object]:
    return [
        lathe("post", [(0.12, 0.0), (0.07, 0.2), (0.05, 2.9), (0.0, 2.95)], m["iron"], 10),
        box("arm", (0.06, 0.45, 0.06), (0, -0.2, 2.85), m["iron"]),
        box("lantern", (0.26, 0.26, 0.34), (0, -0.4, 2.62), m["lamp_glass"]),
        prism("cap", 0.34, 0.34, 0.15, 2.79, m["iron"]),
    ]


def brazier(m) -> list[bpy.types.Object]:
    built = [lathe("bowl", [(0.0, 0.75), (0.3, 0.8), (0.35, 0.98), (0.31, 0.98), (0.27, 0.84), (0.0, 0.8)], m["iron"], SEGMENTS), lathe("coals", [(0.0, 0.92), (0.29, 0.94), (0.0, 1.1)], m["flame"], SEGMENTS)]
    for angle in (0, 120, 240):
        a = math.radians(angle)
        built.append(box("leg", (0.04, 0.04, 0.85), (0.18 * math.cos(a), 0.18 * math.sin(a), 0.4), m["iron"], turn=(12 * math.sin(a), -12 * math.cos(a), 0)))
    return built


def dead_tree(m) -> list[bpy.types.Object]:
    rng = random.Random(7)
    built = [lathe("trunk", [(0.3, 0.0), (0.17, 0.4), (0.12, 2.2), (0.07, 3.6), (0.0, 4.4)], m["charred"], 9)]
    for i in range(9):
        height = 1.4 + i * 0.32
        length = 1.9 - i * 0.14
        turn = (rng.uniform(40, 75), 0, i * 137)
        branch = lathe("branch", [(0.06, 0.0), (0.03, length * 0.6), (0.0, length)], m["charred"], 6)
        branch.location = (0, 0, height)
        branch.rotation_euler = tuple(math.radians(d) for d in turn)
        built.append(branch)
    return built


def rock(m) -> list[bpy.types.Object]:
    return [rugged("rock", (1.5, 1.2, 1.4), (0, 0, 0.3), m["stone"], seed=3)]


def cliff(m) -> list[bpy.types.Object]:
    rng = random.Random(11)
    return [rugged("crag", (rng.uniform(1.8, 2.6), rng.uniform(1.6, 2.4), rng.uniform(5.0, 9.0)), (x, rng.uniform(-0.4, 0.4), 0), m["cave_stone"], seed=20 + i) for i, x in enumerate((-2.2, -0.8, 0.6, 2.0))]


def stalagmite(m) -> list[bpy.types.Object]:
    return [lathe("spire", [(0.4, 0.0), (0.3, 0.5), (0.18, 1.4), (0.08, 2.1), (0.0, 2.5)], m["cave_stone"], 9), rugged("base", (0.9, 0.9, 0.35), (0, 0, 0.08), m["cave_stone"], seed=5)]


def wall(m) -> list[bpy.types.Object]:
    return [box("wall", (4, 0.5, 1.85), (0, 0, 0.925), m["stone"]), box("coping", (4.1, 0.6, 0.15), (0, 0, 1.925), m["stone"])]


def fence(m) -> list[bpy.types.Object]:
    built = [box("post", (0.12, 0.12, 1.1), (x, 0, 0.55), m["dark_wood"]) for x in (-1.44, 0, 1.44)]
    built += [box("rail", (3.0, 0.06, 0.1), (0, 0, z), m["wood"]) for z in (0.45, 0.9)]
    return built


def disc(name: str, radius: float, thickness: float, at: tuple, mat, segments: int = 12) -> bpy.types.Object:
    """A wheel standing on its edge, its axle along X."""
    return placed(lathe(name, [(0.0, -thickness / 2), (radius, -thickness / 2), (radius, thickness / 2), (0.0, thickness / 2)], mat, segments), at, (0, 90, 0))


def boughs(name: str, radius: float, low: float, high: float, mat, seed: int) -> bpy.types.Object:
    """One layer of a pine's boughs: a cone from `high` down to `low`, its rim ragged and hanging at the tips."""
    rng = random.Random(seed)
    bm = bmesh.new()
    top, under = bm.verts.new((0, 0, high)), bm.verts.new((0, 0, low + (high - low) * 0.3))
    points = 14
    rim = []
    for index in range(points):
        angle = math.tau * index / points + seed
        reach, sag = (radius * rng.uniform(0.92, 1.08), 0.0) if index % 2 == 0 else (radius * rng.uniform(0.66, 0.78), 0.16)
        rim.append(bm.verts.new((reach * math.cos(angle), reach * math.sin(angle), low + sag)))
    for index, vert in enumerate(rim):
        after = rim[(index + 1) % points]
        bm.faces.new((top, vert, after))
        bm.faces.new((under, after, vert))
    return mesh_object(name, bm, mat, smooth=False)


def pine(m) -> list[bpy.types.Object]:
    layers = [(1.25, 1.1, 3.0), (1.08, 2.1, 3.9), (0.88, 3.1, 4.8), (0.66, 4.05, 5.7), (0.42, 5.0, 6.6)]
    return [lathe("trunk", [(0.24, 0.0), (0.15, 0.5), (0.1, 3.0), (0.0, 6.0)], m["bark"], 8), *(boughs("boughs", radius, low, high, m["needles"], seed) for seed, (radius, low, high) in enumerate(layers))]


def broad_tree(m) -> list[bpy.types.Object]:
    built = [lathe("trunk", [(0.36, 0.0), (0.2, 0.45), (0.17, 1.9), (0.1, 3.4), (0.0, 3.9)], m["bark"], 9)]
    for turn, lean, length, height in ((20, 46, 1.7, 1.5), (150, 52, 1.6, 1.8), (265, 44, 1.8, 1.6)):
        built.append(placed(lathe("limb", [(0.11, 0.0), (0.06, length * 0.6), (0.0, length)], m["bark"], 6), (0, 0, height), (lean, 0, turn)))
    crown = [((2.3, 2.2, 1.9), (0.1, 0.1, 4.6)), ((1.9, 1.8, 1.5), (-0.95, 0.35, 3.6)), ((1.9, 1.9, 1.5), (0.95, 0.3, 3.7)), ((1.8, 1.7, 1.4), (0.1, -0.95, 3.5)), ((1.6, 1.6, 1.3), (-0.2, 1.0, 3.8)), ((1.2, 1.2, 1.0), (-0.75, -0.75, 4.4))]
    return built + [rugged("crown", size, at, m["leaves"], seed=40 + index, roughness=0.13) for index, (size, at) in enumerate(crown)]


def bush(m) -> list[bpy.types.Object]:
    clumps = [((1.0, 0.9, 1.0), (0.05, 0.05, 0.42)), ((0.75, 0.7, 0.7), (-0.42, -0.1, 0.28)), ((0.7, 0.7, 0.65), (0.42, -0.18, 0.26))]
    return [rugged("clump", size, at, m["leaves"], seed=50 + index, roughness=0.15) for index, (size, at) in enumerate(clumps)]


def stump(m) -> list[bpy.types.Object]:
    roots = [box("root", (0.16, 0.5, 0.16), (0.3 * math.sin(math.radians(turn)), -0.3 * math.cos(math.radians(turn)), 0.06), m["bark"], (14, 0, turn)) for turn in (15, 130, 250)]
    return [lathe("stump", [(0.42, 0.0), (0.33, 0.15), (0.3, 0.55), (0.0, 0.55)], m["bark"], 10), lathe("cut", [(0.0, 0.54), (0.26, 0.54), (0.25, 0.58), (0.0, 0.58)], m["wood"], 10), *roots]


def cottage(m) -> list[bpy.types.Object]:
    """A low timber-framed cottage under a deep thatched roof, a light in its windows."""
    built = [
        box("footing", (4.7, 3.7, 0.4), (0, 0, 0.2), m["stone"]),
        box("walls", (4.5, 3.5, 2.1), (0, 0, 1.25), m["plaster"]),
        prism("gable", 4.4, 3.5, 2.0, 2.3, m["plaster"]),
        box("door", (0.9, 0.1, 1.75), (0.4, -1.78, 0.95), m["dark_wood"]),
        box("step", (1.2, 0.5, 0.16), (0.4, -2.0, 0.08), m["stone"]),
        box("chimney", (0.65, 0.65, 2.6), (-1.4, 0.55, 3.7), m["stone"]),
    ]
    for side in (-1, 1):
        # Each half of the thatch is a thick slab leaning on the ridge, its eaves hanging past the wall.
        built.append(box("thatch", (5.3, 2.95, 0.38), (0, side * 1.08, 3.38), m["thatch"], (-side * 47, 0, 0)))
        for x in (-2.27, 2.27):
            built.append(box("post", (0.16, 0.16, 2.1), (x, side * 1.72, 1.25), m["timber"]))
        built.append(box("beam", (4.56, 0.12, 0.16), (0, side * 1.74, 1.35), m["timber"]))
    built.append(box("ridge", (5.36, 0.5, 0.24), (0, 0, 4.42), m["thatch"]))
    for x in (-1.35, 1.6):
        built += [box("window", (0.66, 0.1, 0.62), (x, -1.76, 1.62), m["lit_window"]), box("frame", (0.8, 0.12, 0.09), (x, -1.77, 1.27), m["timber"]), box("bar", (0.07, 0.13, 0.62), (x, -1.77, 1.62), m["timber"])]
    for x in (-2.27, 2.27):
        built += [box("window", (0.1, 0.6, 0.55), (x, 0, 1.62), m["lit_window"]), box("tie", (0.12, 3.5, 0.16), (x, 0, 2.28), m["timber"]), box("king post", (0.12, 0.16, 1.7), (x * 0.985, 0, 3.1), m["timber"])]
    return built


def ruin(m) -> list[bpy.types.Object]:
    """What is left of a burnt house: broken stone walls, blackened rafters, rubble."""
    walls = [((1.2, 0.4, 2.7), (-1.9, 1.55)), ((1.1, 0.4, 2.0), (-0.75, 1.55)), ((1.2, 0.4, 1.1), (0.4, 1.55)), ((1.3, 0.4, 1.9), (1.65, 1.55)), ((0.4, 1.2, 2.3), (-2.3, 0.75)), ((0.4, 1.1, 1.3), (-2.3, -0.4)), ((0.4, 0.9, 0.6), (-2.3, -1.4)), ((0.4, 1.3, 1.5), (2.1, 0.7)), ((0.4, 1.4, 0.7), (2.1, -0.65)), ((1.1, 0.4, 0.9), (-1.75, -1.55)), ((1.2, 0.4, 0.5), (1.5, -1.55))]
    built = [box("wall", size, (x, y, size[2] / 2), m["stone"]) for size, (x, y) in walls]
    built += [box("rafter", (0.16, 0.16, length), at, m["charred"], turn) for length, at, turn in ((3.4, (-0.9, 0.5, 1.45), (52, 0, 12)), (3.0, (0.5, 0.2, 1.0), (62, 0, -24)), (2.4, (1.3, -0.3, 0.75), (70, 0, 30)))]
    return built + [rugged("rubble", size, at, m["stone"], seed=60 + index) for index, (size, at) in enumerate((((0.7, 0.6, 0.5), (-0.5, -0.9, 0.12)), ((0.5, 0.5, 0.4), (0.5, -1.2, 0.1)), ((0.6, 0.5, 0.4), (1.2, 0.6, 0.1)), ((0.45, 0.4, 0.35), (-1.3, 0.3, 0.1))))]


def well(m) -> list[bpy.types.Object]:
    built = [
        lathe("ring", [(0.72, 0.0), (0.72, 0.85), (0.52, 0.85), (0.5, 0.3), (0.0, 0.3)], m["stone"], 12),
        box("winch", (1.3, 0.14, 0.14), (0, 0, 1.75), m["wood"]),
        box("rope", (0.05, 0.05, 0.7), (0.1, 0, 1.4), m["thatch"]),
        lathe("bucket", [(0.0, 0.92), (0.13, 0.92), (0.16, 1.18), (0.0, 1.18)], m["dark_wood"], 8),
        prism("roof", 1.75, 1.35, 0.6, 2.05, m["thatch"]),
    ]
    return built + [box("post", (0.13, 0.13, 2.1), (x, 0, 1.05), m["dark_wood"]) for x in (-0.66, 0.66)]


def cart(m) -> list[bpy.types.Object]:
    built = [box("bed", (1.1, 1.9, 0.1), (0, 0.2, 0.75), m["wood"]), box("axle", (1.5, 0.1, 0.1), (0, 0.3, 0.55), m["dark_wood"]), box("tail", (1.1, 0.07, 0.4), (0, 1.12, 0.98), m["wood"])]
    for side in (-1, 1):
        built += [
            box("side", (0.07, 1.9, 0.36), (side * 0.53, 0.2, 0.97), m["wood"]),
            box("shaft", (0.08, 1.7, 0.08), (side * 0.42, -1.5, 0.66), m["dark_wood"], (6, 0, 0)),
            disc("wheel", 0.55, 0.1, (side * 0.72, 0.3, 0.55), m["dark_wood"]),
            disc("spokes", 0.42, 0.12, (side * 0.72, 0.3, 0.55), m["wood"], 8),
            disc("hub", 0.13, 0.2, (side * 0.74, 0.3, 0.55), m["iron"], 8),
        ]
    return built


def haystack(m) -> list[bpy.types.Object]:
    return [lathe("hay", [(0.95, 0.0), (1.05, 0.5), (0.9, 1.1), (0.5, 1.7), (0.0, 1.95)], m["thatch"], 11), box("pole", (0.09, 0.09, 2.3), (0, 0, 1.15), m["dark_wood"])]


SHAPES = {
    "house": house,
    "tall_house": tall_house,
    "barrel": barrel,
    "crate": crate,
    "chair": chair,
    "table": table,
    "lamp_post": lamp_post,
    "brazier": brazier,
    "dead_tree": dead_tree,
    "rock": rock,
    "cliff": cliff,
    "stalagmite": stalagmite,
    "wall": wall,
    "fence": fence,
    "pine": pine,
    "broad_tree": broad_tree,
    "bush": bush,
    "stump": stump,
    "cottage": cottage,
    "ruin": ruin,
    "well": well,
    "cart": cart,
    "haystack": haystack,
}


def fitted(obj: bpy.types.Object, size: tuple) -> bpy.types.Object:
    """Scales the prop to exactly this width, depth and height, standing on the origin at its footprint's centre."""
    points = [obj.matrix_world @ vert.co for vert in obj.data.vertices]
    low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    span = high - low
    scale = Vector(tuple(size[i] / span[i] for i in range(3)))
    centre = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
    for vert in obj.data.vertices:
        local = obj.matrix_world @ vert.co - centre
        vert.co = Vector((local.x * scale.x, local.y * scale.y, local.z * scale.z))
    obj.matrix_world = Matrix.Identity(4)
    return obj


def cut_at_ground(obj: bpy.types.Object) -> None:
    """Cuts away what is below the ground and closes the cut, as a rock sunk into the earth stands."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_inner=True)
    bmesh.ops.holes_fill(bm, edges=[edge for edge in cut["geom_cut"] if isinstance(edge, bmesh.types.BMEdge)])
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def make(shape: str, size: tuple) -> bpy.types.Object:
    blib.reset_scene()
    built = SHAPES[shape](mats())
    for obj in built:
        blib.set_active(obj)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    joined = join(shape, built)
    if shape in SUNK:
        cut_at_ground(joined)
    return fitted(joined, size)


export = parts.export
