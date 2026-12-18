"""A long gown, made to fit any MPFB body: a bodice cut from the body's own surface, cuffs, and a
pleated skirt built in rings around the legs' outline. Its shape is a recipe of numbers (GOWN), so the
same gown fits every height and build with no fitting step; its bones come from the body under it, so
it moves with the belly and the hips."""
import math

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from scipy.spatial import ConvexHull

import blib
import body

GOWN = {
    "sleeve_end": 0.92,  # along the forearm, 0 elbow, 1 wrist
    "cuff_length": 0.24,  # share of the forearm the cuff covers
    "neck_front": 0.075,  # neckline depth below the collarbones, front and back, metres
    "neck_back": 0.02,
    "neck_width": 0.55,  # the square neckline's width, as a share of the shoulders' width
    "bodice_offset": 0.006,
    "sleeve_offset": 0.012,  # sleeves sit looser than the bodice
    "cuff_offset": 0.017,
    "waist_above_pelvis": 0.06,
    "bodice_into_band": 1.5,  # how far down the bodice runs, in waistband heights: under the band and a little below
    "skirt_above_waist": 0.03,
    "fill": 0.85,  # how far the bodice fills hollows towards the outline
    "edge_smooth": 8,
    "bodice_smooth": 6,  # passes that smooth the bodice over the body's shape, as stiff cloth does
    "hem_roll": 0.006,  # how far the bodice's edges turn in, so the cloth has a thickness
    "hem_above_ankle": 0.025,
    "skirt_offset": 0.014,
    "leg_room": 0.035,  # extra room around the legs at the hem
    "flare": 0.09,  # extra width at the hem
    "pleats": 14,
    "pleat_depth": 0.05,
    "segments": 64,
    "rings": 14,
    "leg_share": 0.85,  # how much the skirt below the knees follows the thighs rather than the hips
    "middle_blend": 0.07,  # how wide the front and back middle shares both thighs, metres
    "band_height": 0.03,  # the waistband over the seam
    "band_thick": 0.004,
    "band_shade": 0.7,
    "top_fit": 0.004,  # how close the skirt's top sits over the bodice
    "band_weight_reach": 3,  # neighbours around the waistband whose bones each point shares
    "copy_depth": 0.3,  # share of the skirt from the top whose bones come from the body under it
    "bodice_triangles": 1800,
    "cuff_triangles": 300,
}
ARMS = {"clavicle_l", "clavicle_r", "upperarm_l", "upperarm_r", "lowerarm_l", "lowerarm_r"}
TOP = body.TORSO | ARMS | {"pelvis"}
LEGS = {"pelvis", "spine_01", "thigh_l", "thigh_r", "calf_l", "calf_r", "foot_l", "foot_r"}
SLICE_BAND = 0.02  # metres of height a slice of the bodice takes its outline from
MOST_FILL = 0.06  # the furthest the bodice is pushed out to its outline, metres
OUTLINE_BAND = 0.035  # metres of height a ring of the skirt takes the body's outline from


def ease(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def dominant(weights: dict, names: set) -> str | None:
    w = {k: x for k, x in weights.items() if k in names}
    return max(w, key=w.get) if w else None


class Fit:
    """Where the gown's lines fall on one body: its waist, hem, neckline and middle."""

    def __init__(self, human: bpy.types.Object, rig: bpy.types.Object, recipe: dict):
        self.recipe = recipe
        self.bones = rig.data.bones
        self.names = {b.name for b in self.bones}
        self.owner = body.dominant_bones(human, self.names)
        self.in_body = body.in_group(human, "body")
        self.co = [v.co.copy() for v in human.data.vertices]
        bones = self.bones
        self.clav_z = bones["clavicle_l"].head_local.z
        self.waist_z = bones["pelvis"].head_local.z + recipe["waist_above_pelvis"]
        self.top = self.waist_z + recipe["skirt_above_waist"]
        self.bodice_bottom = self.top - recipe["band_height"] * recipe["bodice_into_band"]
        self.hem_z = bones["foot_l"].head_local.z + recipe["hem_above_ankle"]
        self.knee_z = bones["calf_l"].head_local.z
        torso = [c for c, o in zip(self.co, self.owner) if o in body.TORSO]
        self.torso_y = sum(c.y for c in torso) / max(1, len(torso))
        self.neck_half = recipe["neck_width"] * abs(bones["clavicle_l"].tail_local.x - bones["clavicle_r"].tail_local.x) / 2

    def along_forearm(self, i: int) -> float | None:
        o = self.owner[i]
        if o not in ("lowerarm_l", "lowerarm_r"):
            return None
        b = self.bones[o]
        a = b.head_local
        d = b.tail_local - a
        return (self.co[i] - a).dot(d) / d.length_squared

    def neck_limit(self, y: float) -> float:
        front = max(0.0, min(1.0, 0.5 + (self.torso_y - y) / 0.08))
        return self.clav_z - (self.recipe["neck_back"] + (self.recipe["neck_front"] - self.recipe["neck_back"]) * front)

    def in_top(self, i: int) -> bool:
        o = self.owner[i]
        if not self.in_body[i] or o not in TOP:
            return False
        if o not in ARMS and self.co[i].z < self.bodice_bottom:
            return False
        t = self.along_forearm(i)
        return t is None or t <= self.recipe["sleeve_end"]

    def in_cuff(self, i: int) -> bool:
        t = self.along_forearm(i)
        r = self.recipe
        return t is not None and r["sleeve_end"] - r["cuff_length"] <= t <= r["sleeve_end"] and self.in_body[i]


def cut_neckline(obj: bpy.types.Object, fit: Fit) -> None:
    """Cuts the neckline along planes, so its edges are straight: square across the front and back, straight up beside the neck."""
    r = fit.recipe
    bm = bmesh.new()
    bm.from_mesh(obj.data)

    def faces(test):
        return [f for f in bm.faces if test(f.calc_center_median())]

    def bisect(fs, point, normal):
        geom = list({e for f in fs for e in f.edges}) + fs + list({v for f in fs for v in f.verts})
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=point, plane_no=normal, dist=1e-6)

    for side in (1, -1):
        bisect(faces(lambda c: c.z > fit.neck_limit(c.y) - 0.03), Vector((side * fit.neck_half, 0, 0)), Vector((1, 0, 0)))
    front_z = fit.clav_z - r["neck_front"]
    back_z = fit.clav_z - r["neck_back"]
    bisect(faces(lambda c: c.y < fit.torso_y and abs(c.x) < fit.neck_half + 0.02 and c.z > front_z - 0.03), Vector((0, 0, front_z)), Vector((0, 0, 1)))
    bisect(faces(lambda c: c.y >= fit.torso_y and abs(c.x) < fit.neck_half + 0.02 and c.z > back_z - 0.03), Vector((0, 0, back_z)), Vector((0, 0, 1)))

    def in_neck(c):
        return abs(c.x) < fit.neck_half and c.z > (front_z if c.y < fit.torso_y else back_z)

    bmesh.ops.delete(bm, geom=[f for f in bm.faces if in_neck(f.calc_center_median())], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def shape_bodice(obj: bpy.types.Object, fit: Fit) -> None:
    """Lifts the bodice off the skin, fills the hollows towards its outline as cloth does, smooths it, and turns its edges in."""
    r = fit.recipe
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.normal_update()
    deform = bm.verts.layers.deform.verify()
    group_names = {g.index: g.name for g in obj.vertex_groups}

    def owner(v):
        return dominant({group_names.get(k): x for k, x in v[deform].items()}, fit.names)

    torso = [v for v in bm.verts if owner(v) not in ARMS]
    for v in bm.verts:
        v.co += v.normal * (r["bodice_offset"] if owner(v) not in ARMS else r["sleeve_offset"])
    middle = np.array([0.0, fit.torso_y])
    points = np.array([(v.co.x, v.co.y, v.co.z) for v in torso])
    for v in torso:
        if v.is_boundary:
            continue
        slice_ = points[np.abs(points[:, 2] - v.co.z) < SLICE_BAND][:, :2]
        if len(slice_) < 5:
            continue
        hull = slice_[ConvexHull(slice_).vertices]
        p = np.array([v.co.x, v.co.y])
        d = p - middle
        reach = np.linalg.norm(d)
        if reach < 1e-6:
            continue
        d /= reach
        best = reach
        for a, b in zip(hull, np.roll(hull, -1, 0)):
            e = b - a
            m = np.array([[d[0], -e[0]], [d[1], -e[1]]])
            if abs(np.linalg.det(m)) < 1e-9:
                continue
            t, u = np.linalg.solve(m, a - middle)
            if t > 0 and 0 <= u <= 1:
                best = max(best, min(t, reach + MOST_FILL))
        v.co.x, v.co.y = middle + d * (reach + (best - reach) * r["fill"])
    inner = [v for v in torso if not v.is_boundary]
    for _ in range(r["bodice_smooth"]):
        bmesh.ops.smooth_laplacian_vert(bm, verts=inner, lambda_factor=0.5, lambda_border=0.0, use_x=True, use_y=True, use_z=True, preserve_volume=True)
    edge = [v for v in bm.verts if v.is_boundary]
    neck_edge = {v for v in edge if v.co.z > fit.neck_limit(v.co.y) - 0.04 and abs(v.co.x) < fit.neck_half + 0.03}
    rest = [v for v in edge if v not in neck_edge]
    for _ in range(r["edge_smooth"]):
        bmesh.ops.smooth_vert(bm, verts=rest, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    ends = [e for e in bm.edges if e.is_boundary]
    normals = {v: v.normal.copy() for e in ends for v in e.verts}
    made = bmesh.ops.extrude_edge_only(bm, edges=ends)["geom"]
    for g in made:
        if isinstance(g, bmesh.types.BMVert):
            near = min(normals, key=lambda o: (o.co - g.co).length_squared)
            g.co -= normals[near] * r["hem_roll"]
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def outline(fit: Fit, z: float, points: list) -> list[float]:
    """How far the body reaches from its middle at a height, in each of the skirt's directions."""
    seg = fit.recipe["segments"]
    middle = Vector((0, fit.torso_y))
    near = [c for c, cz in points if abs(cz - z) < OUTLINE_BAND]
    radii = []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        d = Vector((math.sin(a), -math.cos(a)))
        radii.append(max(((p.xy - middle).dot(d) for p in near), default=0.0))
    return radii


def smoothed(base: list[float]) -> list[float]:
    n = len(base)
    return [(base[k - 1] + 2 * base[k] + base[(k + 1) % n]) / 4 for k in range(n)]


def build_skirt(fit: Fit, bodice: bpy.types.Object, rig: bpy.types.Object) -> bpy.types.Object:
    """Rings from the waist to the hem around the legs' and bodice's outline, never narrowing, flared and pleated: a cap, the waistband, the skirt."""
    r = fit.recipe
    seg = r["segments"]
    leg_points = [(fit.co[i], fit.co[i].z) for i in range(len(fit.co)) if fit.in_body[i] and fit.owner[i] in LEGS]
    bodice_bones = blib.group_weights(bodice)
    bodice_points = [(v.co.copy(), v.co.z) for v in bodice.data.vertices if dominant(bodice_bones[v.index], fit.names) not in ARMS]
    top = fit.top
    heights = [(top, "cap"), (top, "band"), (top - r["band_height"], "band")]
    heights += [(top - r["band_height"] + (fit.hem_z - top + r["band_height"]) * n / r["rings"], "skirt") for n in range(1, r["rings"] + 1)]
    bm = bmesh.new()
    grid, kinds, before = [], [], None
    for z, kind in heights:
        t = (top - z) / (top - fit.hem_z)
        under = [max(a, b) for a, b in zip(smoothed(outline(fit, z, leg_points)), smoothed(outline(fit, z, bodice_points)))]
        radii = []
        for k in range(seg):
            if kind == "cap":
                reach = under[k] + 0.001
            elif kind == "band":
                reach = under[k] + r["top_fit"] + r["band_thick"]
            else:
                reach = under[k] + r["top_fit"] + (r["skirt_offset"] - r["top_fit"]) * ease(t / 0.25) + r["leg_room"] * t + r["flare"] * t**1.3
                if before and kinds[-1] == "skirt":
                    reach = max(reach, before[k])
            radii.append(reach)
        before = radii
        kinds.append(kind)
        ring = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            pleat = r["pleat_depth"] * min(1, t * 1.5) * math.sin(r["pleats"] * a) if kind == "skirt" else 0.0
            reach = radii[k] * (1 + pleat)
            ring.append(bm.verts.new((math.sin(a) * reach, fit.torso_y - math.cos(a) * reach, z)))
        grid.append(ring)
    for n in range(len(grid) - 1):
        for k in range(seg):
            bm.faces.new((grid[n][k], grid[n][(k + 1) % seg], grid[n + 1][(k + 1) % seg], grid[n + 1][k]))
    bm.normal_update()
    mesh = bpy.data.meshes.new("gown-skirt")
    bm.to_mesh(mesh)
    bm.free()
    skirt = blib.link(bpy.data.objects.new("gown-skirt", mesh))
    skirt.parent = rig
    weigh_skirt(fit, skirt, bodice, bodice_bones, kinds)
    modifier = skirt.modifiers.new("rig", "ARMATURE")
    modifier.object = rig
    for p in mesh.polygons:
        p.use_smooth = True
    return skirt


def weigh_skirt(fit: Fit, skirt: bpy.types.Object, bodice: bpy.types.Object, bodice_bones: list, kinds: list) -> None:
    """Bones: at the top, those of the body under the skirt, so it moves with the belly; lower, the hips and thighs."""
    r = fit.recipe
    human_bones = fit.human_weights
    under_ids = [i for i in range(len(fit.co)) if fit.in_body[i] and fit.owner[i] in LEGS | body.TORSO]
    tree = KDTree(len(under_ids))
    for n, i in enumerate(under_ids):
        tree.insert(fit.co[i], n)
    tree.balance()
    bodice_ids = [i for i in range(len(bodice.data.vertices)) if dominant(bodice_bones[i], fit.names) not in ARMS]
    bodice_tree = KDTree(len(bodice_ids))
    for n, i in enumerate(bodice_ids):
        bodice_tree.insert(bodice.data.vertices[i].co, n)
    bodice_tree.balance()
    bodice_low = fit.bodice_bottom - 0.01
    weights = []
    for v in skirt.data.vertices:
        t = max(0.0, (fit.top - v.co.z) / (fit.top - fit.hem_z))
        k = max(0.0, min(1.0, (fit.waist_z - v.co.z) / (fit.waist_z - fit.knee_z)))
        s = r["leg_share"] * ease(k)
        left = 1 / (1 + math.exp(-v.co.x / r["middle_blend"]))
        made = {"pelvis": 1 - s, "thigh_l": s * left, "thigh_r": s * (1 - left)}
        if v.co.z > bodice_low:
            source = bodice_bones[bodice_ids[bodice_tree.find(v.co)[1]]]
        else:
            source = human_bones[under_ids[tree.find(v.co)[1]]]
        copied = {g: w for g, w in source.items() if g in fit.names}
        total = sum(copied.values()) or 1.0
        share = 1 - ease(t / r["copy_depth"])
        mix = {g: (1 - share) * made.get(g, 0.0) + share * copied.get(g, 0.0) / total for g in set(made) | set(copied)}
        weights.append(top_four(mix))
    seg = r["segments"]
    for n, kind in enumerate(kinds):
        if kind == "skirt" and n > 3:
            break
        ring = weights[n * seg:(n + 1) * seg]
        weights[n * seg:(n + 1) * seg] = [top_four(summed(ring[(k + d) % seg] for d in range(-r["band_weight_reach"], r["band_weight_reach"] + 1))) for k in range(seg)]
    groups = {}
    for i, w in enumerate(weights):
        for g, x in w.items():
            if g not in groups:
                groups[g] = skirt.vertex_groups.new(name=g)
            groups[g].add([i], x, "REPLACE")


def summed(weights) -> dict:
    total = {}
    for w in weights:
        for g, x in w.items():
            total[g] = total.get(g, 0.0) + x
    return total


def top_four(weights: dict) -> dict:
    best = dict(sorted(weights.items(), key=lambda kv: -kv[1])[:4])
    total = sum(best.values()) or 1.0
    return {g: x / total for g, x in best.items() if x > 0}


def shade_band(fit: Fit, skirt: bpy.types.Object) -> None:
    """Once the shading is baked: the waistband a shade darker, and the skirt darkening a little towards the hem."""
    shade = skirt.data.color_attributes.get("shade")
    if not shade:
        return
    for loop in skirt.data.loops:
        z = skirt.data.vertices[loop.vertex_index].co.z
        g = fit.recipe["band_shade"] if z > fit.top - fit.recipe["band_height"] - 1e-4 else 0.75 + 0.25 * (z - fit.hem_z) / (fit.waist_z - fit.hem_z)
        shade.data[loop.index].color = (g, g, g, 1)


def make_gown(human: bpy.types.Object, rig: bpy.types.Object, recipe: dict = GOWN) -> tuple[Fit, dict[str, bpy.types.Object]]:
    """The gown's pieces for this body, before the body is split into parts: bodice, cuffs and skirt."""
    fit = Fit(human, rig, recipe)
    fit.human_weights = blib.group_weights(human)
    bodice = blib.duplicate(human, "gown")
    blib.keep_faces(bodice, lambda vs: all(fit.in_top(i) for i in vs))
    cut_neckline(bodice, fit)
    shape_bodice(bodice, fit)
    cuffs = blib.duplicate(human, "gown-cuffs")
    blib.keep_faces(cuffs, lambda vs: all(fit.in_cuff(i) for i in vs))
    blib.inflate(cuffs, recipe["cuff_offset"])
    skirt = build_skirt(fit, bodice, rig)
    blib.decimate_to(bodice, recipe["bodice_triangles"])
    blib.decimate_to(cuffs, recipe["cuff_triangles"])
    for obj in (bodice, cuffs):
        for p in obj.data.polygons:
            p.use_smooth = True
    return fit, {"gown": bodice, "gown-cuffs": cuffs, "gown-skirt": skirt}


def drop_covered_skin(skin: bpy.types.Object, fit: Fit) -> None:
    """Drops the skin the gown hides: it can't be seen, and would poke through the cloth when the legs swing."""
    weights = blib.group_weights(skin)

    def hidden(i):
        v = skin.data.vertices[i]
        owner = dominant(weights[i], fit.names)
        if owner in LEGS and fit.hem_z + 0.03 < v.co.z < fit.waist_z - 0.02:
            return True
        if owner in ARMS - {"clavicle_l", "clavicle_r"} or owner in ("neck_01", "head") or v.co.z < fit.hem_z + 0.03:
            return False
        if v.co.z < fit.top - 0.005:
            return True
        return v.co.z < fit.neck_limit(v.co.y) - 0.01 or abs(v.co.x) > fit.neck_half + 0.01

    blib.keep_faces(skin, lambda vs: not all(hidden(i) for i in vs))
