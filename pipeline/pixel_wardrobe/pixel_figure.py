"""A dressed figure sculpted for pixel art: every piece it wears has shapes of its own here, few and large, in flat colours.
They are joined into one lump of clay on the figure's bones, whose skin is cut to few triangles and painted by the same
shapes."""
from collections.abc import Callable
from dataclasses import replace
from pathlib import Path

from stand import Face, Sculpted, Stand

import bpy
import numpy as np
import oklab
from bones import bones
from clothes import bare_feet
from cut_down import MARGIN, Skin, decimate, read, unfold, upright
from face import SOCKET
from for_pixels import HEAD_CUT, HEAD_SIZE, KEYS_A_SECOND, MOST_BONES, PICTURE, SHINES, TRIANGLES, unwelded
from forms import Clay
from glb import Glb, GlbWriter
from outfit import Outfit
from paints import BONE, OLD_BONE, PALETTE, SHINING, SKIN, SKIN_DARK
from picture import Picture
from pieces import PIECES, SHOES
from proportions import grown
from skin import skin
from weights import bone_shares
from whole import clips_of, mesh_fields, write_figure

BODY = "body"
"""The piece that is the body itself: whatever covers it is sculpted with it."""
HEADS = "head-"
"""What the names of the pieces that are heads start with."""
DYED, BARE = "dyed", "skin"
"""What the names of a piece's meshes that take a dye start with, and of those that show skin."""
WORN, WEATHERED = np.array([0.86, 1.0, 1.0]), np.array([0.93, 1.1, 1.1])
"""What old cloth and weathered skin do to their colour, in Oklab."""
SHADE = np.array([-0.17, 0.035, 0.01])
"""How the shade on skin differs from it: darker and redder."""
BLEACHED, YELLOWED = np.array([0.035, 0.0, 0.0]), np.array([-0.165, 0.006, 0.012])
"""How the bones that catch the light, and those behind them, differ from the colour a skeleton's are given."""
STEP = 0.009
"""The cells the clay's skin is drawn through, in metres: a third of an art pixel."""
CREASE = 0.0005
"""How soft the border between two shapes' paint is, in metres."""
FACES_IT = 0.2
"""How squarely the skin must face a mark's way to take it."""


def pieces_of(outfit: Outfit) -> list[str]:
    """What a figure wears, each piece once. All of it must have shapes here: a new piece of the wardrobe gets them with its model."""
    pieces = [piece for piece in dict.fromkeys(layer.piece for layer in outfit.layers) if piece != BODY]
    if shapeless := set(pieces) - set(PIECES):
        raise SystemExit(f"No shapes for pixel art yet: {', '.join(sorted(shapeless))} (pipeline/pixel_wardrobe/pieces.py)")
    return pieces


def write_sculpted(outfit: Outfit, library: Glb, clips: dict, path: Path) -> int:
    """Writes the model and gives its triangles."""
    stand = Stand(grown(outfit.skeleton, [])[0], outfit.stout, frozenset(pieces_of(outfit)), outfit.fleshless)
    return write_shapes(sculpted(stand, outfit), stand, colours_of(outfit), lambda writer: clips_of(writer, stand.skeleton.nodes, library, clips, KEYS_A_SECOND), path)


def write_shapes(figure: Sculpted, stand: Stand, colours: dict[str, str], clips: Callable[[GlbWriter], list[dict]], path: Path) -> int:
    """Writes shapes on their bones as one model with the moves that `clips` adds to it, and gives its triangles."""
    clay = Clay(figure.forms)
    cut = cut_skin(clay, stand)
    shown = []
    if figure.pieces:
        cut, shown = by_piece(cut, clay, figure.pieces)
    _, shares = bone_shares(clay, cut.points.astype(np.float32), stand.bones, stiff=False)
    joints = np.argsort(-shares, axis=1)[:, :MOST_BONES]
    weights = np.take_along_axis(shares, joints, 1)
    points, normals, uvs, joints, weights, triangles = unwelded(cut, joints, weights / weights.sum(1, keepdims=True))
    writer = GlbWriter()
    image = writer.add_picture(painted(cut, clay, figure, colours))
    writer.json |= {"textures": [{"source": image, "sampler": 0}], "samplers": [{"magFilter": 9728, "minFilter": 9728}]}
    material = {"name": "paint", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0}}
    write_figure(writer, stand.skeleton, mesh_fields(writer, points, normals, uvs, joints, weights), triangles, material)
    socket = stand.skeleton.joints[stand.skeleton.names.index(SOCKET)]
    writer.json["nodes"][socket] = {**writer.json["nodes"][socket], "extras": {"face": extras(figure.face, stand)}}
    if shown:
        next(node for node in writer.json["nodes"] if "mesh" in node)["extras"] = {"pieces": shown}
    writer.json["animations"] = clips(writer)
    writer.write(path)
    return len(triangles)


def by_piece(cut: Skin, clay: Clay, pieces: list[str]) -> tuple[Skin, list[list]]:
    """The skin with its triangles put together by the piece they show, and how many each piece has, in their order: so that a click on a figure finds what was clicked."""
    middles = cut.points[cut.triangles].mean(1).astype(np.float32)
    names, kinds = np.unique(np.array(pieces)[clay.shares(middles, CREASE).argmax(1)], return_inverse=True)
    order = np.argsort(kinds, kind="stable")
    return replace(cut, triangles=cut.triangles[order], uvs=cut.uvs[order]), [[str(name), int(count)] for name, count in zip(names, np.bincount(kinds))]


def body(stand: Stand) -> Sculpted:
    """What of the body shows whatever is worn: all of its bones, or its feet where it has no shoes. The rest of its skin comes with the clothes that leave it bare."""
    if stand.fleshless:
        return bones(stand)
    return Sculpted() if stand.worn & SHOES else bare_feet(stand)


def sculpted(stand: Stand, outfit: Outfit) -> Sculpted:
    """All the pieces of a figure on its bones, from the skin outward."""
    whole = body(stand)
    whole.pieces = [BODY] * len(whole.forms)
    for name in pieces_of(outfit):
        made = PIECES[name][0](stand)
        whole.forms += made.forms
        # Clothes are sculpted with the bare arms and neck that come out of them.
        whole.pieces += [BODY if form.paint == SKIN and not name.startswith(HEADS) else name for form in made.forms]
        whole.marks += made.marks
        whole.face = made.face or whole.face
    return whole


def colours_of(outfit: Outfit) -> dict[str, str]:
    """The paints' colours, with the outfit's own for what it dyes and for its skin."""
    colours = dict(PALETTE)
    for layer in outfit.layers:
        paint = PIECES[layer.piece][1] if layer.piece != BODY else None
        if paint and layer.dye and layer.mesh.startswith(DYED):
            colours[paint] = hexed(lab(layer.dye) * WORN)
        if layer.dye and layer.mesh.startswith(BARE):
            colours |= bone_colours(layer.dye) if outfit.fleshless else {SKIN: hexed(lab(layer.dye) * WEATHERED), SKIN_DARK: hexed(lab(layer.dye) + SHADE)}
    return colours


def bone_colours(dye: str) -> dict[str, str]:
    return {BONE: hexed(lab(dye) + BLEACHED), OLD_BONE: hexed(lab(dye) + YELLOWED)}


def rgb(colour: str) -> np.ndarray:
    return np.array([int(colour[at : at + 2], 16) for at in (1, 3, 5)], np.uint8)


def lab(colour: str) -> np.ndarray:
    return oklab.from_rgb(rgb(colour)[None].astype(float))[0]


def hexed(colour: np.ndarray) -> str:
    return "#" + bytes(oklab.to_rgb(colour[None])[0]).hex()


def cut_skin(clay: Clay, stand: Stand) -> Skin:
    """The clay's skin cut to few triangles, the head kept finer and drawn larger."""
    points, faces = skin(clay, STEP)
    bpy.ops.wm.read_homefile(use_empty=True)
    mesh = bpy.data.meshes.new("skin")
    # Blender takes the third axis as up.
    mesh.from_pydata(np.c_[points[:, 0], -points[:, 2], points[:, 1]].tolist(), [], faces.tolist())
    whole = bpy.data.objects.new("skin", mesh)
    bpy.context.collection.objects.link(whole)
    bpy.context.view_layer.objects.active = whole
    whole.select_set(True)
    decimate(whole, TRIANGLES, np.where(stand.is_head(points), HEAD_CUT, 1.0))
    unfold(whole.data, lambda middles: np.where(stand.is_head(upright(middles)), HEAD_SIZE, 1.0), MARGIN / PICTURE)
    return read(whole.data)


def painted(cut: Skin, clay: Clay, figure: Sculpted, colours: dict[str, str]) -> np.ndarray:
    """The skin's picture: at each point the colour of the shape it lies on, or of the last mark there."""
    picture = Picture(cut, PICTURE)
    points = picture.points.astype(np.float32)
    paints = np.array([form.paint for form in clay.forms])[clay.shares(points, CREASE).argmax(1)]
    for mark in figure.marks:
        there = mark.form.distance(points) < 0
        if mark.on:
            there &= np.isin(paints, mark.on)
        if mark.facing:
            there &= picture.normals @ np.array(mark.facing) > FACES_IT
        paints = np.where(there, mark.form.paint, paints)
    names, kinds = np.unique(paints, return_inverse=True)
    shades = np.array([rgb(colours[name]) for name in names])
    solid = np.array([SHINES if name in SHINING else 255 for name in names], np.uint8)
    return picture.painted(np.c_[shades[kinds], solid[kinds]])


def extras(face: Face, stand: Stand) -> dict:
    """The face measured from the head's socket, as the game reads it."""
    inverse = np.linalg.inv(stand.skeleton.place_of(stand.skeleton.names.index(SOCKET)))
    way = lambda direction: np.round(inverse[:3, :3] @ direction, 4).tolist()
    x, up, ahead = face.eyes
    return {
        "eyes": [np.round((inverse @ [*stand.on_head((side * x, up, ahead)), 1])[:3], 5).tolist() for side in (-1, 1)],
        "ahead": way(stand.head_axes[:, 2]),
        "side": way(np.array([1.0, 0.0, 0.0])),
        "size": list(face.size),
        "ink": face.ink,
    }
