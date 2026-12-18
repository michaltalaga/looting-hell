# Species shapes, made by script from the MPFB body in one piece (nothing glued on).
# A species has a head shape and a body shape.
#   head(mesh, head_count): the joined head+eyes mesh (world space, facing -Y; the eyes' vertices come after
#     the head's), moved in place. The neck's open lower edge never moves, so the head still meets the body.
#   body(bm, bones): the whole bare-skin bmesh, with the rig's bone positions; grows what the species has.
import math

import bpy  # must load before bmesh
import bmesh
from mathutils import Matrix, Vector

NECK_KEEP = 0.012    # metres above the neck's lower edge that stay exactly where they are
NECK_EASE = 0.03     # metres above that over which the shaping eases in


def rim_distance(mesh, head_count):
    """Each vertex's distance to the head's open lower edge, where it meets the body."""
    import bmesh
    from mathutils.kdtree import KDTree
    bm = bmesh.new()
    bm.from_mesh(mesh)
    rim = [v.co.copy() for v in bm.verts if v.index < head_count and any(e.is_boundary for e in v.link_edges)]
    bm.free()
    tree = KDTree(len(rim))
    for i, co in enumerate(rim):
        tree.insert(co, i)
    tree.balance()
    return [tree.find(v.co)[2] for v in mesh.vertices]


def smoothstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def human(mesh, head_count):
    """MPFB's head as it is."""


# Lizard: a broad muzzle pushed out from the nose and mouth (the nose pressed flat first), a lower flatter
# skull, and no outer ears: the ears are smoothed away into the skull.
SNOUT_LENGTH = 0.07        # metres the muzzle moves forward
SNOUT_NARROW = 0.3         # how much narrower the muzzle gets
SNOUT_TOP = 0.012          # metres below the eyes' centre where the muzzle starts
SNOUT_FULL = 0.04          # metres below the eyes' centre where it is full length
FACE_FRONT = (0.15, 0.6)   # how far forward (of the head's half depth) the muzzle starts and is whole
NOSE_PRESS = 0.85          # how much of the nose's bump in front of the cheeks is pressed flat
SKULL_FLATTEN = 0.8        # height above the eyes kept
EAR_START = 0.86           # of the head's half width: anything wider is ear
EAR_RINGS = 3              # rings of neighbours round the ear also smoothed, so it blends into the skull
EAR_SMOOTHING = 60        # smoothing passes


def lizard(mesh, head_count):
    import bmesh
    verts = mesh.vertices
    head = [v.co for v in verts[:head_count]]
    eyes = [v.co for v in verts[head_count:]] or head
    lo = Vector([min(c[i] for c in head) for i in range(3)])
    hi = Vector([max(c[i] for c in head) for i in range(3)])
    centre = (lo + hi) / 2
    eye_z = sum(c.z for c in eyes) / len(eyes)
    half_depth = (hi.y - lo.y) / 2
    half_width = max(abs(c.x - centre.x) for c in head)
    smooth_away_ears(mesh, head_count, centre, half_width)
    to_rim = rim_distance(mesh, head_count)
    cheek_front = centre.y - half_depth * FACE_FRONT[1]
    for i, v in enumerate(verts):
        co = v.co.copy()
        if i < head_count:
            neck = smoothstep(NECK_KEEP, NECK_KEEP + NECK_EASE, to_rim[i])
            front = smoothstep(FACE_FRONT[0], FACE_FRONT[1], (centre.y - co.y) / half_depth)
            low = smoothstep(eye_z - SNOUT_TOP, eye_z - SNOUT_FULL, co.z)
            snout = front * low * neck
            if co.y < cheek_front:
                co.y = cheek_front + (co.y - cheek_front) * (1 - NOSE_PRESS * low * neck)
            co.y -= SNOUT_LENGTH * snout
            co.x = centre.x + (co.x - centre.x) * (1 - SNOUT_NARROW * snout)
        if co.z > eye_z:
            co.z = eye_z + (co.z - eye_z) * SKULL_FLATTEN
        v.co = co
    mesh.update()


def smooth_away_ears(mesh, head_count, centre, half_width):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    region = {v for v in bm.verts if v.index < head_count and abs(v.co.x - centre.x) > EAR_START * half_width
              and not any(e.is_boundary for e in v.link_edges)}
    for _ in range(EAR_RINGS):
        region |= {e.other_vert(v) for v in region for e in v.link_edges
                   if e.other_vert(v).index < head_count and not any(f.is_boundary for f in e.other_vert(v).link_edges)}
    for _ in range(EAR_SMOOTHING):
        bmesh.ops.smooth_vert(bm, verts=list(region), factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(mesh)
    bm.free()


# Lizard tail: grown out of a patch of the lower back by extruding it ring by ring, back and down to the ground.
TAIL_PATCH = 0.1           # metres: radius of the patch of lower back the tail grows from
TAIL_ABOVE_PELVIS = 0.07   # metres above the pelvis bone where the tail's root is
TAIL_ROUNDING = 0.5        # how much each ring is drawn towards a flat circle, step by step
TAIL_SEGMENTS = 16
TAIL_TIP = 0.1             # the tip's width as a share of the root's
TAIL_ANGLES = (0.25, 0.7, 0.05)  # radians below level at the root, the middle and the tip
TAIL_TIP_HEIGHT = 0.1     # metres above the ground at the tip


def lizard_tail(bm, bones):
    root_z = bones["pelvis"].z + TAIL_ABOVE_PELVIS
    near = [v for v in bm.verts if abs(v.co.x) < 0.04 and abs(v.co.z - root_z) < 0.03]
    root = Vector((0, max(v.co.y for v in near), root_z))
    faces = [f for f in bm.faces if (f.calc_center_median() - root).length < TAIL_PATCH and f.normal.y > 0.2]
    a0, a1, a2 = TAIL_ANGLES
    angles = []
    for i in range(TAIL_SEGMENTS):
        t = (i + 0.5) / TAIL_SEGMENTS
        angles.append(a0 + (a1 - a0) * t * 2 if t < 0.5 else a1 + (a2 - a1) * (t - 0.5) * 2)
    step = (root_z - TAIL_TIP_HEIGHT) / sum(math.sin(a) for a in angles)
    taper = TAIL_TIP ** (1 / TAIL_SEGMENTS)
    previous = 0.0
    for angle in angles:
        made = bmesh.ops.extrude_face_region(bm, geom=faces)["geom"]
        ring = [g for g in made if isinstance(g, bmesh.types.BMVert)]
        faces = [g for g in made if isinstance(g, bmesh.types.BMFace)]
        centre = sum((v.co for v in ring), Vector()) / len(ring)
        heading = Vector((0, math.cos(previous), -math.sin(previous)))
        round_ring(ring, set(faces), centre, heading)
        turn = Matrix.Rotation(-(angle - previous), 3, "X")
        previous = angle
        target = centre + Vector((0, math.cos(angle), -math.sin(angle))) * step
        for v in ring:
            v.co = target + (turn @ (v.co - centre)) * taper
    bm.normal_update()


def round_ring(ring, cap, centre, heading):
    """Flatten a ring across the tail's heading and draw its edge towards a circle, so the tail turns round."""
    edge = [v for v in ring if any(f not in cap for f in v.link_faces)]
    across = {v: (v.co - centre) - heading * (v.co - centre).dot(heading) for v in ring}
    radius = sum(across[v].length for v in edge) / max(len(edge), 1)
    for v in ring:
        flat = (v.co - centre) * (1 - TAIL_ROUNDING) + across[v] * TAIL_ROUNDING
        if v in edge and across[v].length > 1e-6:
            flat = flat.lerp(across[v].normalized() * radius, TAIL_ROUNDING)
        v.co = centre + flat


def no_growth(bm, bones):
    """Nothing beyond MPFB's body."""


SHAPES = {"human": {"head": human, "body": no_growth}, "lizard": {"head": lizard, "body": lizard_tail}}
