"""Cleans a figure Pixal3D made: turns it to face the game's front, welds it, rebuilds it as one closed surface, smooths
the dents and fins it carves into the head, cuts it to a triangle budget (the head least), drops cloth that no ray from outside
can reach, gives it fresh texture space and bakes the model's own colours onto it, so the cut leaves no torn seams.

Pixal3D reads a drawing's dark ink as depth: a hair strand or a shaded cheek in the views becomes a groove across the
face, the eyes become holes and a drawn eyebrow a fin, which light turns into dark bands (Mad Meg's rioter, 2026-12-21).
The face is painted on anyway, so the head is smoothed over about a centimetre, which flattens fins, and its dents are
filled up to the surface smoothed over a few centimetres, leaving what stands out broadly (the nose, the brows) as it is.

Usage: blender --background --python clean_figure.py -- <pixal3d.glb> <out.glb>
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

import bpy  # noqa: E402
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from scipy import sparse  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402

import blib  # noqa: E402

TURN = math.radians(180)  # Pixal3D's figures face away from the game's front
TRIANGLES = 7400
TEXTURE = 1024
WELD = 1e-5
VOXEL_SHARE = 0.004  # the remesh's voxel as a share of the height, unless the thinnest walls need finer
VOXEL_PER_WALL = 0.6  # generated cloth is a closed shell a few mm thick; a coarser voxel breaks it into stripes
THIN_WALL_SHARE = 0.1  # the wall thickness this share of walls is thinner than counts as the thinnest
WALL_LINES = 40
WALL_HITS = 40
RAYS = 160
VISIBLE_SHARE = 0.03  # a face that fewer than this share of rays from outside reach is hidden cloth
MOST_HIDDEN = 0.75  # at most this share of the cut is planned to be dropped as hidden
FOLD_HOLE_EDGES = 8  # a hole left by dropped faces with at most this many edges was a fold, not a layer under cloth
RAY_START = 1e-4
FACING = 0.05
GOLDEN_ANGLE = 2.399963
HEAD_SHARE = 0.14  # the top of the figure that keeps more triangles and more texture
HEAD_CUT_READINESS = 0.25  # 1 is cut as readily as the rest, 0 never
FIN_WIDTH_SHARE = 0.006  # the head is smoothed over about this share of the height (1 cm on a man), which flattens fins
SMOOTH_FADE_SHARE = 0.03  # below the head, the smoothing fades out over this share of the height
SMOOTH_MAX_ROUNDS = 1200
SMOOTH_STEP = 0.5  # each round moves a point this far toward its neighbours' middle
HEAD_UV_SCALE = 2.0  # the head's texture islands are this many times larger, in each direction, than the rest's
UV_ANGLE = 1.15
UV_MARGIN = 0.004
BAKE_CAGE = 0.01
BAKE_REACH = 0.03
BAKE_MARGIN = 8
ROUGHNESS = 0.9
JPEG_QUALITY = 90


def imported_mesh(path: str) -> bpy.types.Object:
    blib.reset_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    model = next(obj for obj in bpy.data.objects if obj.type == "MESH")
    bpy.context.view_layer.update()
    model.data.transform(Matrix.Rotation(TURN, 4, "Z") @ model.matrix_world)
    model.parent = None
    model.matrix_world = Matrix.Identity(4)
    for obj in [obj for obj in bpy.data.objects if obj is not model]:
        bpy.data.objects.remove(obj, do_unlink=True)
    return model


def welded_copy(model: bpy.types.Object) -> bpy.types.Object:
    figure = blib.duplicate(model, "figure")
    bm = bmesh.new()
    bm.from_mesh(figure.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=WELD)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(figure.data)
    bm.free()
    while figure.data.uv_layers:
        figure.data.uv_layers.remove(figure.data.uv_layers[0])
    figure.data.materials.clear()
    return figure


def walls_along(tree: BVHTree, start: Vector, direction: Vector) -> list[float]:
    walls = []
    entry = None
    for _ in range(WALL_HITS):
        hit, normal, _, _ = tree.ray_cast(start, direction)
        if hit is None:
            break
        if normal.dot(direction) < 0:
            entry = hit
        elif entry is not None:
            walls.append((hit - entry).length)
            entry = None
        start = hit + direction * WELD
    return walls


def thinnest_wall(obj: bpy.types.Object) -> float | None:
    """How thick the model's thin parts are, from lines cast through it from the front and the side."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    tree = BVHTree.FromBMesh(bm)
    lo = Vector([min(v.co[i] for v in bm.verts) for i in range(3)])
    hi = Vector([max(v.co[i] for v in bm.verts) for i in range(3)])
    bm.free()
    walls = []
    for i in range(WALL_LINES):
        for j in range(WALL_LINES):
            across = (i + 0.5) / WALL_LINES
            z = lo.z + (hi.z - lo.z) * (j + 0.5) / WALL_LINES
            walls += walls_along(tree, Vector((lo.x + (hi.x - lo.x) * across, lo.y - 1, z)), Vector((0, 1, 0)))
            walls += walls_along(tree, Vector((lo.x - 1, lo.y + (hi.y - lo.y) * across, z)), Vector((1, 0, 0)))
    walls.sort()
    return walls[int(len(walls) * THIN_WALL_SHARE)] if walls else None


def height_of(obj: bpy.types.Object) -> tuple[float, float]:
    zs = [v.co.z for v in obj.data.vertices]
    return max(zs), max(zs) - min(zs)


def remesh_solid(figure: bpy.types.Object) -> None:
    _, height = height_of(figure)
    wall = thinnest_wall(figure)
    voxel = height * VOXEL_SHARE if wall is None else min(height * VOXEL_SHARE, wall * VOXEL_PER_WALL)
    print("thinnest walls", None if wall is None else round(wall * 1000, 2), "mm; voxel", round(voxel * 1000, 2), "mm")
    remesh = figure.modifiers.new("solid", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = voxel
    remesh.adaptivity = 0
    blib.apply_modifier(figure, "solid")


class HeadSurface:
    """The head's points, how much each belongs to it (fading out below it), and who each one's neighbours are."""

    def __init__(self, figure: bpy.types.Object) -> None:
        mesh = figure.data
        count = len(mesh.vertices)
        places = np.empty(count * 3, np.float64)
        mesh.vertices.foreach_get("co", places)
        self.all_places = places.reshape(count, 3)
        top, self.height = height_of(figure)
        fade = SMOOTH_FADE_SHARE * self.height
        weight = np.clip((self.all_places[:, 2] - (top - HEAD_SHARE * self.height - fade)) / fade, 0, 1)
        self.region = np.nonzero(weight > 0)[0]
        self.weight = weight[self.region][:, None]
        index = np.full(count, -1)
        index[self.region] = np.arange(len(self.region))
        ends = np.empty(len(mesh.edges) * 2, np.int64)
        mesh.edges.foreach_get("vertices", ends)
        ends = index[ends.reshape(-1, 2)]
        ends = ends[(ends >= 0).all(1)]
        size = len(self.region)
        links = sparse.coo_matrix((np.ones(2 * len(ends)), (np.concatenate([ends[:, 0], ends[:, 1]]), np.concatenate([ends[:, 1], ends[:, 0]]))), shape=(size, size)).tocsr()
        self.average = sparse.diags(1 / np.maximum(np.asarray(links.sum(1)).ravel(), 1)) @ links
        self.places = self.all_places[self.region].copy()
        self.edge = np.linalg.norm(self.places[ends[:, 0]] - self.places[ends[:, 1]], axis=1).mean()

    def smoothed(self, width_share: float) -> np.ndarray:
        """The head smoothed over about this share of the figure's height: each round spreads a point over its neighbours,
        reaching about edge * sqrt(rounds * step)."""
        rounds = min(SMOOTH_MAX_ROUNDS, int((width_share * self.height / self.edge) ** 2 / SMOOTH_STEP))
        smooth = self.places.copy()
        for _ in range(rounds):
            smooth += SMOOTH_STEP * (self.average @ smooth - smooth)
        return smooth

    def write(self, figure: bpy.types.Object) -> None:
        self.all_places[self.region] = self.places
        figure.data.vertices.foreach_set("co", self.all_places.ravel())
        figure.data.update()


def smooth_head(figure: bpy.types.Object) -> None:
    """Flattens the thin fins Pixal3D makes of a drawing's sharp edges (an eyebrow). Its dents were filled too while the
    drawings had ink, but a crease (under the jaw) is a dent as well, and filling it from both sides pushed each side
    through the other: dark notches by the mouth (2026-12-21)."""
    head = HeadSurface(figure)
    head.places += (head.smoothed(FIN_WIDTH_SHARE) - head.places) * head.weight
    head.write(figure)
    print("head smoothed")


def head_kept_finer(figure: bpy.types.Object) -> str:
    top, height = height_of(figure)
    for group in list(figure.vertex_groups):
        figure.vertex_groups.remove(group)
    group = figure.vertex_groups.new(name="cut_readiness")
    group.add(list(range(len(figure.data.vertices))), 1.0, "REPLACE")
    group.add([v.index for v in figure.data.vertices if v.co.z > top - HEAD_SHARE * height], HEAD_CUT_READINESS, "REPLACE")
    return group.name


def cut_to(figure: bpy.types.Object, triangles: int) -> None:
    cut = figure.modifiers.new("cut", "DECIMATE")
    cut.ratio = min(1.0, triangles / blib.triangles(figure))
    cut.use_collapse_triangulate = True
    cut.vertex_group = head_kept_finer(figure)
    cut.vertex_group_factor = 1.0
    blib.apply_modifier(figure, "cut")
    print("cut to", len(figure.data.polygons), "faces")


def hidden_faces(bm: bmesh.types.BMesh) -> list:
    """Faces that fewer than a few of the rays from outside reach: cloth under other cloth."""
    rays = []
    for i in range(RAYS):
        z = 1 - 2 * (i + 0.5) / RAYS
        ring = math.sqrt(1 - z * z)
        rays.append(Vector((math.cos(GOLDEN_ANGLE * i) * ring, math.sin(GOLDEN_ANGLE * i) * ring, z)))
    tree = BVHTree.FromBMesh(bm)
    hidden = []
    for face in bm.faces:
        centre = face.calc_center_median()
        outward = [ray for ray in rays if ray.dot(face.normal) > FACING]
        escaped = sum(1 for ray in outward if tree.ray_cast(centre + ray * RAY_START, ray)[0] is None)
        if escaped < VISIBLE_SHARE * RAYS:
            hidden.append(face)
    return hidden


def hidden_share(figure: bpy.types.Object) -> float:
    """The share of the figure's faces that will be dropped as hidden, measured on a cut copy."""
    trial = blib.duplicate(figure, "trial")
    cut_to(trial, TRIANGLES * 2)
    bm = bmesh.new()
    bm.from_mesh(trial.data)
    share = len(hidden_faces(bm)) / max(1, len(bm.faces))
    bm.free()
    bpy.data.objects.remove(trial, do_unlink=True)
    print("hidden share", round(share, 3))
    return min(share, MOST_HIDDEN)


def drop_hidden_faces(figure: bpy.types.Object) -> None:
    """Cloth under other cloth (a dress behind an apron) is never seen but pokes through when the figure moves."""
    bm = bmesh.new()
    bm.from_mesh(figure.data)
    hidden = hidden_faces(bm)
    bmesh.ops.delete(bm, geom=hidden, context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    close_folds(bm)
    bm.to_mesh(figure.data)
    bm.free()
    print("hidden faces dropped", len(hidden))


def close_folds(bm: bmesh.types.BMesh) -> None:
    """The cut folds thin parts over (a finger across the palm): faces left inside the fold reach no ray, are dropped as
    hidden and leave a small hole. Cloth under cloth leaves a long open edge where it goes under, so only small holes
    are closed."""
    filled = bmesh.ops.holes_fill(bm, edges=[edge for edge in bm.edges if edge.is_boundary], sides=FOLD_HOLE_EDGES)["faces"]
    bmesh.ops.triangulate(bm, faces=filled)
    print("holes left by folds closed:", len(filled))


def smart_project() -> None:
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.uv.smart_project(angle_limit=UV_ANGLE, island_margin=UV_MARGIN)
    bpy.ops.object.mode_set(mode="OBJECT")


def unwrap(figure: bpy.types.Object) -> None:
    """Smart UV islands, the head's made apart from the body's and scaled up before packing, so it gets more texels."""
    blib.set_active(figure)
    top, height = height_of(figure)
    in_head = [face.center.z > top - HEAD_SHARE * height for face in figure.data.polygons]
    for wanted in (True, False):
        for face, head in zip(figure.data.polygons, in_head):
            face.select = head == wanted
        smart_project()
    uv = figure.data.uv_layers.active.data
    for face, head in zip(figure.data.polygons, in_head):
        if head:
            for loop in face.loop_indices:
                uv[loop].uv = uv[loop].uv * HEAD_UV_SCALE
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin=UV_MARGIN)
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_colours(model: bpy.types.Object, figure: bpy.types.Object) -> None:
    image = bpy.data.images.new("figure_colour", TEXTURE, TEXTURE)
    material = bpy.data.materials.new("figure")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = image
    nodes.active = texture
    material.node_tree.links.new(texture.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    nodes["Principled BSDF"].inputs["Roughness"].default_value = ROUGHNESS
    figure.data.materials.append(material)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 1
    bake = scene.render.bake
    bake.use_selected_to_active = True
    bake.cage_extrusion = BAKE_CAGE
    bake.max_ray_distance = BAKE_REACH
    bake.margin = BAKE_MARGIN
    blib.set_active(figure)
    model.select_set(True)
    for source in model.data.materials:
        as_paint(source)
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"})
    image.pack()


def as_paint(material: bpy.types.Material) -> None:
    """Pixal3D marks steel as metal, and a bake of the colour leaves metal black, as a metal surface has no colour of its
    own (its colour is what it reflects): so the man-at-arms' armour came out black. The fighter is drawn without
    reflections, so metal is baked as paint of its own colour."""
    principled = next((node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED"), None)
    if principled is None:
        return
    metallic = principled.inputs["Metallic"]
    for link in list(metallic.links):
        material.node_tree.links.remove(link)
    metallic.default_value = 0.0


def main(source: str, out: str) -> None:
    model = imported_mesh(source)
    figure = welded_copy(model)
    remesh_solid(figure)
    smooth_head(figure)
    # One cut, to as many more triangles as the hidden faces dropped next will take away: a second cut of an
    # already cut figure turned hands into blobs.
    cut_to(figure, round(TRIANGLES / (1 - hidden_share(figure))))
    blib.set_active(figure)
    bpy.ops.object.shade_smooth()
    drop_hidden_faces(figure)
    unwrap(figure)
    bake_colours(model, figure)
    bpy.data.objects.remove(model, do_unlink=True)
    for group in list(figure.vertex_groups):
        figure.vertex_groups.remove(group)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="JPEG", export_jpeg_quality=JPEG_QUALITY)
    print("clean figure", out, len(figure.data.polygons), "faces")


if __name__ == "__main__":
    main(*blib.script_args()[:2])
