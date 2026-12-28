"""Turns a detailed model into a small crisp one: few triangles, and a small picture of whole areas, each in one of a few
flat colours, so it reads when drawn a few dozen pixels tall. Made for models AI makes from a picture, which come with
100,000 triangles and a noisy picture with light and shade painted in.
"""
import io
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix
from PIL import Image
from scipy.spatial import cKDTree

import blib
from as_pictured import as_pictured, drawing_in, from_square, view_of
from outer_skin import outer_skin

sys.path.insert(0, str(Path(__file__).parent.parent / "pixel"))

import oklab

# The blocks a model is rebuilt from as one closed surface, as a share of its longest side: under an art pixel.
BLOCK_SHARE = 1 / 150
# How far apart points are spread over the model, in blocks: closer than a block, so none is passed over.
APART = 0.6
# How far a face may lean from an island's plane, in radians.
UV_ANGLE = 1.15
# The gap between islands of the picture, as a share of its side.
UV_MARGIN = 0.006
# The picture's side in texels.
PICTURE = 192
# The most colours a picture has, and how much of a model a colour must cover to be kept.
COLOURS = 8
LEAST_SHARE = 0.012
# How much less a difference of brightness counts than one of hue in telling materials apart, since light is painted in.
BRIGHTNESS_COUNTS = 0.6
# Two colours nearer than this (in Oklab, brightness counted as above) are one material.
ALIKE = 0.035
# The nearest points of the detailed model a texel takes its colour from.
NEIGHBOURS = 6
# How wide round a texel the commonest colour is taken, as a share of the model's longest side, and how many times over.
AREA_SHARE = 0.02
AREA_ROUNDS = 3
# How far colours are pushed apart in brightness from the model's own middle, which itself moves this far towards a middle
# brightness; how much richer they get; and how dark and light they may be, since the game darkens them by its own light.
SPREAD = 1.3
MIDDLE = 0.56
TOWARDS_MIDDLE = 0.5
RICHER = 1.25
LIGHTNESS = (0.32, 0.92)
# A model seen this near to square on, in degrees, was drawn square on.
SQUARE = 20
# Edges sharper than this stay sharp in the light.
SHARP = math.radians(48)
ROUGHNESS = 1.0
SEEDS = 4


def crisp(model: bpy.types.Object, triangles: int, picture: str) -> bpy.types.Object:
    """A small copy of the model, in the colours of the picture it was made from, with this many triangles at most, the
    side the picture shows turned to the front; the model itself is dropped."""
    size = longest_side(model)
    places, normals, colours = points_over(model, size * BLOCK_SHARE * APART)
    colours = oklab.from_rgb(colours)
    drawing = drawing_in(picture)
    view = view_of(places, colours, drawing)
    bpy.data.objects.remove(model, do_unlink=True)
    low = one_surface(places, size * BLOCK_SHARE)
    blib.decimate_to(low, triangles)
    unwrapped(low)
    blib.set_active(low)
    bpy.ops.object.shade_smooth_by_angle(angle=SHARP)
    where, facing, on = texels(low)
    seen = as_pictured(colours_near(places, normals, colours, where, facing), where, facing, places, view, drawing)
    painted(low, in_areas(seen, where, facing, size), on)
    low.data.transform(Matrix.Rotation(-math.radians(turn_to_front(view.turn)), 4, "Z"))
    return low


def turn_to_front(turn: float) -> float:
    """How far to turn the model, in degrees: whole quarters where that is nearly it, so what is square stays square."""
    return round(turn / 90) * 90 if from_square(turn) < SQUARE else turn


def longest_side(model: bpy.types.Object) -> float:
    """Measured from its corners: Blender's own measure is still the old one after a mesh is resized."""
    places = np.empty(len(model.data.vertices) * 3, np.float32)
    model.data.vertices.foreach_get("co", places)
    return float(np.ptp(places.reshape(-1, 3), axis=0).max())


def points_over(model: bpy.types.Object, apart: float) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Points all over the model no further than this from each other: where each lies, which way it faces, and its colour
    in the model's picture (sRGB, 0 to 255)."""
    mesh = model.data
    mesh.calc_loop_triangles()
    count = len(mesh.loop_triangles)
    loops, corners = (np.empty(count * 3, np.int32) for _ in range(2))
    mesh.loop_triangles.foreach_get("loops", loops)
    mesh.loop_triangles.foreach_get("vertices", corners)
    places, normals = (np.empty(len(mesh.vertices) * 3, np.float32) for _ in range(2))
    mesh.vertices.foreach_get("co", places)
    mesh.vertices.foreach_get("normal", normals)
    uvs = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers.active.data.foreach_get("uv", uvs)
    known = np.concatenate([places.reshape(-1, 3)[corners], normals.reshape(-1, 3)[corners], uvs.reshape(-1, 2)[loops]], 1)
    points = spread_over(known.reshape(count, 3, -1), apart)
    image = colour_picture(model)
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    rows, columns = (np.clip((points[:, axis] % 1 * size).astype(int), 0, size - 1) for axis, size in ((7, height), (6, width)))
    return points[:, :3], points[:, 3:6], pixels.reshape(height, width, 4)[rows, columns, :3].astype(float) * 255


def spread_over(corners: np.ndarray, apart: float) -> np.ndarray:
    """Points over every triangle no further than this from each other, all that is known at its corners (a place first)
    worked out for each: rows from the corner facing the triangle's shortest side across to that side, so a sliver takes few."""
    sides = np.linalg.norm(corners[:, [1, 2, 0], :3] - corners[:, [2, 0, 1], :3], axis=2)
    apex = sides.argmin(1)
    a, b, c = (np.take_along_axis(corners, ((apex + turn) % 3)[:, None, None], 1)[:, 0] for turn in range(3))
    along, across = (np.maximum(np.ceil(length / apart).astype(int), 1) for length in (sides.max(1), sides.min(1)))
    points = along * (across + 1)
    own = np.repeat(np.arange(len(corners)), points)
    nth = np.arange(len(own)) - np.repeat(np.cumsum(points) - points, points)
    out = (nth // (across[own] + 1) + 1) / along[own]
    aside = nth % (across[own] + 1) / across[own]
    return a[own] + ((b[own] - a[own]) + (c[own] - b[own]) * aside[:, None].astype(np.float32)) * out[:, None].astype(np.float32)


def colour_picture(model: bpy.types.Object) -> bpy.types.Image:
    """The picture the model's colour comes from, whatever lies between the two."""
    nodes = model.data.materials[0].node_tree.nodes
    node = next(node for node in nodes if node.type == "BSDF_PRINCIPLED").inputs["Base Color"].links[0].from_node
    while node.type != "TEX_IMAGE":
        node = next(link.from_node for socket in node.inputs for link in socket.links)
    return node.image


def one_surface(places: np.ndarray, block: float) -> bpy.types.Object:
    """The outside of what these points lie on, as one closed mesh without a picture."""
    corners, faces = outer_skin(places, block)
    mesh = bpy.data.meshes.new("crisp")
    mesh.from_pydata(corners.tolist(), [], faces.tolist())
    mesh.update()
    return blib.link(bpy.data.objects.new("crisp", mesh))


def unwrapped(obj: bpy.types.Object) -> None:
    blib.set_active(obj)
    obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=UV_ANGLE, island_margin=0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=False, scale=True, margin_method="FRACTION", shape_method="AABB", margin=UV_MARGIN)
    bpy.ops.object.mode_set(mode="OBJECT")


def texels(obj: bpy.types.Object) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Where on the model each covered texel of its picture lies, which way it faces there, and which texels those are."""
    mesh = obj.data
    uvs = mesh.uv_layers.active.data
    where = np.zeros((PICTURE, PICTURE, 3))
    facing = np.zeros((PICTURE, PICTURE, 3))
    on = np.zeros((PICTURE, PICTURE), bool)
    for face in mesh.polygons:
        loops = list(face.loop_indices)
        for a, b, c in ((loops[0], loops[step], loops[step + 1]) for step in range(1, len(loops) - 1)):
            flat = np.array([[uvs[loop].uv[0] * PICTURE, (1 - uvs[loop].uv[1]) * PICTURE] for loop in (a, b, c)])
            corners = np.array([mesh.vertices[mesh.loops[loop].vertex_index].co for loop in (a, b, c)])
            low = np.clip(np.floor(flat.min(0)), 0, PICTURE - 1).astype(int)
            high = np.clip(np.ceil(flat.max(0)), 0, PICTURE - 1).astype(int)
            columns, rows = np.meshgrid(np.arange(low[0], high[0] + 1), np.arange(low[1], high[1] + 1))
            whole = (flat[1, 0] - flat[0, 0]) * (flat[2, 1] - flat[0, 1]) - (flat[2, 0] - flat[0, 0]) * (flat[1, 1] - flat[0, 1])
            if abs(whole) < 1e-9:
                continue
            x, y = columns + 0.5 - flat[0, 0], rows + 0.5 - flat[0, 1]
            second = (x * (flat[2, 1] - flat[0, 1]) - (flat[2, 0] - flat[0, 0]) * y) / whole
            third = ((flat[1, 0] - flat[0, 0]) * y - x * (flat[1, 1] - flat[0, 1])) / whole
            inside = (second >= -0.02) & (third >= -0.02) & (second + third <= 1.02)
            at = rows[inside], columns[inside]
            where[at] = corners[0] + second[inside][:, None] * (corners[1] - corners[0]) + third[inside][:, None] * (corners[2] - corners[0])
            facing[at] = face.normal[:]
            on[at] = True
    return where[on], facing[on], on


def colours_near(places: np.ndarray, normals: np.ndarray, colours: np.ndarray, where: np.ndarray, facing: np.ndarray) -> np.ndarray:
    """The detailed model's colour at each texel, from its corners nearby that face the same way."""
    gaps, near = cKDTree(places).query(where, k=NEIGHBOURS, workers=-1)
    weight = np.where(np.einsum("nkj,nj->nk", normals[near], facing) > 0.2, 1, 1e-4) / (gaps + 1e-3)
    return (colours[near] * weight[..., None]).sum(1) / weight.sum(1, keepdims=True)


def in_areas(seen: np.ndarray, where: np.ndarray, facing: np.ndarray, size: float) -> np.ndarray:
    """Every texel in its material's one colour: materials told apart by hue more than by light, crumbs of one inside another gone."""
    own = as_materials(seen)
    gaps, near = cKDTree(where).query(where, k=60, distance_upper_bound=size * AREA_SHARE, workers=-1)
    there = np.isfinite(gaps)
    near = np.where(there, near, 0)
    there &= np.einsum("nkj,nj->nk", facing[near], facing) > 0.1
    for _ in range(AREA_ROUNDS):
        votes = np.stack([((own[near] == kind) & there).sum(1) for kind in range(own.max() + 1)], 1)
        own = votes.argmax(1)
    shares = np.bincount(own, minlength=own.max() + 1) / len(own)
    small = np.isin(own, np.flatnonzero(shares < LEAST_SHARE))
    if small.any() and not small.all():
        own[small] = own[~small][cKDTree(where[~small]).query(where[small])[1]]
    return pushed_apart(np.array([np.median(seen[own == kind], axis=0) if (own == kind).any() else [0, 0, 0] for kind in range(own.max() + 1)]), own)


def as_materials(seen: np.ndarray) -> np.ndarray:
    """Which of a few materials each texel is, by k-means, the materials that came out alike joined."""
    counted = seen * [BRIGHTNESS_COUNTS, 1, 1]
    tries = []
    for seed in range(SEEDS):
        dice = np.random.default_rng(seed)
        centres = counted[dice.choice(len(counted), 1)]
        while len(centres) < COLOURS:
            far = ((counted[:, None] - centres[None]) ** 2).sum(2).min(1)
            centres = np.vstack([centres, counted[dice.choice(len(counted), p=far / far.sum())]])
        own = np.zeros(len(seen), int)
        for _ in range(25):
            own = ((counted[:, None] - centres[None]) ** 2).sum(2).argmin(1)
            centres = np.array([counted[own == kind].mean(0) if (own == kind).any() else centres[kind] for kind in range(COLOURS)])
        error = float(((counted - centres[own]) ** 2).sum())
        tries.append((error, own, centres))
    _, own, centres = min(tries, key=lambda tried: tried[0])
    while True:
        kinds = [kind for kind in range(COLOURS) if (own == kind).any()]
        gap, kept, gone = min(((float(np.linalg.norm(centres[a] - centres[b])), a, b) for a in kinds for b in kinds if a < b), default=(1.0, 0, 0))
        if gap > ALIKE:
            return own
        own = np.where(own == gone, kept, own)
        centres[kept] = counted[own == kept].mean(0)


def pushed_apart(materials: np.ndarray, own: np.ndarray) -> np.ndarray:
    """The materials' colours, richer and further apart in brightness, so neighbours tell apart at a few pixels."""
    middle = float(materials[own, 0].mean())
    result = materials.copy()
    result[:, 0] = np.clip(middle + (MIDDLE - middle) * TOWARDS_MIDDLE + (materials[:, 0] - middle) * SPREAD, *LIGHTNESS)
    result[:, 1:] *= RICHER
    return result[own]


def painted(obj: bpy.types.Object, colours: np.ndarray, on: np.ndarray) -> None:
    """Gives the model its picture: a palette PNG, the gaps between islands filled from the nearest texel."""
    from scipy.ndimage import distance_transform_edt

    picture = np.zeros((PICTURE, PICTURE, 3), np.uint8)
    picture[on] = oklab.to_rgb(colours)
    picture = picture[tuple(distance_transform_edt(~on, return_distances=False, return_indices=True))]
    held = io.BytesIO()
    Image.fromarray(picture).quantize(colors=COLOURS, dither=Image.Dither.NONE).save(held, "PNG", optimize=True)
    image = bpy.data.images.new("colours", PICTURE, PICTURE)
    image.pack(data=held.getvalue(), data_len=len(held.getvalue()))
    image.source = "FILE"
    material = bpy.data.materials.new("painted")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    surface = next(node for node in nodes if node.type == "BSDF_PRINCIPLED")
    surface.inputs["Roughness"].default_value = ROUGHNESS
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    texture.interpolation = "Closest"
    material.node_tree.links.new(texture.outputs["Color"], surface.inputs["Base Color"])
    obj.data.materials.clear()
    obj.data.materials.append(material)
