"""Gives a figure drawn over a family's body that body's skeleton and skin weights: weights are copied where the figure
lies on the body (close and facing the same way) and filled in smoothly over the figure's surface elsewhere (robust skin
weight transfer, Abdrashitov et al. 2023). Before copying, the body's arms are turned and stretched onto the figure's
(a drawing's arms hang higher or reach further than the body's); the figure is put back into the rest pose after, and
the skeleton keeps the figure's arm length.
"""
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from scipy.sparse import coo_matrix, diags
from scipy.sparse.csgraph import connected_components
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

BODY_PARTS = ("body", "head", "shirt", "skirt", "trousers", "boots", "limbs")  # a body's own parts, not its far copies
MATCH_DISTANCE_SHARE = 0.05  # of the body's diagonal: further from the body, a point isn't on it
MATCH_ANGLE = np.radians(35)  # a point facing further from the body's surface isn't on it
SEAM_WELD = 1e-5
MOST_FACES = 10000
MAX_INFLUENCES = 4
WEIGHT_FLOOR = 1e-4
# arms: turned when the figure's differ by this much, stretched when longer or shorter by this share
ARM_TURN_MIN = np.radians(5)
ARM_STRETCH_MIN = 0.03
ARM_STRETCH_RANGE = (0.75, 1.5)
ARM_TIP_SHARE = 0.96  # points this far from the shoulder, of the arm's furthest, are the arm's tip
ARM_ROOT = "upperarm_"  # every arm chain starts at a bone named so, a family's extra arms too
ARM_BONE_WORDS = ("clavicle", "upperarm", "lowerarm", "hand", "thumb", "index", "middle", "ring", "pinky", "socket_hand")
FINGERS = ("thumb", "index", "middle", "ring", "pinky")
# layers of cloth lying on each other (an apron on a dress) blend weights with points this close (share of the diagonal)
LAYER_SHARE = 0.012
LAYER_PASSES = 3
# cloth just under another layer takes the weights of the surface a ray outward meets within this many metres
UNDER_LAYER_GAP = 0.10
UNDER_LAYER_ROUNDS = 3
LEVEL_SHARE = 0.3  # a normal across the way out from the bone says nothing of which way is out
RAY_START = 1e-4


class Surface:
    """A triangulated surface in world space, with a row of bone weights per point."""

    def __init__(self, points: np.ndarray, weights: np.ndarray, triangles: list) -> None:
        self.points = points
        self.weights = weights
        self.triangles = triangles
        self.tree = BVHTree.FromPolygons([tuple(p) for p in points], triangles)


def body_meshes() -> list:
    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH" and obj.name in BODY_PARTS]
    return meshes or [obj for obj in bpy.data.objects if obj.type == "MESH" and obj.vertex_groups]


def body_surface(meshes: list, bone_names: list) -> Surface:
    """The body's parts as the armature stands now."""
    bone_index = {name: i for i, name in enumerate(bone_names)}
    points, weights, triangles = [], [], []
    for obj in meshes:
        evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        mesh = evaluated.to_mesh()
        base = len(points)
        group_names = {group.index: group.name for group in obj.vertex_groups}
        for vertex in mesh.vertices:
            points.append(tuple(obj.matrix_world @ vertex.co))
            row = np.zeros(len(bone_names))
            for element in vertex.groups:
                name = group_names.get(element.group)
                if name in bone_index:
                    row[bone_index[name]] = element.weight
            weights.append(row)
        mesh.calc_loop_triangles()
        triangles += [[base + i for i in triangle.vertices] for triangle in mesh.loop_triangles]
        evaluated.to_mesh_clear()
    return Surface(np.array(points), np.array(weights), triangles)


def imported_figure(path: str) -> bpy.types.Object:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    figure = next(obj for obj in bpy.data.objects if obj not in before and obj.type == "MESH")
    bpy.context.view_layer.update()
    figure.data.transform(figure.matrix_world.copy())
    figure.parent = None
    figure.matrix_world.identity()
    return figure


def fit_to_body(figure: bpy.types.Object, body: Surface) -> None:
    """The figure scaled to the body's height, standing where it stands."""
    lo, hi = body.points.min(0), body.points.max(0)
    points = np.array([tuple(v.co) for v in figure.data.vertices])
    figure_lo, figure_hi = points.min(0), points.max(0)
    scale = (hi[2] - lo[2]) / (figure_hi[2] - figure_lo[2])
    centre = (figure_lo + figure_hi) / 2
    for v in figure.data.vertices:
        v.co = Vector(((v.co.x - centre[0]) * scale + (lo[0] + hi[0]) / 2, (v.co.y - centre[1]) * scale + (lo[1] + hi[1]) / 2, (v.co.z - figure_lo[2]) * scale + lo[2]))


def cleared_pose(rig: bpy.types.Object):
    """The rig's own pose and clip taken off (a model may hold one active); the clip is given back to put on again."""
    saved = rig.animation_data.action if rig.animation_data else None
    if rig.animation_data:
        rig.animation_data.action = None
    for pose_bone in rig.pose.bones:
        pose_bone.rotation_mode = "QUATERNION"
        pose_bone.rotation_quaternion = (1, 0, 0, 0)
        pose_bone.location = (0, 0, 0)
        pose_bone.scale = (1, 1, 1)
    return saved


def nearest_bones(rig: bpy.types.Object, bone_names: list, moving: list, points: np.ndarray) -> np.ndarray:
    heads = np.array([tuple(rig.matrix_world @ rig.data.bones[bone_names[j]].head_local) for j in moving])
    tails = np.array([tuple(rig.matrix_world @ rig.data.bones[bone_names[j]].tail_local) for j in moving])
    best = np.full(len(points), -1)
    best_distance = np.full(len(points), np.inf)
    for j, head, tail in zip(moving, heads, tails):
        along = tail - head
        t = np.clip((points - head) @ along / max(along @ along, 1e-12), 0, 1)
        distance = np.linalg.norm(points - (head + t[:, None] * along), axis=1)
        closer = distance < best_distance
        best_distance[closer] = distance[closer]
        best[closer] = j
    return best


def arm_tip(points: np.ndarray, shoulder: Vector) -> Vector:
    reach = np.linalg.norm(points - np.array(tuple(shoulder)), axis=1)
    return Vector(points[reach >= reach.max() * ARM_TIP_SHARE].mean(0))


def fit_arms(rig: bpy.types.Object, bone_names: list, body: Surface, figure: bpy.types.Object) -> tuple[bool, dict]:
    """Poses each of the body's arms onto the figure's: turned about the shoulder until their tips point the same way,
    stretched until the fingertips meet. A point is in an arm when its nearest bone and the body surface nearest it are
    both in that arm's chain, so two arms on one side stay apart, and a skirt beside a hand isn't taken for the arm."""
    bone_index = {name: i for i, name in enumerate(bone_names)}
    points = np.array([tuple(v.co) for v in figure.data.vertices])
    moving = [j for j in range(len(bone_names)) if body.weights[:, j].max() > 0]
    body_bone = body.weights.argmax(1)
    figure_bone = nearest_bones(rig, bone_names, moving, points)
    figure_surface = np.array([body_bone[body.triangles[body.tree.find_nearest(Vector(p))[2]][0]] for p in points])
    to_rig = rig.matrix_world.to_3x3()
    turned, stretched = False, {}
    for bone in [bone for bone in rig.data.bones if bone.name.startswith(ARM_ROOT)]:
        chain = [bone_index[b.name] for b in [bone, *bone.children_recursive]]
        in_figure = np.isin(figure_bone, chain) & np.isin(figure_surface, chain)
        in_body = np.isin(body_bone, chain)
        if not in_figure.any() or not in_body.any():
            continue
        shoulder = rig.matrix_world @ bone.head_local
        body_tip, figure_tip = arm_tip(body.points[in_body], shoulder), arm_tip(points[in_figure], shoulder)
        turn = (body_tip - shoulder).rotation_difference(figure_tip - shoulder)
        stretch = float(np.clip((figure_tip - shoulder).length / (body_tip - shoulder).length, *ARM_STRETCH_RANGE))
        print("arm", bone.name, "turned", round(float(np.degrees(turn.angle)), 1), "degrees, stretched", round(stretch, 3))
        pose_bone = rig.pose.bones[bone.name]
        if turn.angle >= ARM_TURN_MIN:
            in_rig = to_rig.inverted() @ turn.to_matrix() @ to_rig
            rest = bone.matrix_local.to_3x3()
            pose_bone.rotation_quaternion = (rest.inverted() @ in_rig @ rest).to_quaternion()
            turned = True
        if abs(stretch - 1) >= ARM_STRETCH_MIN:
            pose_bone.scale = (stretch, stretch, stretch)
            stretched[bone.name] = stretch
    return turned, stretched


def seam_nodes(mesh) -> np.ndarray:
    """Vertices split at texture seams are one point of the surface: the index of the one each is welded to."""
    finder = KDTree(len(mesh.vertices))
    for v in mesh.vertices:
        finder.insert(v.co, v.index)
    finder.balance()
    weld = np.full(len(mesh.vertices), -1)
    for v in mesh.vertices:
        if weld[v.index] < 0:
            for _, j, _ in finder.find_range(v.co, SEAM_WELD):
                weld[j] = v.index
    return np.unique(weld, return_inverse=True)[1]


def copied_weights(mesh, body: Surface) -> tuple[np.ndarray, np.ndarray]:
    """Each vertex's weights from the nearest point of the body, and whether it lies on the body there."""
    diagonal = float(np.linalg.norm(body.points.max(0) - body.points.min(0)))
    weights = np.zeros((len(mesh.vertices), body.weights.shape[1]))
    matched = np.zeros(len(mesh.vertices), bool)
    for i, v in enumerate(mesh.vertices):
        hit, normal, face, distance = body.tree.find_nearest(v.co)
        corners = body.triangles[face]
        a, b, c = (body.points[j] for j in corners)
        p = np.array(tuple(hit))
        ab, ac, ap = b - a, c - a, p - a
        d00, d01, d11, d20, d21 = ab @ ab, ab @ ac, ac @ ac, ap @ ab, ap @ ac
        denominator = d00 * d11 - d01 * d01 or 1e-12
        wb = (d11 * d20 - d01 * d21) / denominator
        wc = (d00 * d21 - d01 * d20) / denominator
        weights[i] = (1 - wb - wc) * body.weights[corners[0]] + wb * body.weights[corners[1]] + wc * body.weights[corners[2]]
        matched[i] = distance <= MATCH_DISTANCE_SHARE * diagonal and abs(v.normal @ normal) >= np.cos(MATCH_ANGLE)
    print("on the body", int(matched.sum()), "of", len(mesh.vertices), "vertices")
    return weights, matched


def filled_weights(mesh, weights: np.ndarray, matched: np.ndarray) -> np.ndarray:
    """Weights off the body are harmonic over the figure's edges, held at those on it; an island off the body keeps its nearest."""
    node_of = seam_nodes(mesh)
    count = node_of.max() + 1
    edges = node_of[np.array([tuple(edge.vertices) for edge in mesh.edges])]
    edges = edges[edges[:, 0] != edges[:, 1]]
    adjacency = coo_matrix((np.ones(2 * len(edges)), (np.r_[edges[:, 0], edges[:, 1]], np.r_[edges[:, 1], edges[:, 0]])), shape=(count, count)).tocsr()
    adjacency.data[:] = 1.0
    node_weights = np.zeros((count, weights.shape[1]))
    held = np.zeros(count, bool)
    for i, node in enumerate(node_of):
        if matched[i] and not held[node]:
            node_weights[node] = weights[i]
            held[node] = True
        elif not held[node]:
            node_weights[node] = weights[i]
    _, island = connected_components(adjacency, directed=False)
    for k in np.unique(island):
        if not held[island == k].any():
            held[island == k] = True
    laplacian = (diags(np.asarray(adjacency.sum(1)).ravel()) - adjacency).tocsr()
    free, fixed = np.where(~held)[0], np.where(held)[0]
    if len(free):
        node_weights[free] = spsolve(laplacian[free][:, free].tocsc(), -(laplacian[free][:, fixed] @ node_weights[fixed]))
    print("filled in", len(free), "of", count, "surface points")
    return node_weights[node_of]


def blend_layers(points: np.ndarray, weights: np.ndarray, in_arm: np.ndarray, diagonal: float) -> np.ndarray:
    """Layers of cloth lying on each other move together: weights blend with points close in space, never across an arm."""
    radius = LAYER_SHARE * diagonal
    pairs = cKDTree(points).query_pairs(radius, output_type="ndarray")
    pairs = pairs[~in_arm[pairs[:, 0]] & ~in_arm[pairs[:, 1]]]
    if not len(pairs):
        return weights
    closeness = 1 - np.linalg.norm(points[pairs[:, 0]] - points[pairs[:, 1]], axis=1) / radius
    count = len(points)
    blend = coo_matrix((np.r_[closeness, closeness], (np.r_[pairs[:, 0], pairs[:, 1]], np.r_[pairs[:, 1], pairs[:, 0]])), shape=(count, count)).tocsr() + diags(np.ones(count))
    blend = diags(1 / np.asarray(blend.sum(1)).ravel()) @ blend
    for _ in range(LAYER_PASSES):
        weights = blend @ weights
    return weights


def bone_segments(rig: bpy.types.Object, bone_names: list) -> np.ndarray:
    return np.array([[tuple(rig.matrix_world @ rig.pose.bones[name].head), tuple(rig.matrix_world @ rig.pose.bones[name].tail)] for name in bone_names])


def nearest_on(segment: np.ndarray, point: np.ndarray) -> np.ndarray:
    along = segment[1] - segment[0]
    return segment[0] + np.clip((point - segment[0]) @ along / max(along @ along, 1e-12), 0, 1) * along


def under_layers(mesh, points: np.ndarray, weights: np.ndarray, in_arm: np.ndarray, segments: np.ndarray) -> np.ndarray:
    """Cloth just under another layer (a dress under an apron, an apron's own inner wall) takes the weights of the surface
    a short ray outward, away from its own bone, meets; rounds pass the outermost surface's weights inward. A surface
    whose own bone lies beyond it, seen from the vertex, is a limb wrapped round that bone, free to move away."""
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.faces.ensure_lookup_table()
    tree = BVHTree.FromBMesh(bm)
    face_vertices = [[v.index for v in face.verts] for face in bm.faces]
    bm.free()
    for _ in range(UNDER_LAYER_ROUNDS):
        copied = 0
        settled = weights.copy()
        own = weights.argmax(1)
        for i, v in enumerate(mesh.vertices):
            if in_arm[i]:
                continue
            away = points[i] - nearest_on(segments[own[i]], points[i])
            away /= max(np.linalg.norm(away), 1e-9)
            normal = np.array(tuple(v.normal))
            facing = normal @ away
            if abs(facing) < LEVEL_SHARE:
                continue
            out = Vector(normal if facing > 0 else -normal)
            hit, _, face, _ = tree.ray_cast(v.co + out * RAY_START, out, UNDER_LAYER_GAP)
            if hit is None:
                continue
            corners = face_vertices[face]
            if any(in_arm[j] for j in corners):
                continue
            hit_point, outward = np.array(tuple(hit)), np.array(tuple(out))
            if any((nearest_on(segments[j], hit_point) - hit_point) @ outward > 0 for j in set(own[corners])):
                continue
            nearness = 1 / np.maximum(np.linalg.norm(points[corners] - hit_point, axis=1), 1e-6)
            settled[i] = (nearness / nearness.sum()) @ weights[corners]
            copied += 1
        weights = settled
        print("under layers: took the weights of the surface over them", copied, "vertices")
    return weights


def fingers_into_hands(weights: np.ndarray, bone_names: list) -> None:
    """A generated hand's fingers never lie where the body's do: each finger's weight goes to its hand, which moves as one piece."""
    bone_index = {name: i for i, name in enumerate(bone_names)}
    for j, name in enumerate(bone_names):
        if name.startswith(FINGERS):
            hand = bone_index.get("hand_" + name.rsplit("_", 1)[-1])
            if hand is not None:
                weights[:, hand] += weights[:, j]
                weights[:, j] = 0


def strongest(weights: np.ndarray) -> np.ndarray:
    weights = np.clip(weights, 0, None)
    kept = np.zeros_like(weights, bool)
    np.put_along_axis(kept, np.argsort(-weights, 1)[:, :MAX_INFLUENCES], True, 1)
    weights = np.where(kept, weights, 0)
    return weights / np.maximum(weights.sum(1, keepdims=True), 1e-9)


def back_to_rest(rig: bpy.types.Object, mesh, weights: np.ndarray, bone_names: list) -> None:
    """The figure, weighted in the body's turned pose, moved back into the rest pose by undoing its skinning."""
    to_world = rig.matrix_world
    skinning = np.array([np.array(to_world @ rig.pose.bones[name].matrix @ rig.data.bones[name].matrix_local.inverted() @ to_world.inverted()) for name in bone_names])
    blended = (weights @ skinning.reshape(len(bone_names), 16)).reshape(-1, 4, 4)
    posed = np.c_[np.array([tuple(v.co) for v in mesh.vertices]), np.ones(len(mesh.vertices))]
    rest = np.einsum("nij,nj->ni", np.linalg.inv(blended), posed)
    for v, point in zip(mesh.vertices, rest):
        v.co = Vector(point[:3])
    for pose_bone in rig.pose.bones:
        pose_bone.rotation_quaternion = (1, 0, 0, 0)
    mesh.update()


def lengthen_arms(rig: bpy.types.Object, stretched: dict) -> None:
    """The skeleton keeps the figure's arm length: its arm bones are moved out from the shoulder, never turned."""
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, stretch in stretched.items():
        root = rig.data.edit_bones[name]
        pivot = root.head.copy()
        for bone in [root, *root.children_recursive]:
            bone.head = pivot + (bone.head - pivot) * stretch
            bone.tail = pivot + (bone.tail - pivot) * stretch
    bpy.ops.object.mode_set(mode="OBJECT")
    print("arm bones lengthened", {name: round(stretch, 3) for name, stretch in stretched.items()})


def give_weights(figure: bpy.types.Object, weights: np.ndarray, bone_names: list) -> None:
    for name in bone_names:
        figure.vertex_groups.new(name=name)
    for j, name in enumerate(bone_names):
        group = figure.vertex_groups[name]
        for i in np.nonzero(weights[:, j] > WEIGHT_FLOOR)[0]:
            group.add([int(i)], float(weights[i, j]), "REPLACE")


def rig_on_body(figure_path: str, body_path: str) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Loads the body and the figure into the (empty) scene and leaves the figure skinned to the body's skeleton, at rest."""
    bpy.ops.import_scene.gltf(filepath=body_path)
    rig = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    meshes = body_meshes()
    for obj in [obj for obj in bpy.data.objects if obj.type == "MESH" and obj not in meshes]:
        bpy.data.objects.remove(obj, do_unlink=True)
    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    bone_names = [bone.name for bone in rig.data.bones]
    body = body_surface(meshes, bone_names)
    figure = imported_figure(figure_path)
    fit_to_body(figure, body)
    saved = cleared_pose(rig)
    turned, stretched = fit_arms(rig, bone_names, body, figure)
    if turned or stretched:
        rig.data.pose_position = "POSE"
        bpy.context.view_layer.update()
        body = body_surface(meshes, bone_names)
    mesh = figure.data
    weights = filled_weights(mesh, *copied_weights(mesh, body))
    points = np.array([tuple(v.co) for v in mesh.vertices])
    in_arm = weights[:, [j for j, name in enumerate(bone_names) if any(word in name for word in ARM_BONE_WORDS)]].sum(1) > 0.5
    weights = blend_layers(points, weights, in_arm, float(np.linalg.norm(body.points.max(0) - body.points.min(0))))
    bpy.context.view_layer.update()
    weights = under_layers(mesh, points, weights, in_arm, bone_segments(rig, bone_names))
    fingers_into_hands(weights, bone_names)
    weights = strongest(weights)
    for name in stretched:
        rig.pose.bones[name].scale = (1, 1, 1)  # the stretch goes into the skeleton below, not the figure
    bpy.context.view_layer.update()
    if turned:
        back_to_rest(rig, mesh, weights, bone_names)
    if stretched:
        lengthen_arms(rig, stretched)
    if rig.animation_data:
        rig.animation_data.action = saved
    give_weights(figure, weights, bone_names)
    if len(mesh.polygons) > MOST_FACES:
        cut = figure.modifiers.new("cut", "DECIMATE")
        cut.ratio = MOST_FACES / len(mesh.polygons)
        bpy.context.view_layer.objects.active = figure
        bpy.ops.object.modifier_apply(modifier="cut")
    for obj in [obj for obj in bpy.data.objects if obj.type == "MESH" and obj is not figure]:
        bpy.data.objects.remove(obj, do_unlink=True)
    figure.parent = rig
    figure.modifiers.new("skeleton", "ARMATURE").object = rig
    rig.data.pose_position = "POSE"
    return rig, figure
