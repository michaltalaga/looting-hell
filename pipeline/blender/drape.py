"""Sews a dress's pieces onto the body with Blender's cloth simulation: the pieces start wrapped round the
body, their seams pull shut while gravity is off, then the cloth settles under its weight, and the seams are
welded. The cut pieces, flat, are the cloth's rest shape, so it hangs as the pattern was cut."""
import bmesh
import bpy
import numpy as np

import arrange
import blib
import cut
import pattern
from measure import Measurements

SEWING_FRAMES = 40  # gravity off while the seams pull shut
SETTLING_FRAMES = 40
GRAVITY_FADE = 5  # frames either side of the end of sewing over which gravity comes in
QUALITY = 10
VERTEX_MASS = 0.1  # kg
STRETCH_STIFFNESS = 50
SHEAR_STIFFNESS = 20
BEND_STIFFNESS = 0.5
AIR_DAMPING = 5
SEWING_FORCE = 80  # strong enough to close the shoulders over the ridge; with pieces placed round the body it doesn't crumple them
SKIN_THICKNESS = 0.005
SKIN_FRICTION = 5
CLOTH_DISTANCE = 0.004
COLLISION_QUALITY = 4
FLAT_LAYOUT_GAP = 0.2  # metres between pieces where they lie flat, in the cloth's own texture space
NORMAL_VOTE_EVERY = 5


def seam_pairs(pieces: dict, counts: dict, spans: dict):
    """The points of a seam's two edges, paired in order."""

    def pairs(piece_a, edge_a, piece_b, edge_b, reverse):
        ring_a = sum(counts[(piece_a, edge)] for edge, _ in pieces[piece_a])
        ring_b = sum(counts[(piece_b, edge)] for edge, _ in pieces[piece_b])
        a = cut.edge_points(spans[piece_a][edge_a], ring_a)
        b = cut.edge_points(spans[piece_b][edge_b], ring_b)
        return list(zip(a, b[::-1] if reverse else b))

    return pairs


def place_pieces(m: Measurements, pieces: dict, sleeve_cut: pattern.SleeveCut) -> tuple[dict, dict, object]:
    """Each piece cut into triangles and placed round the body; returns the flat cut, the placed points, and the seams' point pairs."""
    counts = cut.segment_counts(pieces, pattern.SEAMS)
    flat, spans, rings = {}, {}, {}
    for name, edges in pieces.items():
        rings[name], spans[name] = cut.outline(name, edges, counts)
        flat[name] = cut.triangulate(rings[name])
    pairs = seam_pairs(pieces, counts, spans)
    placed = {name: arrange.torso_piece(m, flat[name][0], rings[name], name == "front") for name in pattern.TORSO_PIECES}
    arrange.draw_wide_seams_together(m, [seam for seam in pattern.SEAMS if seam[0] in placed and seam[2] in placed], pairs, flat, placed)
    for name, side in pattern.SLEEVES.items():
        angles, positions = [], []
        for piece_a, edge_a, piece_b, edge_b, reverse in pattern.SEAMS:
            if piece_a == name and edge_a.startswith("cap"):
                for i, j in pairs(piece_a, edge_a, piece_b, edge_b, reverse):
                    angles.append(np.pi * flat[name][0][i][0] / sleeve_cut.half)
                    positions.append(placed[piece_b][j])
        placed[name] = arrange.push_out(m, arrange.sleeve(m, flat[name][0], sleeve_cut, side, arrange.armhole_ring(angles, positions)))
    return flat, placed, pairs


def cloth_mesh(flat: dict, placed: dict, pairs) -> tuple[bpy.types.Object, list]:
    """One mesh of every piece: the cut lying flat is its basis (and its texture space, in metres), a shape key puts it round
    the body, and loose edges pair the seams' points for the simulation to sew."""
    points, faces, flat_points, starts, shift = [], [], [], {}, 0.0
    for name, (cut_points, triangles) in flat.items():
        starts[name] = len(points)
        points.extend(placed[name].tolist())
        faces.extend((triangles + starts[name]).tolist())
        low, high = cut_points.min(0), cut_points.max(0)
        flat_points.extend((cut_points + np.array([shift - low[0], 0])).tolist())
        shift += high[0] - low[0] + FLAT_LAYOUT_GAP
    seams = [(starts[a] + i, starts[b] + j) for a, ea, b, eb, reverse in pattern.SEAMS for i, j in pairs(a, ea, b, eb, reverse)]
    mesh = bpy.data.meshes.new("dress")
    mesh.from_pydata([(u, 0.0, v) for u, v in flat_points], [list(seam) for seam in seams], faces)
    layer = mesh.uv_layers.new(name="pattern")
    for loop in mesh.loops:
        layer.data[loop.index].uv = flat_points[loop.vertex_index]
    dress = blib.link(bpy.data.objects.new("dress", mesh))
    dress.shape_key_add(name="pattern")
    round_body = dress.shape_key_add(name="placed", from_mix=False)
    for i, point in enumerate(points):
        round_body.data[i].co = point
    round_body.value = 1.0
    return dress, seams


def simulate(dress: bpy.types.Object, skin: bpy.types.Object) -> None:
    """Sews and settles the cloth on the skin, then keeps the last frame as the dress's own shape."""
    collision = skin.modifiers.new("collision", "COLLISION")
    skin.collision.thickness_outer = SKIN_THICKNESS
    skin.collision.cloth_friction = SKIN_FRICTION
    cloth = dress.modifiers.new("cloth", "CLOTH")
    settings = cloth.settings
    settings.quality = QUALITY
    settings.mass = VERTEX_MASS
    settings.tension_stiffness = settings.compression_stiffness = STRETCH_STIFFNESS
    settings.shear_stiffness = SHEAR_STIFFNESS
    settings.bending_stiffness = BEND_STIFFNESS
    settings.air_damping = AIR_DAMPING
    settings.use_sewing_springs = True
    settings.sewing_force_max = SEWING_FORCE
    settings.rest_shape_key = dress.data.shape_keys.key_blocks["pattern"]
    cloth.collision_settings.distance_min = CLOTH_DISTANCE
    cloth.collision_settings.collision_quality = COLLISION_QUALITY
    scene = bpy.context.scene
    frames = SEWING_FRAMES + SETTLING_FRAMES
    scene.frame_start, scene.frame_end = 1, frames
    cloth.point_cache.frame_start, cloth.point_cache.frame_end = 1, frames
    weights = settings.effector_weights
    weights.gravity = 0.0
    weights.keyframe_insert("gravity", frame=1)
    weights.keyframe_insert("gravity", frame=SEWING_FRAMES - GRAVITY_FADE)
    weights.gravity = 1.0
    weights.keyframe_insert("gravity", frame=SEWING_FRAMES + GRAVITY_FADE)
    for frame in range(1, frames + 1):
        scene.frame_set(frame)
    settled = [tuple(v.co) for v in dress.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices]
    dress.modifiers.remove(cloth)
    dress.shape_key_clear()
    for vertex, point in zip(dress.data.vertices, settled):
        vertex.co = point
    dress.animation_data_clear()
    skin.modifiers.remove(collision)
    scene.frame_set(1)


def weld_seams(dress: bpy.types.Object, seams: list) -> None:
    """Each seam's paired points become one, the sewing edges go, and the faces turn one way."""
    mesh = bmesh.new()
    mesh.from_mesh(dress.data)
    mesh.verts.ensure_lookup_table()
    for edge in [edge for edge in mesh.edges if not edge.link_faces]:
        mesh.edges.remove(edge)
    into = {}
    for a, b in seams:
        keep, gone = mesh.verts[a], mesh.verts[b]
        while keep in into:
            keep = into[keep]
        if gone is keep or gone in into:
            continue
        keep.co = (keep.co + gone.co) / 2
        into[gone] = keep
    bmesh.ops.weld_verts(mesh, targetmap=into)
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    mesh.to_mesh(dress.data)
    mesh.free()
    for face in dress.data.polygons:
        face.use_smooth = True


def face_outward(dress: bpy.types.Object, m: Measurements) -> None:
    """Turns every face if most of them face the body."""
    votes = 0
    for face in list(dress.data.polygons)[::NORMAL_VOTE_EVERY]:
        nearest = m.surface.find_nearest(face.center)[0]
        votes += 1 if nearest is not None and (face.center - nearest).dot(face.normal) > 0 else -1
    if votes < 0:
        dress.data.flip_normals()


def sew_dress(m: Measurements, design: dict, skin: bpy.types.Object) -> bpy.types.Object:
    """The dress the design describes, cut to this body, sewn and settled on its skin."""
    pieces, sleeve_cut = pattern.dress(m, design)
    flat, placed, pairs = place_pieces(m, pieces, sleeve_cut)
    dress, seams = cloth_mesh(flat, placed, pairs)
    simulate(dress, skin)
    weld_seams(dress, seams)
    face_outward(dress, m)
    return dress
