"""Makes a prop's model: one light mesh of all its parts, without what nobody can see, and pictures painted for it: its colour, its bumps, how rough it is and how open to the sky."""
from pathlib import Path

import bpy  # Before bmesh, which only it brings.
import numpy as np
from mathutils import Vector as Point
from mathutils.bvhtree import BVHTree

import figure as sculptor
import grim
from atlas import covered, spread
from many import shared_out
from noise import blotches, cloudy
from paint import Coat, mix, rgb, rise
from part import Part, Prop, Stain, warped
from surfaces import MOSS, MOSS_DARK, SHINING, SURFACES, Place

GAP = 5
"""Between patches of the pictures, in points."""
SPOTS_APART, MOST_STEPS = 0.30, 7
"""How far apart the spots of a big face are that are looked for, in metres, and how many of them there are at most from its middle to its edge."""
BATCH = 6000
"""Spots painted at a time."""
STEEPEST = 1.4
"""The steepest slope a bump may have."""
QUALITY = 84
"""How finely the pictures are kept, of 100."""
SHADE_SAMPLES = 40
SHADE_TINT = np.array([0.42, 0.35, 0.33], np.float32)
"""What a colour is multiplied by where it is shut in."""
UNSEEN_WEIGHT, SEEN_WEIGHT = 0.55, 1.0
"""How finely what is hardly ever seen is painted, and what is seen from everywhere."""
OFF = 0.003
"""How far off a face its sight of the sky is tried from, in metres."""
EARTH, EARTH_DARK, GRIME = rgb("#4a3a2b"), rgb("#271c14"), rgb("#1a1310")


class Whole:
    """All of a prop's parts as one mesh: arrays by point, by face and by face's corner."""

    def __init__(self, parts: list[Part]) -> None:
        self.parts = parts
        first = np.concatenate([[0], np.cumsum([len(part.points) for part in parts])])
        self.points = np.concatenate([part.points for part in parts])
        self.own = np.concatenate([part.own for part in parts])
        self.faces, self.uvs = [], []
        owner, axes, chart = [], [], []
        charts = 0
        for index, (part, start) in enumerate(zip(parts, first)):
            for face, patch, turn, number in zip(part.faces, part.uvs, part.axes, part.charts):
                # Fans of triangles for what has more corners than four: bumps need to know which way a picture lies on each.
                for held in [range(len(face))] if len(face) <= 4 else [(0, corner, corner + 1) for corner in range(1, len(face) - 1)]:
                    self.faces.append(tuple(int(face[corner] + start) for corner in held))
                    self.uvs.append(patch[list(held)].copy())
                    owner.append(index)
                    axes.append(turn)
                    chart.append(number + charts)
            charts += int(part.charts.max()) + 1
        self.part, self.axes, self.chart = np.array(owner), np.array(axes, np.float32), np.array(chart)

    def keep(self, kept: np.ndarray) -> None:
        """Drops the other faces, and gives each patch they cut in two a number for each piece."""
        chosen = np.flatnonzero(kept)
        self.faces, self.uvs = [self.faces[index] for index in chosen], [self.uvs[index] for index in chosen]
        self.part, self.axes, self.chart = self.part[chosen], self.axes[chosen], self.chart[chosen]
        self.chart = np.unique(self.chart, return_inverse=True)[1]


def write(prop: Prop, size: tuple[float, float, float], out: Path) -> int:
    """Writes a prop as a GLB of just this width, depth and height, standing on its footprint's middle; gives how many triangles it has."""
    whole = Whole(standing(prop, size))
    seen = np.ones(len(whole.faces), np.float32) if prop.comes_apart else sight_of_sky(whole, sky_ways(prop.from_below), prop)
    whole.keep(seen > 0)
    texel = pack(whole, seen[seen > 0], prop.side)
    thing = mesh_of(whole, out.stem)
    openness = np.ones((prop.side, prop.side), np.float32) if prop.comes_apart else shading(thing, prop)
    pictures = painted(whole, thing, openness, prop, texel)
    thing.data.materials.clear()
    thing.data.materials.append(sculptor.material_of(sculptor.images_of(pictures, out.stem), out.stem))
    out.parent.mkdir(parents=True, exist_ok=True)
    sculptor.select([thing])
    bpy.ops.export_scene.gltf(filepath=str(out), use_selection=True, export_format="GLB", export_image_format="JPEG", export_image_quality=QUALITY, export_tangents=True, export_animations=False, export_yup=True)
    return sum(len(face.vertices) - 2 for face in thing.data.polygons)


def standing(prop: Prop, size: tuple[float, float, float]) -> list[Part]:
    """A prop's parts bent as it is, drawn to this width and depth, and as high above the ground."""
    parts = [warped(part, prop.warp) if prop.warp else part for part in prop.parts]
    points = np.concatenate([part.points for part in parts])
    low, high = points.min(0), points.max(0)
    middle = np.zeros(3, np.float32) if prop.keeps_middle else np.array(((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, 0), np.float32)
    scale = np.array(size, np.float32) / (high[0] - low[0], high[1] - low[1], high[2])
    return [part.but(points=(part.points - middle) * scale) for part in parts]


def sky_ways(from_below: bool) -> np.ndarray:
    """The ways a player may look from: all round, from low over the ground, or from under it, to straight above."""
    rings = [(0.2, 14), (0.55, 12), (0.95, 8), (1.35, 4)] + [(-0.1, 24), (-0.35, 14)] * from_below
    ways = [(np.cos(turn) * np.cos(lift), np.sin(turn) * np.cos(lift), np.sin(lift)) for lift, count in rings for turn in np.linspace(0, 2 * np.pi, count, endpoint=False) + lift]
    return np.array(ways, np.float32)


def looked_for(corners: np.ndarray) -> np.ndarray:
    """The spots of a face that are looked for: its middle, near its corners, and between them every so often, so that a wall whose middle and corners are covered isn't taken for hidden."""
    middle = corners.mean(0)
    spots = [middle[None], middle * 0.12 + corners * 0.88]
    steps = min(int(np.ptp(corners, 0).max() / SPOTS_APART), MOST_STEPS)
    if steps > 1:
        first, second = 0.94 / steps * np.array([(one, other) for one in range(steps + 1) for other in range(steps + 1 - one) if one + other], np.float32).T[..., None]
        spots += [middle + first * (corner - middle) + second * (after - middle) for corner, after in zip(corners, np.roll(corners, -1, 0))]
    return np.concatenate(spots)


def sight_of_sky(whole: Whole, ways: np.ndarray, prop: Prop) -> np.ndarray:
    """From how many of these ways each face can be seen at all, as a share; what lies under the ground, only through a hole in it."""
    aims = [Point(way) for way in ways.tolist()]
    tree = BVHTree.FromPolygons([Point(point) for point in whole.points.tolist()], whole.faces, all_triangles=False)

    def is_over_ground(spot: np.ndarray, way: np.ndarray) -> bool:
        if spot[2] > -0.01:
            return True
        return prop.hole is not None and way[2] > 0 and bool((np.abs((spot - way * spot[2] / way[2])[:2] - prop.hole_at) < prop.hole).all())

    def look(part: slice) -> np.ndarray:
        shares = np.zeros(part.stop - part.start, np.float32)
        for place, index in enumerate(range(part.start, part.stop)):
            corners = whole.points[list(whole.faces[index])]
            out = np.cross(corners[1] - corners[0], corners[-1] - corners[0]) + np.cross(corners[2] - corners[1], corners[0] - corners[1])
            out /= max(np.linalg.norm(out), 1e-12)
            spots = looked_for(corners)
            facing = ways @ out
            for way, aim, front in zip(ways, aims, facing):
                off = out * (OFF if front > 0 else -OFF)
                if abs(front) > 0.02 and any(tree.ray_cast(Point(spot + off), aim)[0] is None for spot in spots if is_over_ground(spot, way)):
                    shares[place] += 1
        return shares / len(ways)

    count = len(whole.faces)
    return np.concatenate(shared_out(look, [slice(start, min(start + 200, count)) for start in range(0, count, 200)]))


def pack(whole: Whole, seen: np.ndarray, side: int) -> float:
    """Lays all patches side by side in a square picture, as large as fit, finer where more is seen; gives how many metres a point of the picture covers at its finest."""
    count = whole.chart.max() + 1
    low, high = np.full((count, 2), 1e9), np.full((count, 2), -1e9)
    often = np.zeros(count)
    for face, (chart, patch) in enumerate(zip(whole.chart, whole.uvs)):
        low[chart], high[chart] = np.minimum(low[chart], patch.min(0)), np.maximum(high[chart], patch.max(0))
        often[chart] = max(often[chart], seen[face])
    part_of = np.zeros(count, np.int64)
    part_of[whole.chart] = whole.part
    weight = (UNSEEN_WEIGHT + (SEEN_WEIGHT - UNSEEN_WEIGHT) * np.clip(often / 0.3, 0, 1)) * np.array([whole.parts[index].fineness for index in part_of])
    sizes = (high - low) * weight[:, None]
    upright = sizes[:, 1] > sizes[:, 0]
    sizes[upright] = sizes[upright][:, ::-1]
    order = np.argsort(-sizes[:, 1])
    fits, too_much = 1.0, 20000.0
    places = None
    for _ in range(26):
        tried = (fits + too_much) / 2
        found = shelved(np.ceil(sizes[order] * tried).astype(int) + GAP, side)
        if found is None:
            too_much = tried
        else:
            fits, places = tried, found
    corner = np.zeros((count, 2))
    corner[order] = places
    for face, chart in enumerate(whole.chart):
        flat = (whole.uvs[face] - low[chart]) * weight[chart] * fits
        if upright[chart]:
            flat = np.stack([flat[:, 1], (high[chart, 0] - low[chart, 0]) * weight[chart] * fits - flat[:, 0]], -1)
        whole.uvs[face] = ((corner[chart] + GAP / 2 + flat) / side).astype(np.float32)
    return 1 / fits


def shelved(sizes: np.ndarray, side: int) -> np.ndarray | None:
    """Where each of these boxes, the highest first, goes on shelves across a square; None if they don't fit."""
    if sizes[:, 0].max() > side:
        return None
    shelves: list[list[int]] = []
    places = np.zeros(sizes.shape)
    top = 0
    for index, (wide, high) in enumerate(sizes.tolist()):
        shelf = next((shelf for shelf in shelves if shelf[1] + wide <= side), None)
        if shelf is None:
            if top + high > side:
                return None
            shelf = [top, 0]
            shelves.append(shelf)
            top += high
        places[index] = (shelf[1], shelf[0])
        shelf[1] += wide
    return places


def mesh_of(whole: Whole, name: str) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(whole.points.tolist(), [], whole.faces)
    layer = mesh.uv_layers.new(name="UVMap")
    layer.uv.foreach_set("vector", np.concatenate(whole.uvs).astype(np.float32).ravel())
    smooth = np.array([whole.parts[index].smooth for index in whole.part])
    mesh.polygons.foreach_set("use_smooth", smooth)
    thing = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(thing)
    mesh.set_sharp_from_angle(angle=1.0)
    return thing


def shading(thing: bpy.types.Object, prop: Prop) -> np.ndarray:
    """How open to the sky each point of the picture is, from 0 to 1, standing on the ground."""
    side = prop.side
    ground = ground_round(prop.hole)
    image = bpy.data.images.new("shade", side, side, alpha=False, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    material = bpy.data.materials.new("shade")
    material.use_nodes = True
    node = material.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = image
    material.node_tree.nodes.active = node
    thing.data.materials.append(material)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = SHADE_SAMPLES
    scene.world = scene.world or bpy.data.worlds.new("world")
    scene.world.light_settings.distance = prop.shade_reach
    sculptor.select([thing])
    bpy.ops.object.bake(type="AO", margin=GAP, margin_type="EXTEND", use_clear=True)
    values = np.empty(side * side * 4, np.float32)
    image.pixels.foreach_get(values)
    bpy.data.objects.remove(ground)
    return values.reshape(side, side, 4)[..., 0]


def ground_round(hole: tuple[float, float] | None) -> bpy.types.Object:
    """The ground a prop stands on, as far as matters, open where its hole is."""
    far, under = 30.0, -0.002
    wide, long = hole or (0.0, 0.0)
    across, along_it = (-far, -wide, wide, far), (-far, -long, long, far)
    corners = [(x, y, under) for y in along_it for x in across]
    squares = [(at, at + 1, at + 5, at + 4) for row in range(3) for at in range(4 * row, 4 * row + 3) if (at != 5 or hole is None)]
    mesh = bpy.data.meshes.new("ground")
    mesh.from_pydata(corners, [], squares)
    ground = bpy.data.objects.new("ground", mesh)
    bpy.context.scene.collection.objects.link(ground)
    return ground


def painted(whole: Whole, thing: bpy.types.Object, openness: np.ndarray, prop: Prop, texel: float) -> dict[str, np.ndarray]:
    """The prop's colour, normal and surface (shade, roughness, metal) pictures, and its glow where anything glows."""
    side = prop.side
    mesh = thing.data
    mesh.calc_loop_triangles()
    mesh.calc_tangents()
    loops = len(mesh.loops)
    vertex = sculptor.values_of(mesh.loops, "vertex_index", loops, np.int32)
    normal, tangent = (sculptor.values_of(mesh.loops, name, 3 * loops).reshape(-1, 3) for name in ("normal", "tangent"))
    hand = sculptor.values_of(mesh.loops, "bitangent_sign", loops)
    uv = sculptor.values_of(mesh.uv_layers.active.data, "uv", 2 * loops).reshape(-1, 2)
    corners = np.array([triangle.loops for triangle in mesh.loop_triangles])
    face_of = np.array([triangle.polygon_index for triangle in mesh.loop_triangles])
    rows, columns, triangle, shares = covered(uv[corners], side)
    order = np.lexsort((triangle, np.array([whole.parts[index].clay is not None for index in whole.part[face_of[triangle]]])))
    rows, columns, triangle, shares = rows[order], columns[order], triangle[order], shares[order]

    def at_spots(values: np.ndarray, part: slice) -> np.ndarray:
        return (values[corners[triangle[part]]] * shares[part][:, :, None]).sum(1)

    def paint_part(part: slice) -> tuple[np.ndarray, ...]:
        faces = face_of[triangle[part]]
        own, there = at_spots(whole.own[vertex], part), at_spots(whole.points[vertex], part)
        up, along = unit_rows(at_spots(normal, part)), unit_rows(at_spots(tangent, part))
        open_there = np.clip(openness[rows[part], columns[part]], 0, 1)
        coat, out = coated(whole, faces, own, there, up, open_there, prop, texel)
        across = np.cross(up, along) * hand[corners[triangle[part]][:, 0]][:, None]
        lit = np.stack([(out * way).sum(-1) for way in (along, across, up)], -1)
        shaded = coat.colour * (SHADE_TINT + (1 - SHADE_TINT) * open_there[:, None])
        glow = np.asarray(coat.glow)[:, None]
        return np.where(glow > 0.05, coat.colour, shaded), lit, np.stack([open_there, coat.rough, coat.metal], -1), coat.colour * glow, np.repeat(np.asarray(coat.relief)[:, None], 3, 1)

    done = shared_out(paint_part, [slice(start, min(start + BATCH, len(rows))) for start in range(0, len(rows), BATCH)])
    pictures, filled = {}, np.zeros((side, side), bool)
    filled[rows, columns] = True
    for name, parts, empty in zip(("colour", "normal", "surface", "glow", "relief"), zip(*done), ((0, 0, 0), (0, 0, 1), (1, 1, 0), (0, 0, 0), (0, 0, 0))):
        picture = np.zeros((side, side, 3), np.float32) + np.array(empty, np.float32)
        picture[rows, columns] = np.concatenate(parts)
        pictures[name] = picture
    metres = np.ones((side, side), np.float32)
    metres[rows, columns] = point_sizes(whole.points[vertex][corners], uv[corners] * side)[triangle]
    pictures["normal"] = bumped(pictures["normal"], spread(pictures.pop("relief"), filled)[..., 0], metres)
    if not pictures["glow"].any():
        del pictures["glow"]
    whole_pictures = {name: spread(np.clip(picture, 0, 1), filled) for name, picture in pictures.items()}
    return {**whole_pictures, "surface": halved(whole_pictures["surface"])}


def halved(picture: np.ndarray) -> np.ndarray:
    """The picture at half its width and height: shade, roughness and metal change too softly for the difference to show."""
    side = len(picture) // 2
    return picture.reshape(side, 2, side, 2, 3).mean((1, 3))


def point_sizes(places: np.ndarray, flat: np.ndarray) -> np.ndarray:
    """How many metres a point of the picture is wide on each triangle, whose corners stand at `places` and lie `flat` in the picture."""
    real = np.linalg.norm(np.cross(places[:, 1] - places[:, 0], places[:, 2] - places[:, 0]), axis=-1)
    one, two = flat[:, 1] - flat[:, 0], flat[:, 2] - flat[:, 0]
    return np.sqrt(real / np.maximum(np.abs(one[:, 0] * two[:, 1] - one[:, 1] * two[:, 0]), 1e-9)).astype(np.float32)


def bumped(normal: np.ndarray, relief: np.ndarray, metres: np.ndarray) -> np.ndarray:
    """The normal picture with the slopes of the relief worked in, as a picture keeps them."""
    slopes = [np.clip((np.roll(relief, -1, axis) - np.roll(relief, 1, axis)) / (2 * metres), -STEEPEST, STEEPEST) for axis in (1, 0)]
    tilted = normal - np.stack([*slopes, np.zeros_like(relief)], -1)
    tilted[..., 2] = np.maximum(tilted[..., 2], 0.05)
    return tilted / np.linalg.norm(tilted, axis=-1, keepdims=True) * 0.5 + 0.5


def coated(whole: Whole, faces: np.ndarray, own: np.ndarray, there: np.ndarray, up: np.ndarray, openness: np.ndarray, prop: Prop, texel: float) -> tuple[Coat, np.ndarray]:
    """What the surface is like at these spots, and which way is out of it, as sculpted, without its bumps."""
    count = len(own)
    owners = whole.part[faces]
    axes = whole.axes[faces]
    grain, out = np.tile(np.array((1, 0, 0), np.float32), (count, 1)), up.copy()
    shares: dict[str, np.ndarray] = {}
    for index in np.unique(owners):
        part, mine = whole.parts[index], owners == index
        if part.clay is None:
            shares.setdefault(part.paint, np.zeros(count, np.float32))[mine] = 1
            continue
        out[mine] = np.einsum("nij,nj->ni", axes[mine], part.clay.outward(own[mine], 0.01))
        by_form = part.clay.shares(own[mine], part.blend)
        grain[mine] = sum(by_form[:, place, None] * form.grain_at(own[mine]) for place, form in enumerate(part.clay.forms))
        for place, form in enumerate(part.clay.forms):
            shares.setdefault(form.paint, np.zeros(count, np.float32))[mine] += by_form[:, place]
    grain = unit_rows(grain)
    scales = np.array([part.scale for part in whole.parts], np.float32)[owners][:, None]
    seeds = np.array([part.seed for part in whole.parts])[owners]
    half = np.array([part.half for part in whole.parts], np.float32)[owners]
    rounded = np.array([part.rounded for part in whole.parts], np.float32)[owners]
    apart = np.stack([seeds % 97 * 1.37, seeds % 89 * 2.11, seeds % 83 * 0.73], -1).astype(np.float32)
    spots = Place(own * scales + apart, unit_rows(np.einsum("nji,nj->ni", axes, out)), grain, own, there, out, half, seeds, texel)
    coat = blended(spots, shares)
    coat.relief = coat.relief - worn_round(spots, rounded, texel)
    return weathered(coat, there, out, openness, prop, shares), out


def blended(spots: Place, shares: dict[str, np.ndarray]) -> Coat:
    """Each spot's paint, or its paints by their shares where clays meet."""
    count = len(spots.at)
    colour = np.zeros((count, 3), np.float32)
    rough, metal, relief, glow = (np.zeros(count, np.float32) for _ in range(4))
    for name, share in shares.items():
        used = share > 0.01
        if used.any():
            coat, part = SURFACES[name](spots.those(used)), share[used]
            colour[used] += coat.colour * part[:, None]
            for total, value in ((rough, coat.rough), (metal, coat.metal), (relief, coat.relief), (glow, coat.glow)):
                total[used] += value * part
    return Coat(colour, rough, metal, relief, glow)


def worn_round(spots: Place, rounded: np.ndarray, texel: float) -> np.ndarray:
    """How far a part's surface falls away toward its edges, which wear has rounded."""
    reach = np.where(rounded > 0, np.maximum(rounded, 1.5 * texel), 1)
    near = np.clip(1 - spots.edge / reach, 0, 1)
    return np.where(rounded > 0, 0.55 * reach * near * near, 0)


def weathered(coat: Coat, there: np.ndarray, out: np.ndarray, openness: np.ndarray, prop: Prop, shares: dict[str, np.ndarray]) -> Coat:
    """What years outdoors in Hell do to anything: grime in every corner, earth splashed up its foot, moss on its back, blood and soot where they were spilt."""
    dull = 1 - np.minimum(sum((share for name, share in shares.items() if name in SHINING), np.zeros(len(there), np.float32)), 1)
    colour, rough = coat.colour, np.asarray(coat.rough)
    grime = rise(openness + 0.35 * (cloudy(there, 0.12, 301) - 0.5), 0.62, 0.12) * dull
    colour = mix(colour, GRIME, 0.52 * grime)
    if prop.mud > 0:
        height = there[:, 2] + prop.mud * 1.3 * (cloudy(there * (1, 1, 0.45), 0.12, 302, 4) - 0.5)
        mud = rise(height, prop.mud, prop.mud * 0.1) * dull
        colour = mix(colour, mix(EARTH_DARK, EARTH, blotches(there, 0.05, 303)), 0.85 * mud)
    if prop.moss > 0:
        grown = rise(cloudy(there, 0.22, 304, 4) + 0.45 * (out[:, 2] - 0.6) + 0.10 * (0.6 - openness), 0.78 - 0.45 * prop.moss, 0.92 - 0.45 * prop.moss) * dull
        colour = mix(colour, mix(MOSS_DARK, MOSS, blotches(there, 0.03, 305)), 0.85 * grown)
    for stain in prop.stains:
        colour, rough = STAINS[stain.kind](stain, colour, rough, there, dull)
    return Coat(colour, rough, coat.metal, coat.relief, coat.glow)


def near_stain(stain: Stain, there: np.ndarray) -> np.ndarray:
    return 1.15 - np.linalg.norm((there - np.array(stain.at, np.float32)) / np.array(stain.size, np.float32), axis=-1)


def blood(stain: Stain, colour: np.ndarray, rough: np.ndarray, there: np.ndarray, dull: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Blood thrown over a place and run down from it."""
    near = near_stain(stain, there)
    size = max(min(stain.size) * 0.35, 0.05)
    share = rise(near + 1.2 * (cloudy(there * (1, 1, 0.35), size, 311, 4) - 0.5), 0.40, 0.56)
    share = np.maximum(share, rise(blotches(there, size * 0.35, 312), 0.80, 0.88) * rise(near, 0, 0.5)) * dull
    return mix(colour, mix(grim.BLOOD_OLD, grim.BLOOD, cloudy(there, size * 0.6, 313)), 0.88 * share), rough * (1 - 0.35 * share)


def soot(stain: Stain, colour: np.ndarray, rough: np.ndarray, there: np.ndarray, dull: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    share = rise(near_stain(stain, there) + 0.7 * (cloudy(there * (1, 1, 0.5), 0.18, 321, 4) - 0.5), 0.05, 0.75) * dull
    return mix(colour, np.array((0.045, 0.038, 0.034), np.float32), 0.90 * share), rough


STAINS = {"blood": blood, "soot": soot}


def unit_rows(ways: np.ndarray) -> np.ndarray:
    return (ways / np.maximum(np.linalg.norm(ways, axis=-1, keepdims=True), 1e-9)).astype(np.float32)
