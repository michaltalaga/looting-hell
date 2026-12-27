"""A dressed figure sculpted for pixel art: every piece it wears has shapes of its own here, few and large, in flat colours.
They are joined into one lump of clay on the figure's bones, whose skin is cut to few triangles and painted by the same
shapes."""
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, replace
from functools import partial
from pathlib import Path

from stand import Face, Sculpted, Stand

import bpy
import numpy as np
import oklab
from bones import bones
from brush import LINE_TONE, in_tone, lines, lit_tones
from clothes import bare_feet
from cut_down import MARGIN, Skin, decimate, read, unfold, upright
from for_pixels import HEAD_CUT, HEAD_SIZE, KEYS_A_SECOND, MOST_BONES, SHINES, unwelded
from forms import FAR, Clay, Form, trimmed
from glb import Glb, GlbWriter
from manner import FOR_BATTLE, Manner
from outfit import Injury, Outfit
from paints import BONE, INSIDE, OLD_BONE, PALETTE, SHINING, SKIN, SKIN_DARK
from picture import Picture
from pieces import PIECES, SHOES
from proportions import grown
from skin import skin
from stumps import Stump
from weights import bone_shares
from whole import MESH, Drawn, OnBones, clips_of, without, write_figure

SOCKET = "socket_head"
"""The bone that a head's face is measured from."""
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
MARK_TRIANGLES, MARKS_PICTURE = 170, 128
"""The triangles of each of a figure's injuries, and the side of the picture they share, in points."""
PAINT = "paint"
"""What the models' materials are called."""
STEP = 0.009
"""The cells the clay's skin is drawn through, in metres: a third of an art pixel."""
NEAR = 0.05
"""How far off its box a form is still looked at for which one a point lies on, in metres."""
CREASE = 0.0005
"""How soft the border between two shapes' paint is, in metres."""
UNSHADED = SHINING | {INSIDE}
"""The paints that the shade doesn't change."""
FACES_IT = 0.2
"""How squarely the skin must face a mark's way to take it."""


def pieces_of(outfit: Outfit) -> list[str]:
    """What a figure wears, each piece once."""
    return with_shapes(piece for piece in dict.fromkeys(layer.piece for layer in outfit.layers) if piece != BODY)


def with_shapes(pieces: Iterable[str]) -> list[str]:
    """These pieces, all of which must have shapes here: a new piece of the wardrobe gets them with its model."""
    wanted = list(pieces)
    if shapeless := set(wanted) - set(PIECES):
        raise SystemExit(f"No shapes for pixel art yet: {', '.join(sorted(shapeless))} (pipeline/pixel_wardrobe/pieces.py)")
    return wanted


def write_sculpted(outfit: Outfit, library: Glb, clips: dict, path: Path, manner: Manner = FOR_BATTLE) -> int:
    """Writes the model and gives its triangles, those of one who is hurt not counted."""
    stand = Stand(grown(outfit.skeleton, [])[0], outfit.stout, frozenset(pieces_of(outfit)), outfit.fleshless, manner.head_lift, manner.chin_under)
    return write_shapes(sculpted(stand, outfit, manner), stand, colours_of(outfit), lambda writer: clips_of(writer, stand.skeleton.nodes, library, clips, KEYS_A_SECOND), path, outfit.injuries, manner)


def write_shapes(figure: Sculpted, stand: Stand, colours: dict[str, str], clips: Callable[[GlbWriter], list[dict]], path: Path, injuries: Sequence[Injury] = (), manner: Manner = FOR_BATTLE) -> int:
    """Writes shapes on their bones as one model with the moves that `clips` adds to it, and gives its triangles."""
    writer = GlbWriter()
    whole = partial(modelled, stand=stand, colours=colours, triangles=manner.triangles, side=manner.picture, shaded=manner.shaded)
    body = whole(figure)
    meshes, pictures = {MESH: Drawn(body.mesh.fields(writer), body.mesh.triangles)}, [body.picture]
    for injury in injuries:
        if injury.stump:
            rest = whole(shortened(figure, stand, injury.stump))
            meshes[without(injury.id)] = Drawn(rest.mesh.fields(writer), rest.mesh.triangles, len(pictures))
            pictures.append(rest.picture)
    if injuries:
        each = [marked(stand, injury, manner) for injury in injuries]
        marks = modelled(together(each), stand, PALETTE, MARK_TRIANGLES, MARKS_PICTURE, [Clay(mark.forms) for mark in each], manner.shaded)
        fields, starts = marks.mesh.fields(writer), np.cumsum([0, *(count for _, count in marks.pieces)])
        meshes |= {injury: Drawn(fields, marks.mesh.triangles[start : start + count], len(pictures)) for (injury, count), start in zip(marks.pieces, starts)}
        pictures.append(marks.picture)
    writer.json |= {"textures": [{"source": writer.add_picture(picture), "sampler": 0} for picture in pictures], "samplers": [{"magFilter": 9728, "minFilter": 9728}]}
    write_figure(writer, stand.skeleton, meshes, [{"name": PAINT, "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": place}, "metallicFactor": 0}} for place in range(len(pictures))])
    socket = stand.skeleton.joints[stand.skeleton.names.index(SOCKET)]
    writer.json["nodes"][socket] = {**writer.json["nodes"][socket], "extras": {"face": extras(figure.face, stand)}}
    if body.pieces:
        next(node for node in writer.json["nodes"] if "mesh" in node)["extras"] = {"pieces": body.pieces}
    writer.json["animations"] = clips(writer)
    writer.write(path)
    return len(body.mesh.triangles)


def shortened(figure: Sculpted, stand: Stand, stump: Stump) -> Sculpted:
    """A figure's shapes without a limb from its stump on. Cloth that hangs over it has a way of its own to follow, and stays."""
    end, down = stump.end_on(stand.skeleton)
    limb = {stand.skeleton.names[joint] for joint in stand.skeleton.under(stump.bone)}
    taken = lambda form: form.follow is None and not limb.isdisjoint(form.bones)
    return replace(figure, forms=[trimmed(form, end, down) if taken(form) else form for form in figure.forms], pieces=[])


@dataclass(frozen=True)
class Modelled:
    """Shapes as a mesh with its picture, and how many of its triangles, in their order, are of each piece, where the shapes say so."""

    mesh: OnBones
    picture: np.ndarray
    pieces: list[list]


def modelled(figure: Sculpted, stand: Stand, colours: dict[str, str], triangles: int, side: int, lumps: Sequence[Clay] = (), shaded: bool = False) -> Modelled:
    """The skin of shapes on their bones, cut to this many triangles and painted in a picture of this side; where they are several lumps that share a picture, each cut to as many."""
    clay = Clay(figure.forms)
    cut, pieces = cut_skin(lumps or [clay], stand, triangles, side), []
    if figure.pieces:
        cut, pieces = by_piece(cut, clay, figure.pieces)
    _, shares = bone_shares(clay, cut.points.astype(np.float32), stand.bones, stiff=False)
    joints = np.argsort(-shares, axis=1)[:, :MOST_BONES]
    weights = np.take_along_axis(shares, joints, 1)
    normals = clay.outward(cut.points.astype(np.float32)) if shaded else None
    return Modelled(OnBones(*unwelded(cut, joints, weights / weights.sum(1, keepdims=True), normals)), painted(cut, clay, figure, colours, side, shaded), pieces)


def marked(stand: Stand, injury: Injury, manner: Manner) -> Sculpted:
    """What an injury leaves to be seen of a figure, whose shapes say that they are of it."""
    mark = together([manner.pieces[name][0](stand) for name in with_shapes(dict.fromkeys(layer.piece for layer in injury.layers))])
    mark.pieces = [injury.id] * len(mark.forms)
    return mark


def together(parts: Sequence[Sculpted]) -> Sculpted:
    """Several pieces' shapes as one's, without a face."""
    return Sculpted(*([each for part in parts for each in getattr(part, kind)] for kind in ("forms", "marks")), None, [piece for part in parts for piece in part.pieces])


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


def sculpted(stand: Stand, outfit: Outfit, manner: Manner) -> Sculpted:
    """All the pieces of a figure on its bones, from the skin outward."""
    whole = body(stand)
    whole.pieces = [BODY] * len(whole.forms)
    for name in pieces_of(outfit):
        made = manner.pieces[name][0](stand)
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


def cut_skin(lumps: Sequence[Clay], stand: Stand, triangles: int, side: int) -> Skin:
    """The skin of each lump cut to this many triangles, its head kept finer and drawn larger."""
    bpy.ops.wm.read_homefile(use_empty=True)
    for clay in lumps:
        points, faces = skin(clay, STEP)
        mesh = bpy.data.meshes.new("skin")
        # Blender takes the third axis as up.
        mesh.from_pydata(np.c_[points[:, 0], -points[:, 2], points[:, 1]].tolist(), [], faces.tolist())
        whole = bpy.data.objects.new("skin", mesh)
        bpy.context.collection.objects.link(whole)
        bpy.context.view_layer.objects.active = whole
        whole.select_set(True)
        decimate(whole, triangles, np.where(stand.is_head(points), HEAD_CUT, 1.0))
    if len(lumps) > 1:
        bpy.ops.object.join()
    unfold(whole.data, lambda middles: np.where(stand.is_head(upright(middles)), HEAD_SIZE, 1.0), MARGIN / side)
    return read(whole.data)


def painted(cut: Skin, clay: Clay, figure: Sculpted, colours: dict[str, str], side: int, toned: bool) -> np.ndarray:
    """The skin's picture: at each point the colour of the shape it lies on, or of the last mark there, in tones by how it lies where that is asked for."""
    picture = Picture(cut, side)
    points, normals = picture.points.astype(np.float32), picture.normals
    if toned:
        # The few triangles lie beside the clay: by the clay itself, borders and shade are as smooth as it was sculpted.
        points = clay.onto(points, times=1)
        normals = clay.outward(points)
    away = np.stack([near_to(form, points, NEAR) for form in clay.forms], 1)
    owners = away.argmin(1)
    paints = np.array([form.paint for form in clay.forms], object)[owners].astype(f"U{max(map(len, colours))}")
    strokes = np.zeros(len(points), int)
    for mark in figure.marks:
        there = near_to(mark.form, points) < 0
        if mark.on:
            there &= np.isin(paints, mark.on)
        if mark.facing:
            there &= normals @ np.array(mark.facing) > FACES_IT
        if mark.tone:
            strokes[there] += mark.tone
        else:
            paints[there] = mark.form.paint
    names, kinds = np.unique(paints, return_inverse=True)
    lit = np.array([rgb(colours[name]) for name in names])[kinds]
    solid = np.array([SHINES if name in SHINING else 255 for name in names], np.uint8)
    if toned:
        tone = lit_tones(cut, clay, picture.points, points, normals) + strokes
        tone[lines(away, owners, paints, clay.forms, figure.pieces or [""] * len(clay.forms))] = LINE_TONE
        tone[np.isin(paints, list(UNSHADED))] = 0
        lit = oklab.to_rgb(in_tone(oklab.from_rgb(lit.astype(float)), tone, np.isin(paints, (SKIN, SKIN_DARK))))
    return picture.painted(np.c_[lit, solid[kinds]])


def near_to(form: Form, points: np.ndarray, margin: float = 0.0) -> np.ndarray:
    """How far points are from a form, worked out only for those in its box or this near it; the rest count as far."""
    found = np.full(len(points), FAR, np.float32)
    near = ((points > form.low - margin) & (points < form.high + margin)).all(-1)
    if near.any():
        found[near] = form.distance(points[near])
    return found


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
        **{part: colour for part, colour in (("white", face.white), ("iris", face.iris)) if colour},
    }
