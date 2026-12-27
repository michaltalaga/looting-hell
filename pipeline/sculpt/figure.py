"""Makes a figure from its clay in Blender: a light mesh with pictures painted from the clay, on the bones and with the moves of the figure it replaces."""
import tempfile
from collections.abc import Callable
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

import bpy  # Before bmesh, which only it brings.
import bmesh
import numpy as np
from bpy_extras.mesh_utils import mesh_linked_uv_islands

from atlas import Atlas, Corners
from forms import Clay
from paint import Paint
from ready import Ready
from skin import skin
from weights import Bones, bone_shares, owned_shares

GAP = 6
"""Between patches of the pictures, in points."""
CLEARANCE = 0.0045
"""How far flat faces stay off what a piece lies over, in metres."""
SHARP = 0.6
"""From how steep an angle an edge of a mesh made by hand stays sharp, in radians."""
LIFTS = 12
"""How many times faces that dip under it are lifted."""
SAMPLED = np.array([(a, b, 4 - a - b) for a in range(5) for b in range(5 - a)], np.float32) / 4
"""The places of a face that are looked at, as shares of its corners."""
Attention = Callable[[np.ndarray], np.ndarray]


@dataclass
class Piece:
    """A part of a figure with a surface of its own: its clay, and how it becomes a mesh."""

    clay: Clay
    mesh: str
    """The mesh of the model it goes into."""
    step: float = 0.005
    """The size of the cells the clay is drawn through, in metres."""
    triangles: int = 1000
    fineness: float = 1
    """How much finer than the rest of the figure it is painted."""
    stiff: bool = False
    """Each of its forms moves with its own bones alone, without bending into the next."""
    ready: Ready | None = None
    """A mesh of its own, rather than one drawn from the clay."""
    unseen: Callable[[np.ndarray], np.ndarray] | None = None
    """Which places of its surface nobody can ever see, such as the inside of a sleeve against the arm: they get no triangles."""
    end: tuple[np.ndarray, np.ndarray] | None = None
    """Where its mesh is cut off flat, open, and the way past which nothing is kept."""
    over: Callable[[np.ndarray], np.ndarray] | None = None
    """How far off places are from what it lies over, such as cloth over skin: its flat faces are lifted where they would let that through."""
    whole: Clay | None = None
    """What it is cut from, where its cut edge meets another model's: it is lit, painted and bent as a part of that, so that no edge shows there."""

    @property
    def uncut(self) -> Clay:
        return self.whole or self.clay

    @property
    def unlike_clay(self) -> bool:
        """Its mesh is too unlike its clay to be shaded and given relief by it."""
        return self.ready is not None and not self.ready.exact


class Modelled(Protocol):
    """What is made of clay and painted into one set of pictures: a whole figure, or one thing of a wardrobe."""

    pieces: list[Piece]
    paints: dict[str, Paint]
    side: int
    attention: Attention


@dataclass
class Figure:
    pieces: list[Piece]
    paints: dict[str, Paint]
    side: int = 1024
    """The pictures' width and height, in points."""
    attention: Attention = field(default=lambda points: np.ones(len(points)))
    """How much finer than the rest each point is made and painted: 1 is as fine as any, 2 twice."""
    size: float = 1.0
    """How large it is beside a man, for its shades."""


def make(figure: Figure, rig: Path, out: Path) -> None:
    """Writes the figure as a GLB, with the bones and moves of the model `rig`."""
    armature = load_rig(rig)
    bones = bones_of(armature)
    objects, pictures = modelled(figure, figure.size)
    material = material_with(pictures, out.stem)
    for made, piece in zip(objects, figure.pieces):
        made.data.materials.append(material)
        follow(made, shares_of(piece, points_of(made.data), bones))
    for name, mesh in joined(objects, figure.pieces).items():
        hang_on(mesh, armature)
        print(name, len(mesh.data.polygons), "triangles")
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_image_format="JPEG", export_image_quality=90, export_tangents=True, export_animation_mode="ACTIONS", export_force_sampling=False, export_yup=True)


def bones_of(armature: bpy.types.Object) -> Bones:
    return {bone.name: (np.array(bone.head_local, np.float32), np.array(bone.tail_local, np.float32)) for bone in armature.data.bones}


def hang_on(thing: bpy.types.Object, armature: bpy.types.Object) -> None:
    """Has a mesh whose points are tied to bones move with these."""
    thing.parent = armature
    thing.modifiers.new("bones", "ARMATURE").object = armature


def joined(objects: list[bpy.types.Object], pieces: list[Piece]) -> dict[str, bpy.types.Object]:
    """The pieces' meshes joined into those they go into, by name."""
    names = dict.fromkeys(piece.mesh for piece in pieces)
    return {name: join([made for made, piece in zip(objects, pieces) if piece.mesh == name], name) for name in names}


def modelled(figure: Modelled, size: float, cut: Callable[[bpy.types.Mesh], None] | None = None) -> tuple[list[bpy.types.Object], dict[str, np.ndarray]]:
    """A mesh for each of its pieces, and the pictures they share. `size` is how large it is beside a man, and `cut` may cut each mesh further before it is painted."""
    objects = [mesh_of(piece, f"piece {index}", figure.attention) for index, piece in enumerate(figure.pieces)]
    if cut:
        for made, piece in zip(objects, figure.pieces):
            cut(made.data)
            settle(made.data, piece)
    lay_out(objects, figure)
    atlas = Atlas(figure.side)
    around = [piece.uncut for piece in figure.pieces]
    for made, piece in zip(objects, figure.pieces):
        atlas.bake(piece.uncut, around, corners_of(made.data), figure.paints, size, piece.unlike_clay)
    return objects, atlas.pictures()


def load_rig(path: Path) -> bpy.types.Object:
    """Opens a model and leaves only its bones and moves."""
    bpy.ops.wm.read_homefile(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    for thing in [thing for thing in bpy.data.objects if thing.type == "MESH"]:
        bpy.data.objects.remove(thing)
    armature = next(thing for thing in bpy.data.objects if thing.type == "ARMATURE")
    for bone in armature.pose.bones:
        bone.custom_shape = None
    armature.data.pose_position = "POSE"
    return armature


def mesh_of(piece: Piece, name: str, attention: Attention) -> bpy.types.Object:
    points, faces = (piece.ready.points, piece.ready.faces) if piece.ready else seen(piece, *skin(piece.clay, piece.step))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([tuple(map(float, point)) for point in points], [], [tuple(map(int, face)) for face in faces])
    if piece.unseen:
        part_corners(mesh)
    made = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(made)
    select([made])
    # Before it is cut, not after: a square whose corners another triangle shares would leave a hole.
    modifier = made.modifiers.new("triangles", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    if piece.end:
        end(mesh, *piece.end)
    if not piece.ready:
        lighten(made, piece.triangles, attention)
    settle(made.data, piece)
    return made


def seen(piece: Piece, points: np.ndarray, faces: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """The piece's mesh without the faces that can't be seen, and without the points only those have."""
    if not piece.unseen:
        return points, faces
    kept = faces[~piece.unseen(points[faces].mean(1))]
    used = np.unique(kept)
    number = np.zeros(len(points), np.int64)
    number[used] = np.arange(len(used))
    return points[used], number[kept]


def part_corners(mesh: bpy.types.Mesh) -> None:
    """Gives faces that touch at a corner alone a corner each: Blender can't cut a mesh lighter there."""
    held = bmesh.new()
    held.from_mesh(mesh)
    for point in [point for point in held.verts if not point.is_manifold]:
        bmesh.utils.vert_separate(point, list(point.link_edges))
    held.to_mesh(mesh)
    held.free()


def end(mesh: bpy.types.Mesh, at: np.ndarray, way: np.ndarray) -> None:
    """Cuts a mesh off flat at a place, leaving nothing past it."""
    held = bmesh.new()
    held.from_mesh(mesh)
    bmesh.ops.bisect_plane(held, geom=[*held.verts, *held.edges, *held.faces], dist=0, plane_co=at, plane_no=way, clear_outer=True)
    bmesh.ops.triangulate(held, faces=held.faces)
    held.to_mesh(mesh)
    held.free()


def settle(mesh: bpy.types.Mesh, piece: Piece) -> None:
    """Moves the mesh's points onto the clay it was drawn from, and shades it as smooth as the clay is."""
    if not piece.ready:
        settled = piece.clay.onto(points_of(mesh), most=piece.step / 2)
        mesh.vertices.foreach_set("co", settled.ravel())
    if piece.over:
        lift(mesh, piece.over)
    mesh.validate()
    mesh.shade_smooth()
    if piece.ready and piece.ready.exact:
        mesh.set_sharp_from_angle(angle=SHARP)
    give_normals(mesh, piece)


def lift(mesh: bpy.types.Mesh, over: Callable[[np.ndarray], np.ndarray]) -> None:
    """Lifts the corners of faces whose middles dip toward what they lie over. Faces that go down to it, such as those of a hem, stay."""
    points = points_of(mesh)
    faces = np.array([face.vertices for face in mesh.polygons], np.int64)
    faces = faces[(over(points) > CLEARANCE)[faces].all(1)]
    for _ in range(LIFTS):
        places = np.einsum("sc,fcx->fsx", SAMPLED, points[faces])
        lack = np.maximum(CLEARANCE - over(places.reshape(-1, 3)).reshape(places.shape[:2]), 0)
        if not lack.any():
            break
        wanted = np.zeros(len(points), np.float32)
        np.maximum.at(wanted, faces, (lack[:, :, None] * (SAMPLED > 0)).max(1))
        points = points + wanted[:, None] * uphill(over, points)
    mesh.vertices.foreach_set("co", points.astype(np.float32).ravel())


def uphill(over: Callable[[np.ndarray], np.ndarray], points: np.ndarray, step: float = 0.004) -> np.ndarray:
    """The way straight off what `over` measures from, at each point."""
    way = np.stack([over(points + step * axis) - over(points - step * axis) for axis in np.eye(3, dtype=np.float32)], -1)
    return way / np.maximum(np.linalg.norm(way, axis=-1, keepdims=True), 1e-9)


def give_normals(mesh: bpy.types.Mesh, piece: Piece) -> None:
    if not piece.ready:
        mesh.normals_split_custom_set_from_vertices([tuple(way) for way in piece.uncut.outward(points_of(mesh), 0.003).astype(float)])


def lighten(made: bpy.types.Object, triangles: int, attention: Attention) -> None:
    """Cuts a mesh to this many triangles, keeping more where more attention is."""
    wanted = attention(points_of(made.data))
    group = made.vertex_groups.new(name="readiness")
    for level in np.unique(readiness := np.round(1 / np.maximum(wanted, 0.2), 1)):
        group.add(np.flatnonzero(readiness == level).tolist(), float(min(level, 1)), "REPLACE")
    modifier = made.modifiers.new("lighter", "DECIMATE")
    modifier.vertex_group = group.name
    modifier.ratio = triangles / len(made.data.polygons)
    bpy.ops.object.modifier_apply(modifier=modifier.name)
    made.vertex_groups.clear()


def lay_out(objects: list[bpy.types.Object], figure: Modelled) -> None:
    """Gives every piece its patches of the pictures, larger where more attention is."""
    select(objects)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    for made, piece in zip(objects, figure.pieces):
        layer = made.data.uv_layers.active.uv
        attention = figure.attention(points_of(made.data)) * piece.fineness
        for island in mesh_linked_uv_islands(made.data):
            loops = [loop for face in island for loop in made.data.polygons[face].loop_indices]
            scale = float(np.mean([attention[made.data.loops[loop].vertex_index] for loop in loops]))
            for loop in loops:
                layer[loop].vector = layer[loop].vector * scale
    select(objects)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(shape_method="AABB", rotate=False, margin_method="FRACTION", margin=GAP / figure.side)
    bpy.ops.object.mode_set(mode="OBJECT")


def corners_of(mesh: bpy.types.Mesh) -> Corners:
    mesh.calc_tangents()
    count = len(mesh.loops)
    at = points_of(mesh)[values_of(mesh.loops, "vertex_index", count, np.int32)]
    normal, tangent = (values_of(mesh.loops, name, 3 * count).reshape(-1, 3, 3) for name in ("normal", "tangent"))
    hand = values_of(mesh.loops, "bitangent_sign", count).reshape(-1, 3)[:, 0]
    uv = values_of(mesh.uv_layers.active.data, "uv", 2 * count).reshape(-1, 3, 2)
    return Corners(at.reshape(-1, 3, 3), normal, tangent, hand, uv)


def shares_of(piece: Piece, points: np.ndarray, bones: Bones) -> tuple[list[str], np.ndarray]:
    """Which bones the piece's points follow, and how much."""
    if piece.ready:
        return owned_shares(piece.clay, piece.ready.owners, points, bones)
    return bone_shares(piece.uncut, points, bones, piece.stiff)


def follow(made: bpy.types.Object, shares: tuple[list[str], np.ndarray]) -> None:
    """Ties each point to its bones."""
    names, amounts = shares
    for column, name in enumerate(names):
        held = np.flatnonzero(amounts[:, column] > 0.004)
        if len(held):
            group = made.vertex_groups.new(name=name)
            for point in held:
                group.add([int(point)], float(amounts[point, column]), "REPLACE")


def material_with(pictures: dict[str, np.ndarray], name: str) -> bpy.types.Material:
    return material_of(images_of(pictures, name), name)


def material_of(images: dict[str, bpy.types.Image], name: str) -> bpy.types.Material:
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    main = nodes["Principled BSDF"]
    shown = {}
    for kind, image in images.items():
        shown[kind] = nodes.new("ShaderNodeTexImage")
        shown[kind].image = image
    links.new(shown["colour"].outputs["Color"], main.inputs["Base Color"])
    if "glow" in shown:
        links.new(shown["glow"].outputs["Color"], main.inputs["Emission Color"])
        main.inputs["Emission Strength"].default_value = 1
    bumps = nodes.new("ShaderNodeNormalMap")
    links.new(shown["normal"].outputs["Color"], bumps.inputs["Color"])
    links.new(bumps.outputs["Normal"], main.inputs["Normal"])
    parts = nodes.new("ShaderNodeSeparateColor")
    links.new(shown["surface"].outputs["Color"], parts.inputs["Color"])
    links.new(parts.outputs["Green"], main.inputs["Roughness"])
    links.new(parts.outputs["Blue"], main.inputs["Metallic"])
    extra = nodes.new("ShaderNodeGroup")
    # The exporter knows the shade picture by this group's name.
    extra.node_tree = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    extra.node_tree.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    links.new(parts.outputs["Red"], extra.inputs["Occlusion"])
    return material


def images_of(pictures: dict[str, np.ndarray], name: str) -> dict[str, bpy.types.Image]:
    return {kind: image_of(picture, f"{name} {kind}", "sRGB" if kind in ("colour", "glow") else "Non-Color") for kind, picture in pictures.items()}


def image_of(picture: np.ndarray, name: str, space: str) -> bpy.types.Image:
    side = len(picture)
    image = bpy.data.images.new(name, side, side, alpha=False)
    image.colorspace_settings.name = space
    image.pixels.foreach_set(np.dstack([picture, np.ones((side, side))]).astype(np.float32).ravel())
    image.filepath_raw = str(Path(tempfile.mkdtemp()) / f"{name}.png")
    image.file_format = "PNG"
    image.save()
    return image


def join(objects: list[bpy.types.Object], name: str) -> bpy.types.Object:
    select(objects)
    bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]


def select(objects: list[bpy.types.Object]) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for made in objects:
        made.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def points_of(mesh: bpy.types.Mesh) -> np.ndarray:
    return values_of(mesh.vertices, "co", 3 * len(mesh.vertices)).reshape(-1, 3)


def values_of(things: bpy.types.bpy_prop_collection, name: str, count: int, kind: type = np.float32) -> np.ndarray:
    values = np.empty(count, kind)
    things.foreach_get(name, values)
    return values
