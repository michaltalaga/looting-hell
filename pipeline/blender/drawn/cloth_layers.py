"""Settles a rigged figure's cloth, for any skeleton: bones are known only by the skeleton's shape, never by name.

- Cloth lying just under another layer (a dress under an apron, the apron's own inner wall: generated cloth is a thin
  closed shell) moves exactly as the surface over it, or it pokes through when the figure moves.
- Loose cloth (a skirt, an apron) far from the bones blends its weights with points near it in space, so the cloth
  between the legs follows both legs instead of splitting along a line between them.
- Parts the generator fused where they touched in the drawing (a hand against the hip, two feet) are cut apart.
"""
from collections import deque

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

LAYER_GAP_SHARE = 0.12  # of the figure's height: layers this close move as one (an apron hangs well off the skirt)
LAYER_ROUNDS = 3
LEVEL_SHARE = 0.3  # a normal across the way out from the bone says nothing of which way is out
RAY_START_SHARE = 1e-4
MAX_INFLUENCES = 4
WEIGHT_FLOOR = 1e-4
LOOSE_FROM, LOOSE_TO = 0.045, 0.09  # of the height: distance from the nearest bone where cloth starts and is fully loose
LOOSE_RADIUS = 0.05  # of the height: how far the blending reaches
LOOSE_PASSES = 20
MAX_LOOSE_HOPS = 4  # left calf to right calf is 4; a hand is further from any leg
# fused parts are joined by faces between bones far apart in the tree, which stretch as the parts move apart; only where
# every corner lies tight on a bone, since loose cloth (a cloak from the shoulders past the hips) changes bones along its length
MAX_JOIN_HOPS = 5  # a skirt from one calf to the other foot is 5; a hand is 7 from the next arm's forearm, 8 from a thigh


def bone_hops(bones: list) -> np.ndarray:
    """Steps between every two bones along the tree."""
    index = {bone.name: i for i, bone in enumerate(bones)}
    links = [[] for _ in bones]
    for i, bone in enumerate(bones):
        if bone.parent:
            links[i].append(index[bone.parent.name])
            links[index[bone.parent.name]].append(i)
    hops = np.full((len(bones), len(bones)), len(bones), int)
    for start in range(len(bones)):
        hops[start, start] = 0
        queue = deque([start])
        while queue:
            at = queue.popleft()
            for step in links[at]:
                if hops[start, step] > hops[start, at] + 1:
                    hops[start, step] = hops[start, at] + 1
                    queue.append(step)
    return hops


def nearest_on(segment: np.ndarray, point: np.ndarray) -> np.ndarray:
    along = segment[1] - segment[0]
    return segment[0] + np.clip((point - segment[0]) @ along / max(along @ along, 1e-12), 0, 1) * along


def weights_of(figure: bpy.types.Object, bones: list) -> np.ndarray:
    index = {bone.name: i for i, bone in enumerate(bones)}
    group_bone = {group.index: index.get(group.name) for group in figure.vertex_groups}
    weights = np.zeros((len(figure.data.vertices), len(bones)))
    for v in figure.data.vertices:
        for element in v.groups:
            j = group_bone.get(element.group)
            if j is not None:
                weights[v.index, j] = element.weight
    return weights


def under_layers(figure: bpy.types.Object, points: np.ndarray, normals: list, weights: np.ndarray, segments: np.ndarray, height: float) -> np.ndarray:
    """Each vertex takes the weights of the surface a short ray outward (away from its own bone) meets; rounds pass the
    outermost surface's weights inward. A surface whose own bone lies beyond it, seen from the vertex, is a limb wrapped
    round that bone (an arm beside the body, a hand on the hip), free to move away, so the vertex keeps its own."""
    gap = LAYER_GAP_SHARE * height
    bm = bmesh.new()
    bm.from_mesh(figure.data)
    bm.transform(figure.matrix_world)
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    face_vertices = [[v.index for v in face.verts] for face in bm.faces]
    bm.free()
    for _ in range(LAYER_ROUNDS):
        copied = 0
        settled = weights.copy()
        own = weights.argmax(1)
        for i, normal in enumerate(normals):
            away = points[i] - nearest_on(segments[own[i]], points[i])
            away /= max(np.linalg.norm(away), 1e-9)
            facing = np.array(tuple(normal)) @ away
            if abs(facing) < LEVEL_SHARE:
                continue
            out = normal if facing > 0 else -normal
            hit, _, face, _ = tree.ray_cast(Vector(points[i]) + out * RAY_START_SHARE * height, out, gap)
            if hit is None:
                continue
            corners = face_vertices[face]
            hit_point, outward = np.array(tuple(hit)), np.array(tuple(out))
            if any((nearest_on(segments[j], hit_point) - hit_point) @ outward > 0 for j in set(own[corners])):
                continue
            nearness = 1 / np.maximum(np.linalg.norm(points[corners] - hit_point, axis=1), 1e-9)
            settled[i] = (nearness / nearness.sum()) @ weights[corners]
            copied += 1
        weights = settled
        print("cloth layers: took the weights of the surface over them", copied, "vertices")
    return weights


def distance_to_bones(points: np.ndarray, segments: np.ndarray) -> np.ndarray:
    along = segments[:, 1] - segments[:, 0]
    t = np.clip(np.einsum("nbk,bk->nb", points[:, None, :] - segments[None, :, 0], along) / np.maximum((along * along).sum(1), 1e-12), 0, 1)
    return np.linalg.norm(points[:, None, :] - (segments[None, :, 0] + t[..., None] * along[None]), axis=2).min(1)


def loose_blend(points: np.ndarray, weights: np.ndarray, looseness: np.ndarray, hops: np.ndarray, height: float) -> np.ndarray:
    radius = LOOSE_RADIUS * height
    pairs = cKDTree(points).query_pairs(radius, output_type="ndarray")
    own = weights.argmax(1)
    pairs = pairs[hops[own[pairs[:, 0]], own[pairs[:, 1]]] <= MAX_LOOSE_HOPS]
    closeness = np.exp(-(np.linalg.norm(points[pairs[:, 0]] - points[pairs[:, 1]], axis=1) / (radius / 2)) ** 2)
    count = len(points)
    blend = coo_matrix((np.r_[closeness, closeness], (np.r_[pairs[:, 0], pairs[:, 1]], np.r_[pairs[:, 1], pairs[:, 0]])), shape=(count, count)).tocsr() + diags(np.ones(count))
    blend = diags(1 / np.asarray(blend.sum(1)).ravel()) @ blend
    for _ in range(LOOSE_PASSES):
        weights = (1 - looseness[:, None]) * weights + looseness[:, None] * (blend @ weights)
    return weights


def strongest(weights: np.ndarray) -> np.ndarray:
    kept = np.zeros_like(weights, bool)
    np.put_along_axis(kept, np.argsort(-weights, 1)[:, :MAX_INFLUENCES], True, 1)
    weights = np.where(kept, weights, 0)
    return weights / np.maximum(weights.sum(1, keepdims=True), 1e-9)


def give_weights(figure: bpy.types.Object, weights: np.ndarray, bones: list) -> None:
    names = [group.name for group in figure.vertex_groups]
    figure.vertex_groups.clear()
    for name in names:
        figure.vertex_groups.new(name=name)
    for j, bone in enumerate(bones):
        group = figure.vertex_groups.get(bone.name)
        if group is not None:
            for i in np.nonzero(weights[:, j] > WEIGHT_FLOOR)[0]:
                group.add([int(i)], float(weights[i, j]), "REPLACE")


def cut_fused_parts(figure: bpy.types.Object, weights: np.ndarray, hops: np.ndarray, bones: list, tight: np.ndarray) -> None:
    own = weights.argmax(1)
    fused, joins = [], {}
    for face in figure.data.polygons:
        corners = list(face.vertices)
        between = hops[np.ix_(own[corners], own[corners])]
        if between.max() <= MAX_JOIN_HOPS or not tight[corners].all():
            continue
        fused.append(face.index)
        i, k = np.unravel_index(between.argmax(), between.shape)
        pair = tuple(sorted((bones[own[corners][i]].name, bones[own[corners][k]].name)))
        joins[pair] = joins.get(pair, 0) + 1
    if fused:
        bm = bmesh.new()
        bm.from_mesh(figure.data)
        bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in fused], context="FACES")
        bm.to_mesh(figure.data)
        bm.free()
        figure.data.update()
    print("faces joining far parts cut", len(fused), sorted(joins.items(), key=lambda join: -join[1])[:6])


def settle(rig: bpy.types.Object, figure: bpy.types.Object, loose_cloth: bool) -> None:
    """A family that wears nothing hanging (a dog, a worm) passes loose_cloth False."""
    saved = rig.animation_data.action if rig.animation_data else None
    if rig.animation_data:
        rig.animation_data.action = None
    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    bones = list(rig.data.bones)
    segments = np.array([[tuple(rig.matrix_world @ bone.head_local), tuple(rig.matrix_world @ bone.tail_local)] for bone in bones])
    hops = bone_hops(bones)
    to_world = figure.matrix_world
    to_world_normal = to_world.to_3x3().inverted().transposed()
    points = np.array([tuple(to_world @ v.co) for v in figure.data.vertices])
    normals = [(to_world_normal @ v.normal).normalized() for v in figure.data.vertices]
    height = float(points[:, 2].max() - points[:, 2].min())
    weights = under_layers(figure, points, normals, weights_of(figure, bones), segments, height)
    from_bone = distance_to_bones(points, segments)
    looseness = np.clip((from_bone / height - LOOSE_FROM) / (LOOSE_TO - LOOSE_FROM), 0, 1) * loose_cloth
    print("loose cloth vertices", int((looseness > 0).sum()), "fully", int((looseness >= 1).sum()))
    weights = strongest(loose_blend(points, weights, looseness, hops, height))
    give_weights(figure, weights, bones)
    cut_fused_parts(figure, weights, hops, bones, from_bone < LOOSE_FROM * height)
    rig.data.pose_position = "POSE"
    if rig.animation_data:
        rig.animation_data.action = saved
