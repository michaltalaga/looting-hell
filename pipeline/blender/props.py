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
SUNK = {"rock", "cliff", "stalagmite"}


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
