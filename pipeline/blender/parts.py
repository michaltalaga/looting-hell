"""Rigid parts made from simple shapes: weapons, carried things and hats. Placeholders until AI-made ones replace them.

Each is modelled with its attach point at the origin:
- held in a hand: the handle runs along +Z through the fist, an edge faces -Y;
- worn on the head: +Z is up, the face looks to -Y;
- carried on the back: +Z is up, the body is at -Y.
"""
import math

import bpy  # must load before bmesh
import bmesh
from mathutils import Matrix, Vector

import blib

SEGMENTS = 16
FLAT = Matrix.Identity(4)
# A blade drawn in (y, z) turned to lie flat across the fist, as a sword's is.
ACROSS = Matrix.Rotation(math.pi / 2, 4, "Z")


def material(name: str, color: tuple, metal: float = 0.0, rough: float = 0.7) -> bpy.types.Material:
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Metallic"].default_value = metal
    bsdf.inputs["Roughness"].default_value = rough
    return mat


def mats() -> dict[str, bpy.types.Material]:
    return {
        "steel": material("steel", (0.62, 0.62, 0.6), metal=0.9, rough=0.35),
        "iron": material("iron", (0.3, 0.29, 0.28), metal=0.8, rough=0.6),
        "bronze": material("bronze", (0.55, 0.38, 0.16), metal=0.85, rough=0.4),
        "wood": material("wood", (0.33, 0.22, 0.13)),
        "pale_wood": material("pale_wood", (0.55, 0.42, 0.27)),
        "leather": material("leather", (0.28, 0.17, 0.1)),
        "felt": material("felt", (0.45, 0.12, 0.1), rough=0.95),
        "linen": material("linen", (0.82, 0.78, 0.68), rough=0.95),
        "sackcloth": material("sackcloth", (0.55, 0.45, 0.3), rough=1.0),
        "drumskin": material("drumskin", (0.85, 0.78, 0.62), rough=0.8),
        "red": material("red", (0.55, 0.08, 0.06), rough=0.8),
        "white": material("white", (0.9, 0.88, 0.82), rough=0.9),
    }


def mesh_object(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material, smooth: bool = True) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = blib.link(bpy.data.objects.new(name, me))
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = smooth
    return obj


def lathe(name: str, profile: list[tuple[float, float]], mat, segments: int = SEGMENTS, at: Vector | None = None) -> bpy.types.Object:
    """A round shape around +Z. profile: (radius, z) from bottom to top."""
    bm, middle = bmesh.new(), at or Vector((0, 0, 0))
    rings = []
    for r, z in profile:
        ring = [bm.verts.new(middle + Vector((r * math.cos(a), r * math.sin(a), z))) for a in (2 * math.pi * i / segments for i in range(segments))]
        rings.append(ring)
    for lower, upper in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((lower[i], lower[j], upper[j], upper[i]))
    for ring, flip in ((rings[0], True), (rings[-1], False)):
        if ring[0].co.xy.length > 1e-6:
            bm.faces.new(ring[::-1] if flip else ring)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return mesh_object(name, bm, mat)


def plate(name: str, outline: list[tuple[float, float]], thickness: float, mat, transform: Matrix = FLAT, edge: float = 0.0) -> bpy.types.Object:
    """A flat shape drawn in (y, z) and given thickness along x, thinned to `edge` on its -y side if given."""
    bm = bmesh.new()
    front = [bm.verts.new((thickness / 2, y, z)) for y, z in outline]
    back = [bm.verts.new((-thickness / 2, y, z)) for y, z in outline]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    n = len(outline)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    if edge:
        min_y = min(y for y, _ in outline)
        for v in front + back:
            if v.co.y < min_y + 0.02:
                v.co.x *= edge
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for v in bm.verts:
        v.co = transform @ v.co
    return mesh_object(name, bm, mat, smooth=False)


def placed(obj: bpy.types.Object, at: tuple = (0, 0, 0), turn: tuple = (0, 0, 0), scale: tuple = (1, 1, 1)) -> bpy.types.Object:
    """Moves, turns (degrees about x, y, z) and scales an object; joining keeps it so."""
    obj.location = at
    obj.rotation_euler = tuple(math.radians(d) for d in turn)
    obj.scale = scale
    return obj


def join(name: str, objects: list[bpy.types.Object]) -> bpy.types.Object:
    blib.set_active(objects[0])
    for obj in objects:
        obj.select_set(True)
    with bpy.context.temp_override(active_object=objects[0], selected_editable_objects=objects):
        bpy.ops.object.join()
    objects[0].name = name
    return objects[0]


def grip(m, length: float = 0.12, radius: float = 0.014, mat: str = "leather") -> bpy.types.Object:
    half = length / 2
    return lathe("grip", [(radius, -half), (radius + 0.002, 0.0), (radius, half)], m[mat], segments=10)


def pommel(m, z: float) -> bpy.types.Object:
    return lathe("pommel", [(0.0, z - 0.045), (0.022, z - 0.03), (0.024, z - 0.015), (0.012, z)], m["iron"])


def straight_blade(m, start: float, length: float, width: float) -> bpy.types.Object:
    half = width / 2
    tip = start + length
    return plate("blade", [(-half, start), (half, start), (half * 0.75, tip - width * 1.5), (0.0, tip), (-half * 0.75, tip - width * 1.5)], 0.008, m["steel"], ACROSS)


# Held in a hand.


def sword(m) -> bpy.types.Object:
    guard = plate("guard", [(-0.012, 0.06), (0.012, 0.06), (0.012, 0.08), (-0.012, 0.08)], 0.2, m["iron"])
    return join("sword", [straight_blade(m, 0.08, 0.72, 0.048), grip(m), pommel(m, -0.06), guard])


def katzbalger(m) -> bpy.types.Object:
    """The landsknecht's short sword, with its S-shaped guard."""
    guard = plate("guard", [(-0.012, 0.05), (0.01, 0.05), (0.03, 0.1), (0.012, 0.075), (-0.01, 0.075), (-0.03, 0.03)], 0.17, m["iron"])
    return join("katzbalger", [straight_blade(m, 0.075, 0.6, 0.055), grip(m, 0.1), pommel(m, -0.05), guard])


def two_handed_sword(m) -> bpy.types.Object:
    guard = plate("guard", [(-0.014, 0.12), (0.014, 0.12), (0.014, 0.145), (-0.014, 0.145)], 0.42, m["iron"])
    ricasso = plate("ricasso", [(-0.02, 0.145), (0.02, 0.145), (0.02, 0.32), (-0.02, 0.32)], 0.012, m["steel"], ACROSS)
    lugs = plate("lugs", [(-0.008, 0.3), (0.008, 0.3), (0.008, 0.32), (-0.008, 0.32)], 0.12, m["iron"])
    long_grip = lathe("grip", [(0.016, -0.2), (0.018, -0.05), (0.016, 0.12)], m["leather"], segments=10)
    return join("two_handed_sword", [straight_blade(m, 0.32, 1.0, 0.055), long_grip, pommel(m, -0.2), guard, ricasso, lugs])


def knife(m) -> bpy.types.Object:
    blade = plate("blade", [(-0.012, 0.05), (0.012, 0.05), (0.01, 0.18), (-0.012, 0.25)], 0.004, m["steel"], ACROSS)
    return join("knife", [blade, grip(m, 0.1, 0.012, "wood")])


def cleaver(m) -> bpy.types.Object:
    blade = plate("blade", [(0.0, 0.06), (-0.11, 0.06), (-0.11, 0.27), (0.01, 0.27)], 0.004, m["steel"], edge=0.3)
    return join("cleaver", [blade, grip(m, 0.12, 0.013, "wood")])


def halberd(m) -> bpy.types.Object:
    haft = lathe("haft", [(0.017, -0.75), (0.018, 0.0), (0.017, 1.25)], m["wood"], segments=10)
    spike = lathe("spike", [(0.02, 1.22), (0.012, 1.3), (0.0, 1.55)], m["steel"], segments=8)
    socket = lathe("socket", [(0.024, 1.0), (0.024, 1.24)], m["iron"], segments=10)
    axe = plate("axe", [(0.0, 1.03), (-0.1, 0.98), (-0.24, 0.95), (-0.27, 1.12), (-0.25, 1.28), (-0.1, 1.2), (0.0, 1.21)], 0.01, m["steel"], edge=0.3)
    hook = plate("hook", [(0.0, 1.08), (0.12, 1.12), (0.18, 1.22), (0.1, 1.15), (0.0, 1.16)], 0.012, m["iron"])
    return join("halberd", [haft, spike, socket, axe, hook])


def scythe(m) -> bpy.types.Object:
    snath = lathe("snath", [(0.016, -0.7), (0.017, 0.0), (0.015, 1.05)], m["wood"], segments=10)
    peg = placed(lathe("peg", [(0.012, -0.05), (0.012, 0.1)], m["wood"], segments=8), at=(0, -0.12, 0.35), turn=(90, 0, 0))
    curve = [(-0.02 - 0.7 * t, 1.02 + 0.1 * math.sin(t * math.pi * 0.9) - 0.02 * t) for t in (i / 10 for i in range(11))]
    top = [(y, z + 0.06 * (1 - t)) for (y, z), t in zip(curve, (i / 10 for i in range(11)))]
    blade = plate("blade", top + curve[::-1], 0.006, m["steel"])
    ring = lathe("ring", [(0.022, 0.98), (0.022, 1.06)], m["iron"], segments=10)
    return join("scythe", [snath, peg, blade, ring])


def frying_pan(m) -> bpy.types.Object:
    handle = lathe("handle", [(0.011, -0.07), (0.013, 0.1), (0.011, 0.2)], m["iron"], segments=8)
    pan = placed(lathe("pan", [(0.0, -0.012), (0.1, -0.012), (0.115, 0.02), (0.11, 0.022), (0.096, -0.004), (0.0, -0.004)], m["iron"], segments=24), at=(0, 0, 0.31), turn=(0, 90, 0))
    return join("frying_pan", [handle, pan])


def ladle(m) -> bpy.types.Object:
    handle = lathe("handle", [(0.008, -0.08), (0.009, 0.15), (0.007, 0.34)], m["pale_wood"], segments=8)
    bowl = placed(lathe("bowl", [(0.0, -0.045), (0.03, -0.038), (0.045, -0.015), (0.05, 0.0), (0.046, 0.002), (0.04, -0.012), (0.026, -0.03), (0.0, -0.036)], m["pale_wood"], segments=16), at=(0, -0.03, 0.37), turn=(90, 0, 0))
    return join("ladle", [handle, bowl])


def handbell(m) -> bpy.types.Object:
    handle = lathe("handle", [(0.0, -0.06), (0.014, -0.055), (0.015, 0.0), (0.012, 0.06)], m["wood"], segments=10)
    bell = lathe("bell", [(0.012, 0.06), (0.022, 0.075), (0.03, 0.1), (0.036, 0.14), (0.05, 0.165), (0.058, 0.172), (0.052, 0.172), (0.04, 0.16), (0.026, 0.11), (0.0, 0.1)], m["bronze"], segments=20)
    return join("handbell", [handle, bell])


def mallet(m) -> bpy.types.Object:
    handle = lathe("handle", [(0.014, -0.1), (0.016, 0.2), (0.015, 0.42)], m["wood"], segments=10)
    head = placed(lathe("head", [(0.0, -0.11), (0.06, -0.11), (0.065, -0.09), (0.065, 0.09), (0.06, 0.11), (0.0, 0.11)], m["pale_wood"], segments=16), at=(0, 0, 0.46), turn=(90, 0, 0))
    return join("mallet", [handle, head])


def arquebus(m) -> bpy.types.Object:
    """Held at the grip behind the lock, the barrel pointing on along the hand."""
    stock = plate("stock", [(-0.02, -0.3), (0.045, -0.28), (0.03, -0.05), (0.022, 0.05), (0.02, 0.6), (-0.012, 0.6), (-0.015, 0.05), (-0.02, -0.05)], 0.04, m["wood"])
    barrel = lathe("barrel", [(0.014, 0.05), (0.013, 0.6), (0.012, 1.05), (0.015, 1.06), (0.0, 1.06)], m["iron"], segments=10, at=Vector((0, 0.035, 0)))
    lock = plate("lock", [(-0.02, 0.06), (0.02, 0.06), (0.02, 0.13), (-0.02, 0.13)], 0.05, m["iron"])
    return join("arquebus", [stock, barrel, lock])


# Carried on the back.


def drum(m) -> bpy.types.Object:
    shell = lathe("shell", [(0.0, -0.17), (0.175, -0.17), (0.18, -0.15), (0.18, 0.15), (0.175, 0.17), (0.0, 0.17)], m["red"], segments=24)
    hoops = [lathe(f"hoop{i}", [(0.186, z - 0.015), (0.188, z), (0.186, z + 0.015)], m["pale_wood"], segments=24) for i, z in enumerate((-0.16, 0.16))]
    skin = lathe("skin", [(0.0, 0.171), (0.172, 0.171), (0.0, 0.172)], m["drumskin"], segments=24)
    body = join("drum", [shell, *hoops, skin])
    return placed(body, at=(0.0, 0.2, -0.25), turn=(0, 90, 0))


def great_sack(m) -> bpy.types.Object:
    sack = lathe("sack", [(0.0, -0.3), (0.12, -0.29), (0.2, -0.2), (0.22, -0.05), (0.19, 0.1), (0.1, 0.17), (0.05, 0.2), (0.06, 0.26), (0.0, 0.27)], m["sackcloth"], segments=14)
    return placed(sack, at=(0.0, 0.22, -0.05), scale=(1.0, 0.75, 1.0))


# Worn on the head.


def kettle_hat(m) -> bpy.types.Object:
    return lathe("kettle_hat", [(0.0, 0.13), (0.06, 0.125), (0.1, 0.095), (0.115, 0.04), (0.118, -0.01), (0.19, -0.035), (0.2, -0.05), (0.19, -0.045), (0.11, -0.02)], m["iron"], segments=24)


def felt_cap(m) -> bpy.types.Object:
    cap = lathe("felt_cap", [(0.0, 0.095), (0.07, 0.09), (0.105, 0.055), (0.112, -0.005), (0.13, -0.025), (0.125, -0.037), (0.1, -0.035)], m["felt"], segments=24)
    return placed(cap, scale=(1.0, 1.15, 1.0))


def beret(m) -> bpy.types.Object:
    """The landsknecht's wide, slanted beret with a plume."""
    cap = placed(lathe("cap", [(0.0, 0.1), (0.12, 0.1), (0.19, 0.075), (0.2, 0.055), (0.17, 0.04), (0.11, 0.035), (0.1, 0.0)], m["red"], segments=24), turn=(0, -12, 0))
    plume = plate("plume", [(0.0, 0.08), (0.03, 0.12), (0.05, 0.25), (0.02, 0.3), (-0.01, 0.2)], 0.01, m["white"], Matrix.Translation((0.13, 0.03, 0.0)) @ Matrix.Rotation(math.radians(-25), 4, "Y"))
    return join("beret", [cap, plume])


def coif(m) -> bpy.types.Object:
    """A plain linen cap over the hair, as working women wore."""
    cap = lathe("coif", [(0.0, 0.1), (0.07, 0.095), (0.108, 0.06), (0.118, 0.0), (0.112, -0.06), (0.1, -0.075), (0.09, -0.07)], m["linen"], segments=24)
    return placed(cap, at=(0.0, 0.015, 0.0), scale=(0.95, 1.12, 1.0))


SHAPES = {
    "sword": sword,
    "katzbalger": katzbalger,
    "two_handed_sword": two_handed_sword,
    "knife": knife,
    "cleaver": cleaver,
    "halberd": halberd,
    "scythe": scythe,
    "frying_pan": frying_pan,
    "ladle": ladle,
    "handbell": handbell,
    "mallet": mallet,
    "arquebus": arquebus,
    "drum": drum,
    "great_sack": great_sack,
    "kettle_hat": kettle_hat,
    "felt_cap": felt_cap,
    "beret": beret,
    "coif": coif,
}


def make(shape: str) -> bpy.types.Object:
    blib.reset_scene()
    return SHAPES[shape](mats())


def export(obj: bpy.types.Object, path: str) -> None:
    blib.set_active(obj)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=True)
