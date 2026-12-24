"""The game's own plain tools in the wardrobe's look: each keeps its shape and is painted as the frying pan is."""
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import grim
from figure import Piece, points_of
from forms import Clay, Form
from kitchen import GRIP, black_iron
from model import Made
from noise import cloudy, strands
from paint import Coat, Paint, Spots, mix, rise
from ready import Ready

GROUND = 0.015
"""How far in from its edge a blade is ground bright, in metres."""
UP, SIDEWAYS = (0.0, 0.0, 1.0), (0.0, 1.0, 0.0)


@dataclass(frozen=True)
class Finish:
    """What one of a tool's materials turns into: a paint, and the way its grain runs."""

    paint: Paint
    grain: tuple[float, float, float] = UP


def ground(under: Paint, edge: Callable[[np.ndarray], np.ndarray]) -> Paint:
    """Iron ground bright and scratched along a cutting edge. `edge` says how far each point is from it."""

    def paint(spots: Spots) -> Coat:
        coat, at = under(spots), spots.at
        away = edge(at) + 0.010 * (cloudy(at, 0.016, 71) - 0.5)
        bright = rise(away, GROUND, GROUND * 0.55) * (1 - 0.7 * rise(cloudy(at, 0.012, 72), 0.60, 0.72))
        scratches = strands(at, np.broadcast_to(np.array((0.5, 0.85, 0.15), np.float32), at.shape), 0.0014, 0.020, 73)
        colour = mix(coat.colour, grim.IRON * (0.85 + 0.35 * scratches)[:, None], 0.85 * bright)
        return Coat(colour, coat.rough + bright * (0.34 - coat.rough), coat.metal + bright * (0.85 - coat.metal), coat.relief * (1 - 0.8 * bright))

    return paint


def knife_edge(points: np.ndarray) -> np.ndarray:
    return points[:, 0] + 0.012 - 0.022 * rise(points[:, 2], 0.18, 0.25)


KNIFE = {"steel": Finish(grim.bloodied(ground(black_iron, knife_edge), (0, 0, 0.20), (0.03, 0.03, 0.09))), "wood": Finish(grim.timber)}
CLEAVER = {"steel": Finish(grim.bloodied(ground(black_iron, lambda points: points[:, 1] + 0.11), (0, -0.10, 0.19), (0.03, 0.09, 0.11))), "wood": Finish(grim.timber)}
MALLET = {"wood": Finish(grim.timber), "pale_wood": Finish(grim.bloodied(grim.timber, (0, -0.11, 0.46), (0.10, 0.07, 0.10)), SIDEWAYS)}
HANDBELL = {"bronze": Finish(grim.brass), "wood": Finish(grim.timber)}


def halberd_edge(points: np.ndarray) -> np.ndarray:
    """From the axe's edge, and from the tip of the spike over it."""
    return np.minimum(points[:, 1] + 0.26, 1.56 - points[:, 2])


HALBERD = {"steel": Finish(grim.bloodied(ground(black_iron, halberd_edge), (0, -0.20, 1.10), (0.03, 0.10, 0.12))), "iron": Finish(black_iron), "wood": Finish(grim.timber)}
TWO_HANDED_SWORD = {"steel": Finish(grim.bloodied(ground(black_iron, lambda points: 0.026 - np.abs(points[:, 0])), (0, 0, 1.05), (0.05, 0.03, 0.22))), "iron": Finish(black_iron), "leather": Finish(grim.hide)}
ARQUEBUS = {"wood": Finish(grim.timber), "iron": Finish(black_iron)}


def repainted(name: str, finishes: dict[str, Finish], side: int) -> Callable[[Path], Made]:
    """Paints the plain model of this name, a piece for each of its materials."""

    def made(plain: Path) -> Made:
        bpy.ops.wm.read_homefile(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(plain / f"{name}.glb"))
        thing = next(thing for thing in bpy.data.objects if thing.type == "MESH")
        thing.data.transform(thing.matrix_world)
        thing.data.calc_loop_triangles()
        points = points_of(thing.data)
        corners = np.array([triangle.vertices for triangle in thing.data.loop_triangles])
        owners = np.array([triangle.material_index for triangle in thing.data.loop_triangles])
        materials = [material.name.split(".")[0] for material in thing.data.materials]
        bpy.data.objects.remove(thing)
        pieces = [as_it_is(points, corners[owners == index], material, finishes[material].grain) for index, material in enumerate(materials)]
        return Made(pieces, {material: finish.paint for material, finish in finishes.items()}, side)

    return made


def as_it_is(points: np.ndarray, corners: np.ndarray, paint: str, grain: tuple[float, float, float]) -> Piece:
    """A mesh as it was made, and the clay that is this very mesh."""
    places, number = np.unique(points[corners.ravel()].round(5), axis=0, return_inverse=True)
    faces = [tuple(face) for face in number.reshape(-1, 3).tolist() if len(set(face)) == 3]
    tree = BVHTree.FromPolygons([Vector(place) for place in places.tolist()], faces)

    def distance(at: np.ndarray) -> np.ndarray:
        found = np.empty(len(at), np.float32)
        for index, place in enumerate(at.tolist()):
            nearest, out, _, away = tree.find_nearest(place)
            found[index] = away if (Vector(place) - nearest).dot(out) >= 0 else -away
        return found

    form = Form(distance, places.min(0).astype(np.float32), places.max(0).astype(np.float32), GRIP, paint, grain=np.array(grain, np.float32))
    return Piece(Clay([form]), "plain", ready=Ready(places.astype(np.float32), faces, np.zeros(len(places), np.int64), exact=True))


REPAINTED: dict[str, Callable[[Path], Made]] = {
    "knife": repainted("knife", KNIFE, 256),
    "cleaver": repainted("cleaver", CLEAVER, 512),
    "mallet": repainted("mallet", MALLET, 512),
    "handbell": repainted("handbell", HANDBELL, 256),
    "halberd": repainted("halberd", HALBERD, 512),
    "two-handed-sword": repainted("two-handed-sword", TWO_HANDED_SWORD, 512),
    "arquebus": repainted("arquebus", ARQUEBUS, 512),
}
"""The plain tools painted anew, each from the folder that holds the game's plain parts."""
