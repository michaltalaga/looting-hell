"""A dressed figure made for pixel art: in proportions that show at a few dozen pixels, one skin of few triangles, a
picture of few flat colours, and eyes the game puts on whole pixels."""
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

import oklab
from cut_down import Skin, cut_down
from face import HEAD, SOCKET, Face, face_of, marked
from flat_colours import Paint, paint_of, strengthened, touching_kinds
from glb import Glb, GlbWriter
from outfit import Outfit
from picture import Picture
from proportions import grown
from skeleton import Skeleton
from whole import MESH, Drawn, clips_of, mesh_fields, write_figure

TRIANGLES = 1200
PICTURE = 256
"""The picture's side, in points: a point is about a third of an art pixel."""
KEYS_A_SECOND = 12
HEAD_CUT, HEAD_SIZE = 0.35, 2.0
"""How readily the head is cut, beside 1 for the rest, and how much larger it is drawn in the picture."""
MOST_BONES = 4
INSIDE = np.array([0.2, 0.012, 0.01])
"""The dark under a garment, in Oklab."""
SHINES = 128
"""The opacity that says a point shines by itself."""


def write_for_pixels(outfit: Outfit, library: Glb, clips: dict, faces: dict, path: Path) -> int:
    """Writes the model and gives its triangles."""
    skeleton, layers = grown(outfit.skeleton, outfit.layers)
    starts = np.cumsum([0, *(len(layer.points) for layer in layers)])
    paint = paint_of(layers)
    on_head = head_test(skeleton, layers)

    def fine(points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        head = on_head(points)
        return np.where(head, HEAD_CUT, 1.0), np.where(head, HEAD_SIZE, 1.0)

    skin = cut_down(np.concatenate([layer.points for layer in layers]), np.concatenate([layer.triangles + start for layer, start in zip(layers, starts)]), TRIANGLES, fine, PICTURE)
    face = face_of(skeleton, layers, faces)
    writer = GlbWriter()
    joints, weights = bones_of(skin, paint, len(skeleton.joints))
    points, normals, uvs, joints, weights, triangles = unwelded(skin, joints, weights)
    image = writer.add_picture(picture_of(skin, paint, face))
    writer.json |= {"textures": [{"source": image, "sampler": 0}], "samplers": [{"magFilter": 9728, "minFilter": 9728}]}
    material = {"name": "paint", "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0}}
    write_figure(writer, skeleton, {MESH: Drawn(mesh_fields(writer, points, normals, uvs, joints, weights), triangles)}, [material])
    if face:
        socket = skeleton.joints[skeleton.names.index(SOCKET)]
        writer.json["nodes"][socket] = {**writer.json["nodes"][socket], "extras": {"face": face.extras(skeleton)}}
    writer.json["animations"] = clips_of(writer, skeleton.nodes, library, clips, KEYS_A_SECOND)
    writer.write(path)
    return len(triangles)


def head_test(skeleton: Skeleton, layers: list) -> callable:
    """Says of points whether they lie where the figure moves mostly with its head."""
    head = list(skeleton.under(HEAD))
    points = np.concatenate([layer.points for layer in layers])
    share = np.concatenate([(layer.weights * np.isin(layer.joints, head)).sum(1) for layer in layers])
    tree = cKDTree(points)
    return lambda asked: share[tree.query(asked, k=4)[1]].mean(1) > 0.5


def bones_of(skin: Skin, paint: Paint, count: int) -> tuple[np.ndarray, np.ndarray]:
    """The bones each of the skin's points follows, as the layers just under it do, and by what shares."""
    far, near = cKDTree(paint.points).query(skin.points, k=12, workers=-1)
    starts = np.cumsum([0, *(len(spots.triangle) for spots in paint.spots)])
    shares = np.zeros((len(skin.points), count))
    for point, (distances, spots) in enumerate(zip(far, near)):
        for say, spot in zip(1 / (distances + 0.003), spots):
            layer = paint.layers[paint.owners[spot]]
            own = paint.spots[paint.owners[spot]]
            at = spot - starts[paint.owners[spot]]
            for corner, share in zip(layer.triangles[own.triangle[at]], own.shares[at]):
                np.add.at(shares[point], layer.joints[corner], say * share * layer.weights[corner])
    joints = np.argsort(-shares, axis=1)[:, :MOST_BONES]
    weights = np.take_along_axis(shares, joints, 1)
    return joints, weights / weights.sum(1, keepdims=True)


def unwelded(skin: Skin, joints: np.ndarray, weights: np.ndarray, normals: np.ndarray | None = None) -> tuple[np.ndarray, ...]:
    """The skin's points, one for each place in the picture that shows it, with these normals, or smooth ones by the triangles round each."""
    normals = smooth_normals(skin) if normals is None else normals
    flat = np.c_[skin.triangles.reshape(-1), skin.uvs.reshape(-1, 2).round(5)]
    kept, numbers = np.unique(flat, axis=0, return_inverse=True)
    owner = kept[:, 0].astype(int)
    return skin.points[owner], normals[owner], kept[:, 1:], joints[owner], weights[owner], numbers.reshape(-1, 3)


def smooth_normals(skin: Skin) -> np.ndarray:
    normals = np.zeros_like(skin.points)
    corners = skin.points[skin.triangles]
    facing = np.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0])
    for corner in range(3):
        np.add.at(normals, skin.triangles[:, corner], facing)
    return normals / np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-12)


def picture_of(skin: Skin, paint: Paint, face: Face | None) -> np.ndarray:
    picture = Picture(skin, PICTURE)
    kinds = picture.kinds(paint)
    count = len(paint.colours)
    shares = np.bincount(kinds, minlength=count) / len(kinds) + 1e-4
    colours = strengthened(paint.colours, shares, touching_kinds(picture.points, kinds, paint), paint.flames)
    shown = colours[kinds]
    if face:
        is_skin = np.array([piece == face.head and mesh == "skin" for piece, mesh in paint.meshes])
        skins = np.flatnonzero(is_skin)
        skin_colour = colours[skins[shares[skins].argmax()]] if len(skins) else np.zeros(3)
        shown = marked(face, shown, picture.points, picture.normals, is_skin[kinds], skin_colour, paint.layers)
    shown[picture.hollow(paint)] = INSIDE
    solid = np.where(paint.flames[kinds], SHINES, 255).astype(np.uint8)
    return picture.painted(np.c_[oklab.to_rgb(shown), solid])
