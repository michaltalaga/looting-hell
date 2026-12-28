"""A garment on a fighter: sewn to the body from its pattern (`drape.py`), given the body's bones so it moves with
it, and the skin under it dropped, since it can't be seen and would poke through when the body moves."""
import math

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

import blib
import body
import drape
from measure import Measurements

NOT_COPIED = ("hand", "thumb", "index", "middle", "ring", "pinky", "head", "foot", "ball")  # bones cloth never follows
LEG_SHARE = 0.85  # how much the skirt at the knees follows the thighs rather than the hips
MIDDLE_BLEND = 0.07  # how wide the skirt's front and back middle shares both thighs, metres
COPY_DEPTH = 0.3  # share of the skirt, from the waist down, whose bones still come from the body under it
SMOOTHING_PASSES = 6  # neighbouring points of cloth never pull far apart
MOST_BONES = 4
LEAST_WEIGHT = 1e-3
COVER_REACH = 0.6  # how far out from the skin the cloth that hides it may be, metres
ABOVE_HEM = 0.03  # skin this close above the hem stays: it shows as the skirt swings


def ease(x: float) -> float:
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


def strongest(weights: dict) -> dict:
    best = sorted(weights.items(), key=lambda item: -item[1])[:MOST_BONES]
    total = sum(weight for _, weight in best) or 1.0
    return {bone: weight / total for bone, weight in best if weight > 0}


def skirt_bones(point, m: Measurements) -> dict:
    """Below the waist: the hips, and more and more the thigh on its side towards the knee."""
    share = LEG_SHARE * ease((m.waist_z - point.z) / (m.waist_z - m.knee_z))
    left = 1 / (1 + math.exp(-point.x / MIDDLE_BLEND))
    return {"pelvis": 1 - share, "thigh_l": share * left, "thigh_r": share * (1 - left)}


def bone_weights(dress: bpy.types.Object, skin: bpy.types.Object, rig: bpy.types.Object, m: Measurements) -> list[dict]:
    """Each point's bones: where the cloth lies on the body, the body's own there; down the skirt, more and more the hips and thighs,
    so it swings with the legs without tearing between them."""
    names = {bone.name for bone in rig.data.bones}
    weights = blib.group_weights(skin)
    owner = body.dominant_bones(skin, names)
    sources = [i for i, bone in zip(range(len(skin.data.vertices)), owner) if bone and not any(word in bone for word in NOT_COPIED)]
    nearest = KDTree(len(sources))
    for n, i in enumerate(sources):
        nearest.insert(skin.data.vertices[i].co, n)
    nearest.balance()
    hem_z = min(v.co.z for v in dress.data.vertices)
    rows = []
    for vertex in dress.data.vertices:
        copied = {bone: w for bone, w in weights[sources[nearest.find(vertex.co)[1]]].items() if bone in names}
        if vertex.co.z >= m.waist_z:
            rows.append(strongest(copied))
            continue
        share = 1 - ease((m.waist_z - vertex.co.z) / (m.waist_z - hem_z) / COPY_DEPTH)
        made = skirt_bones(vertex.co, m)
        total = sum(copied.values()) or 1.0
        rows.append(strongest({bone: (1 - share) * made.get(bone, 0.0) + share * copied.get(bone, 0.0) / total for bone in set(made) | set(copied)}))
    return rows


def smoothed(dress: bpy.types.Object, rows: list[dict]) -> list[dict]:
    """Each point's bones blended with its neighbours' a few times over."""
    bones = sorted({bone for row in rows for bone in row})
    column = {bone: c for c, bone in enumerate(bones)}
    table = np.zeros((len(rows), len(bones)))
    for i, row in enumerate(rows):
        for bone, weight in row.items():
            table[i, column[bone]] = weight
    neighbours = [[] for _ in rows]
    for edge in dress.data.edges:
        a, b = edge.vertices
        neighbours[a].append(b)
        neighbours[b].append(a)
    for _ in range(SMOOTHING_PASSES):
        table = 0.5 * table + 0.5 * np.array([table[near].mean(0) if near else table[i] for i, near in enumerate(neighbours)])
    return [strongest({bones[c]: table[i, c] for c in np.nonzero(table[i] > LEAST_WEIGHT)[0]}) for i in range(len(rows))]


def rig_garment(dress: bpy.types.Object, skin: bpy.types.Object, rig: bpy.types.Object, m: Measurements) -> None:
    groups = {}
    for i, row in enumerate(smoothed(dress, bone_weights(dress, skin, rig, m))):
        for bone, weight in row.items():
            if bone not in groups:
                groups[bone] = dress.vertex_groups.new(name=bone)
            groups[bone].add([i], weight, "REPLACE")
    dress.parent = rig
    dress.modifiers.new("rig", "ARMATURE").object = rig


def drop_covered_skin(skin: bpy.types.Object, dress: bpy.types.Object) -> None:
    """Skin is hidden where, looking out from it, the first thing met is the cloth from inside (not a sleeve seen from outside,
    as from the forearm's inner side), above the hem."""
    cloth = BVHTree.FromPolygons([tuple(v.co) for v in dress.data.vertices], [list(face.vertices) for face in dress.data.polygons])
    hem_z = min(v.co.z for v in dress.data.vertices)
    hidden = []
    for vertex in skin.data.vertices:
        hit, normal, _, _ = cloth.ray_cast(vertex.co + vertex.normal * 0.001, vertex.normal, COVER_REACH)
        hidden.append(hit is not None and normal.dot(vertex.normal) > 0 and vertex.co.z > hem_z + ABOVE_HEM)
    blib.keep_faces(skin, lambda vertices: not all(hidden[i] for i in vertices))


def make_garment(m: Measurements, design: dict, skin: bpy.types.Object, rig: bpy.types.Object) -> bpy.types.Object:
    """The garment the design describes, sewn onto the skin and following the rig's bones."""
    dress = drape.sew_dress(m, design, skin)
    rig_garment(dress, skin, rig, m)
    return dress
