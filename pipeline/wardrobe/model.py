"""Makes a piece of the wardrobe as a model of its own: its meshes painted from its clay, on its build's bones, without clips."""
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix
from mathutils import Vector as Place

import figure as sculptor
from atlas import Atlas
from figure import Attention, Piece
from forms import Vector
from paint import Paint
from regions import Parts
from weights import Bones

STOUT = "stout"
"""The shape every piece can be moved toward, from 0 to 1: its wearer grown very stout."""
LEAST_MOVE = 0.0005
"""A mesh that moves less than this far everywhere keeps one shape, in metres."""
QUALITY = 86
"""How finely the pictures are kept, of 100."""


@dataclass(frozen=True)
class Stump:
    """What of its wearer a piece stands in for, such as a peg for a foot: all that moves with a bone and those under it, but for what hangs loose over them."""

    bone: str
    start: float
    """How far down the bone it is taken off, in metres."""


@dataclass
class Made:
    """What a piece of the wardrobe is made from."""

    pieces: list[Piece]
    """Its clay, by the mesh it goes into: `skin` takes the fighter's skin colour, `dyed` its dye, and `plain` stays as painted."""
    paints: dict[str, Paint]
    side: int = 512
    """The pictures' width and height, in points."""
    attention: Attention = field(default=lambda points: np.ones(len(points)))
    parts: Parts | None = None
    """How its clays are cut into meshes that can be hidden one by one under what is worn over them."""
    stump: Stump | None = None
    hinges: dict[str, Vector] = field(default_factory=dict)
    """Where the meshes of something held that move by themselves are turned about: their own middles in the model."""


def bones_of(armature: bpy.types.Object) -> Bones:
    return {bone.name: (np.array(bone.head_local, np.float32), np.array(bone.tail_local, np.float32)) for bone in armature.data.bones}


Grows = Callable[[np.ndarray], np.ndarray]
"""How far each place moves outward on a wearer grown very stout."""


def write(made: Made, bones: Bones, stout: Grows | None, armature: bpy.types.Object, out: Path) -> None:
    """Writes it as a GLB on the armature's bones, able to grow stout where its wearer can."""
    if made.stump:
        armature["stump"] = asdict(made.stump)  # Read as the skeleton's glTF extra.
    objects, images = painted(made, out.stem)
    for thing, piece in zip(objects, made.pieces):
        sculptor.follow(thing, sculptor.shares_of(piece, sculptor.points_of(thing.data), bones))
    parts = split(objects, made.pieces, made.parts) if made.parts else joined(objects, made)
    for thing in parts.values():
        if stout:
            give_stoutness(thing, stout)
        thing.parent = armature
        thing.modifiers.new("bones", "ARMATURE").object = armature
    export(parts, images, out)


def give_stoutness(thing: bpy.types.Object, stout: Grows) -> None:
    points = sculptor.points_of(thing.data)
    moves = stout(points)
    if np.linalg.norm(moves, axis=-1).max() < LEAST_MOVE:
        return
    thing.shape_key_add(name="as made")
    grown = thing.shape_key_add(name=STOUT)
    grown.data.foreach_set("co", (points + moves).astype(np.float32).ravel())


def write_held(made: Made, out: Path) -> None:
    """Writes what is held as a GLB without bones, its grip at the middle."""
    # All of the scene is written, so nothing may be left in it: not Blender's own cube, nor the thing made before.
    bpy.ops.wm.read_homefile(use_empty=True)
    objects, images = painted(made, out.stem)
    parts = joined(objects, made)
    for name, hinge in made.hinges.items():
        parts[name].data.transform(Matrix.Translation(-Place(hinge)))
        parts[name].location = hinge
    export(parts, images, out)


def joined(objects: list[bpy.types.Object], made: Made) -> dict[str, bpy.types.Object]:
    names = dict.fromkeys(piece.mesh for piece in made.pieces)
    return {name: sculptor.join([thing for thing, piece in zip(objects, made.pieces) if piece.mesh == name], name) for name in names}


def painted(made: Made, name: str) -> tuple[list[bpy.types.Object], dict[str, bpy.types.Image]]:
    """A mesh for each of its clays, and the pictures they share."""
    objects = [sculptor.mesh_of(piece, f"piece {index}", made.attention) for index, piece in enumerate(made.pieces)]
    if made.parts:
        for thing, piece in zip(objects, made.pieces):
            made.parts.cut(thing.data)
            sculptor.settle(thing.data, piece)
    sculptor.lay_out(objects, made)
    atlas = Atlas(made.side)
    around = [piece.uncut for piece in made.pieces]
    for thing, piece in zip(objects, made.pieces):
        atlas.bake(piece.uncut, around, sculptor.corners_of(thing.data), made.paints, 1.0, piece.unlike_clay)
    return objects, sculptor.images_of(atlas.pictures(), name)


def export(parts: dict[str, bpy.types.Object], images: dict[str, bpy.types.Image], out: Path) -> None:
    # What takes the skin's colour, what is dyed and what is neither has a material of its own; the pictures are shared.
    materials = {kind: sculptor.material_of(images, f"{out.stem} {kind}") for kind in {name.split("-")[0] for name in parts}}
    for name, thing in parts.items():
        thing.data.materials.clear()
        thing.data.materials.append(materials[name.split("-")[0]])
        thing.name = thing.data.name = name
    print(out.stem, out.parent.name, {name: len(thing.data.polygons) for name, thing in parts.items()}, "triangles")
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", export_image_format="JPEG", export_image_quality=QUALITY, export_tangents=True, export_animations=False, export_yup=True, export_extras=True, export_morph_normal=False, export_morph_tangent=False)


def split(objects: list[bpy.types.Object], pieces: list[Piece], cut: Parts) -> dict[str, bpy.types.Object]:
    """The faces of every clay shared out into a mesh for each part they are in."""
    found: dict[str, list[bpy.types.Object]] = {}
    for thing, piece in zip(objects, pieces):
        for name, part in parts_of(thing, piece, cut).items():
            found.setdefault(f"{piece.mesh}-{name}", []).append(part)
    return {name: sculptor.join(parts, name) for name, parts in found.items()}


def parts_of(thing: bpy.types.Object, piece: Piece, cut: Parts) -> dict[str, bpy.types.Object]:
    """A clay's faces, shared out by the part they are in."""
    import bmesh

    faces = np.array([face.center for face in thing.data.polygons], np.float32)
    names = cut.of(faces)
    parts = {}
    for name in dict.fromkeys(names):
        part = thing.copy()
        part.data = thing.data.copy()
        bpy.context.scene.collection.objects.link(part)
        kept = bmesh.new()
        kept.from_mesh(part.data)
        kept.faces.ensure_lookup_table()
        bmesh.ops.delete(kept, geom=[kept.faces[index] for index in np.flatnonzero(names != name)], context="FACES")
        kept.to_mesh(part.data)
        kept.free()
        sculptor.give_normals(part.data, piece)
        parts[str(name)] = part
    bpy.data.objects.remove(thing)
    return parts
