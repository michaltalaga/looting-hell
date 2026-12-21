"""Cleans a figure Pixal3D made: turns it to face the game's front, welds it, rebuilds it as one closed surface, cuts it to
a triangle budget (the head and thin parts such as fingers least), drops cloth that no ray from outside can reach, gives it fresh texture space and bakes
the model's own colours onto it, so the cut leaves no torn seams.

The head was smoothed about a centimetre while the views were drawn in ink, which Pixal3D carved into the face as fins and
grooves. The views have had no ink since, and the smoothing only opened a hole in the top of a hood and a notch in a beard
(2026-12-21), so the head keeps Pixal3D's shape.

Usage: blender --background --python clean_figure.py -- <pixal3d.glb> <out.glb>
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))

import bpy  # noqa: E402
import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
from mathutils.kdtree import KDTree  # noqa: E402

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
THIN_CUT_READINESS = 0.1  # thin free parts (fingers, claws, a braid) turned boxy at the head's readiness or more
THIN_SAMPLE = 6  # every this many vertices of the solid is tested for a thin part; the rest take their nearest one's answer
THIN_MOST = 0.03  # a part thicker than this share of the height is a limb or a body, not a finger
THIN_RAYS = 8
THIN_REACH = 0.75  # a ray across a thin part leaves it within this many of its thicknesses, whichever way round it goes
CUT_READINESS = "cut_readiness"
HEAD_UV_SCALE = 4.0  # the head's texture islands are this many times larger, in each direction, than the rest's
UV_ANGLE = 1.15
UV_MARGIN = 0.002  # the gap between texture islands, as a share of the texture's width (2 px at 1024)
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


def hits_along(tree: BVHTree, start: Vector, direction: Vector, count: int) -> list[float]:
    hits = []
    point = start
    for _ in range(count):
        hit, _, _, _ = tree.ray_cast(point, direction)
        if hit is None:
            break
        hits.append((hit - start).length)
        point = hit + direction * WELD
    return hits


def longest_way_along(tree: BVHTree, middle: Vector, normal: Vector) -> Vector:
    """The direction along the surface in which the part runs furthest: a finger's own line."""
    across = normal.orthogonal().normalized()
    other = normal.cross(across)
    ways = [across * math.cos(math.pi * k / THIN_RAYS) + other * math.sin(math.pi * k / THIN_RAYS) for k in range(THIN_RAYS)]

    def reach(way: Vector) -> float:
        return sum(ray_reach(tree, middle, side) for side in (way, -way))

    return max(ways, key=reach)


def ray_reach(tree: BVHTree, start: Vector, direction: Vector) -> float:
    hit = tree.ray_cast(start, direction)
    return math.inf if hit[0] is None else hit[3]


def is_thin_part(tree: BVHTree, vertex: bmesh.types.BMVert, height: float) -> bool:
    """A finger, claw or braid: thin, and closed all the way round its own line, where a fold of cloth runs on into the
    cloth beside it. Pixal3D's surfaces are thin shells, so a ray in from the surface crosses the shell's inner side,
    the hollow and the far side: the third crossing is the part's thickness."""
    normal = vertex.normal
    hits = hits_along(tree, vertex.co - normal * WELD, -normal, 3)
    if len(hits) < 3 or hits[2] > THIN_MOST * height:
        return False
    thickness = hits[2]
    middle = vertex.co - normal * (thickness / 2)
    side = longest_way_along(tree, middle, normal).cross(normal).normalized()
    ring = [normal * math.cos(2 * math.pi * k / THIN_RAYS) + side * math.sin(2 * math.pi * k / THIN_RAYS) for k in range(THIN_RAYS)]
    return all(ray_reach(tree, middle, way) < THIN_REACH * thickness for way in ring)


def thin_parts(figure: bpy.types.Object) -> list[int]:
    """The vertices of thin free parts, tested on every few vertices and spread to the rest by nearness."""
    _, height = height_of(figure)
    bm = bmesh.new()
    bm.from_mesh(figure.data)
    bm.normal_update()
    tree = BVHTree.FromBMesh(bm)
    tested = list(bm.verts)[::THIN_SAMPLE]
    nearest = KDTree(len(tested))
    for i, vertex in enumerate(tested):
        nearest.insert(vertex.co, i)
    nearest.balance()
    thin = [is_thin_part(tree, vertex, height) for vertex in tested]
    bm.free()
    found = [v.index for v in figure.data.vertices if thin[nearest.find(v.co)[1]]]
    print("thin part vertices", len(found))
    return found


def mark_cut_readiness(figure: bpy.types.Object) -> None:
    """How readily the cut takes each vertex: the head and thin free parts are kept finer than the rest."""
    top, height = height_of(figure)
    group = figure.vertex_groups.new(name=CUT_READINESS)
    group.add(list(range(len(figure.data.vertices))), 1.0, "REPLACE")
    group.add([v.index for v in figure.data.vertices if v.co.z > top - HEAD_SHARE * height], HEAD_CUT_READINESS, "REPLACE")
    group.add(thin_parts(figure), THIN_CUT_READINESS, "REPLACE")


def cut_to(figure: bpy.types.Object, triangles: int) -> None:
    cut = figure.modifiers.new("cut", "DECIMATE")
    cut.ratio = min(1.0, triangles / blib.triangles(figure))
    cut.use_collapse_triangulate = True
    cut.vertex_group = CUT_READINESS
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
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", shape_method="CONCAVE", margin=UV_MARGIN)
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
    mark_cut_readiness(figure)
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
