"""The simple solids props are put together from, and the materials they are made of. A material's name says which tile
the pixel look draws it with (`pixelTiles.ts`), and whether it shines.
"""
import math
import random

import bpy  # must load before bmesh
import bmesh
from mathutils import Matrix, Vector

from parts import lathe, material, mesh_object, placed

SEGMENTS = 14
# How brightly a glowing material shines: its own colour, not washed out to white.
GLOW_STRENGTH = 1.2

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
        "bone": material("bone", (0.6, 0.48, 0.3), rough=0.9),
        "old_bone": material("old_bone", (0.35, 0.26, 0.15), rough=0.95),
        "basalt": material("basalt", (0.07, 0.05, 0.065), rough=0.9),
        "obsidian": material("obsidian", (0.03, 0.02, 0.045), rough=0.25),
        "dis_brick": material("dis_brick", (0.15, 0.04, 0.04), rough=0.95),
        "dis_roof": material("dis_roof", (0.045, 0.035, 0.06), rough=0.9),
        "marble": material("marble", (0.36, 0.33, 0.33), rough=0.6),
        "rust": material("rust", (0.19, 0.06, 0.03), metal=0.3, rough=0.9),
        "bronze": material("bronze", (0.3, 0.16, 0.04), metal=0.7, rough=0.5),
        "gold": material("gold", (0.6, 0.34, 0.05), metal=0.6, rough=0.4),
        "blood": material("blood", (0.19, 0.01, 0.015), rough=0.25),
        "flesh": material("flesh", (0.39, 0.1, 0.09), rough=0.6),
        "pale_flesh": material("pale_flesh", (0.48, 0.25, 0.17), rough=0.7),
        "ice": material("ice", (0.27, 0.47, 0.58), rough=0.2),
        "snow": material("snow", (0.61, 0.68, 0.73), rough=0.9),
        "pitch": material("pitch", (0.025, 0.018, 0.022), rough=0.3),
        "black_water": material("black_water", (0.03, 0.045, 0.06), rough=0.1),
        "bog": material("bog", (0.09, 0.09, 0.055), rough=0.8),
        "sand": material("sand", (0.42, 0.24, 0.11), rough=1.0),
        "sandstone": material("sandstone", (0.36, 0.23, 0.13), rough=1.0),
        "sulphur": material("sulphur", (0.46, 0.35, 0.045), rough=0.9),
        "red_cloth": material("red_cloth", (0.26, 0.024, 0.02), rough=1.0),
        "linen": material("plaster", (0.62, 0.55, 0.45), rough=0.95),
        "wax": material("wax", (0.65, 0.54, 0.33), rough=0.6),
        "rope": material("rope", (0.35, 0.23, 0.08), rough=1.0),
        "red_window": glowing("red_window", (1.0, 0.12, 0.03)),
        "lava": glowing("lava", (1.0, 0.25, 0.03)),
        "soul": glowing("soul", (0.3, 0.85, 0.62)),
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


def disc(name: str, radius: float, thickness: float, at: tuple, mat, segments: int = 12) -> bpy.types.Object:
    """A wheel standing on its edge, its axle along X."""
    return placed(lathe(name, [(0.0, -thickness / 2), (radius, -thickness / 2), (radius, thickness / 2), (0.0, thickness / 2)], mat, segments), at, (0, 90, 0))


def bar(name: str, start: tuple, end: tuple, radius: float, mat, sides: int = 6, tip: float | None = None) -> bpy.types.Object:
    """A round bar from one point to another, narrowing to `tip` at its end where that is given."""
    along = Vector(end) - Vector(start)
    built = lathe(name, [(0.0, 0.0), (radius, 0.0), (radius if tip is None else tip, along.length), (0.0, along.length)], mat, sides)
    built.matrix_world = Matrix.Translation(Vector(start)) @ along.to_track_quat("Z", "Y").to_matrix().to_4x4()
    return built


def ring(name: str, radius: float, thickness: float, at: tuple, mat, turn: tuple = (0, 0, 0), segments: int = SEGMENTS) -> bpy.types.Object:
    """A hoop lying flat, its bar this thick."""
    half = thickness / 2
    bm = bmesh.new()
    corners = ((radius - half, -half), (radius + half, -half), (radius + half, half), (radius - half, half))
    around = [[bm.verts.new((reach * math.cos(math.tau * step / segments), reach * math.sin(math.tau * step / segments), z)) for reach, z in corners] for step in range(segments)]
    for step, here in enumerate(around):
        after = around[(step + 1) % segments]
        for corner in range(4):
            bm.faces.new((here[corner], after[corner], after[(corner + 1) % 4], here[(corner + 1) % 4]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return placed(mesh_object(name, bm, mat, smooth=False), at, turn)


def chain(name: str, start: tuple, end: tuple, mat, link: float = 0.16) -> list[bpy.types.Object]:
    """Links from one point to another, every other one on its side."""
    first, along = Vector(start), Vector(end) - Vector(start)
    count = max(2, round(along.length / link))
    turn = along.to_track_quat("Z", "Y").to_matrix().to_4x4()
    links = []
    for index in range(count):
        size = (0.1, 0.035, link * 1.05) if index % 2 else (0.035, 0.1, link * 1.05)
        one = box(name, size, (0, 0, 0), mat)
        one.matrix_world = Matrix.Translation(first + along * ((index + 0.5) / count)) @ turn
        links.append(one)
    return links


def crystal(name: str, at: tuple, radius: float, height: float, mat, lean: tuple = (0, 0), sides: int = 6, shoulder: float = 0.72) -> bpy.types.Object:
    """An upright crystal with flat faces: a column to its shoulder, then a point; leaning by degrees about X and Y."""
    bm = bmesh.new()
    rings = [[bm.verts.new((reach * math.cos(math.tau * side / sides), reach * math.sin(math.tau * side / sides), z)) for side in range(sides)] for reach, z in ((radius * 0.86, 0.0), (radius, height * shoulder))]
    top = bm.verts.new((radius * 0.15, 0, height))
    for side in range(sides):
        after = (side + 1) % sides
        bm.faces.new((rings[0][side], rings[0][after], rings[1][after], rings[1][side]))
        bm.faces.new((rings[1][side], rings[1][after], top))
    bm.faces.new(rings[0][::-1])
    return placed(mesh_object(name, bm, mat, smooth=False), at, (*lean, 0))


def column(name: str, at: tuple, radius: float, height: float, mat, sides: int = 6, turn: float = 0) -> bpy.types.Object:
    """A flat-topped upright column with flat faces."""
    bm = bmesh.new()
    low, high = ([bm.verts.new((radius * math.cos(math.tau * side / sides), radius * math.sin(math.tau * side / sides), z)) for side in range(sides)] for z in (0.0, height))
    for side in range(sides):
        after = (side + 1) % sides
        bm.faces.new((low[side], low[after], high[after], high[side]))
    bm.faces.new(high)
    bm.faces.new(low[::-1])
    return placed(mesh_object(name, bm, mat, smooth=False), at, (0, 0, turn))


def tapered(name: str, bottom: tuple, top: tuple, height: float, at: tuple, mat, turn: tuple = (0, 0, 0)) -> bpy.types.Object:
    """A block whose top is another width and depth than its bottom; `at` is the middle of its bottom."""
    bm = bmesh.new()
    low, high = ([bm.verts.new((x * size[0] / 2, y * size[1] / 2, z)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for size, z in ((bottom, 0.0), (top, height)))
    for side in range(4):
        after = (side + 1) % 4
        bm.faces.new((low[side], low[after], high[after], high[side]))
    bm.faces.new(high)
    bm.faces.new(low[::-1])
    return placed(mesh_object(name, bm, mat, smooth=False), at, turn)


def skull(at: tuple, size: float, m: dict, turn: float = 0, lean: float = 0, horns: bool = False, mat: str = "bone") -> list[bpy.types.Object]:
    """A skull this tall, standing on its teeth at `at`, facing -Y before it is turned (degrees about Z) and leaned back."""
    place = Matrix.Translation(Vector(at)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Rotation(math.radians(lean), 4, "X") @ Matrix.Scale(size, 4)
    built = [
        placed(lathe("cranium", [(0.0, -0.36), (0.26, -0.28), (0.38, 0.0), (0.3, 0.26), (0.0, 0.36)], m[mat], 9), (0, 0.06, 0.64), (0, 0, 0), (0.95, 1.12, 1)),
        tapered("jaw", (0.36, 0.3), (0.52, 0.4), 0.36, (0, -0.16, 0.0), m[mat]),
        box("mouth", (0.3, 0.06, 0.05), (0, -0.325, 0.13), m["pitch"]),
        box("nose", (0.08, 0.06, 0.12), (0, -0.38, 0.4), m["pitch"]),
    ]
    built += [box("eye", (0.19, 0.12, 0.2), (side * 0.17, -0.33, 0.6), m["pitch"]) for side in (-1, 1)]
    if horns:
        for side in (-1, 1):
            built += [bar("horn", (side * 0.3, 0.05, 0.8), (side * 0.62, 0.05, 0.98), 0.11, m["old_bone"], 6, 0.08), bar("horn", (side * 0.6, 0.05, 0.96), (side * 0.66, 0.0, 1.4), 0.085, m["old_bone"], 6, 0.01)]
    for obj in built:
        bpy.context.view_layer.update()
        obj.matrix_world = place @ obj.matrix_world
    return built


def ship_hull(outside, deck, length: float, width: float, tall: float) -> list[bpy.types.Object]:
    """A ship's hull lying along X, bow at +X: planked sides that swell and meet at the bow, a deck a little below the rail."""
    stations = [(-0.5, 0.62, 1.28), (-0.3, 0.9, 1.08), (0.0, 1.0, 1.0), (0.25, 0.82, 1.05), (0.42, 0.4, 1.2), (0.5, 0.03, 1.36)]
    bm = bmesh.new()
    ribs = []
    for along, wide, high in stations:
        half = width / 2 * wide
        ribs.append([bm.verts.new((along * length, side * half * share, z)) for side, share, z in ((-1, 1.0, tall * high), (-1, 0.92, tall * 0.5), (-1, 0.45, 0.0), (1, 0.45, 0.0), (1, 0.92, tall * 0.5), (1, 1.0, tall * high))])
    for rib, after in zip(ribs, ribs[1:]):
        for low, up in zip(range(5), range(1, 6)):
            bm.faces.new((rib[low], after[low], after[up], rib[up]))
    bm.faces.new(ribs[0])
    hull = mesh_object("hull", bm, outside, smooth=False)
    bm = bmesh.new()
    left, right = ([bm.verts.new((along * length, side * width / 2 * wide * 0.98, tall * 0.86)) for along, wide, _ in stations] for side in (-1, 1))
    bm.faces.new([*left, *right[::-1]])
    rails = []
    for side in (-1, 1):
        points = [(along * length, side * width / 2 * wide, tall * high) for along, wide, high in stations]
        rails += [bar("rail", start, end, 0.075, deck, 5) for start, end in zip(points, points[1:])]
    return [hull, mesh_object("deck", bm, deck, smooth=False), *rails]
