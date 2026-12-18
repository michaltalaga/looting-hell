"""The body's shape where a sewing pattern needs it: girths, the trunk's width and depth at each height,
the upper arm's axis and thickness, and how far the surface curves over the bust and the shoulder blades.
"""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import ConvexHull

import body
import shapes

ARM_WORDS = ("arm", "hand", "thumb", "index", "middle", "ring", "pinky")
LEG_WORDS = ("thigh", "calf", "foot", "ball")
HEAD_BONES = ("head", "neck_01")
ARMPIT_BELOW_SHOULDER = 0.11  # the armpit, below the shoulder joint, metres
BUST_ABOVE_MIDDLE = 0.02  # the bust line, above halfway from the armpit to the waist
HIP_BELOW_PELVIS = 0.06
SLICE = 0.015  # half the height of a slice of the body, metres
EXTENT_SLICE = 0.02
ARM_SLICE = 0.03
ARM_PERCENTILE = 95  # the arm's radius: most of it, not a stray vertex
SHOULDER_SEARCH = (0.02, 0.06)  # how near the shoulder joint, across and front to back, its top is looked for
NECK_SLICE = 0.01
FALLBACK_NECK_HALF = 0.06
RAY_FAN = 91  # rays from the front, over the top, to the back


def has_word(owner: str | None, words: tuple) -> bool:
    return owner is not None and any(word in owner for word in words)


class Lift:
    """Maps heights on the body to heights on the cut, which is longer above the bust line by how far the body curves there."""

    def __init__(self, base: float, stretch: float):
        self.base, self.stretch = base, stretch

    def up(self, z: float) -> float:
        return z if z <= self.base else self.base + (z - self.base) * self.stretch

    def down(self, z: float) -> float:
        return z if z <= self.base else self.base + (z - self.base) / self.stretch


class Measurements:
    """Read from an MPFB human at rest: its left side (the body is symmetric), and its skin as a surface to cast rays at."""

    def __init__(self, human: bpy.types.Object, rig: bpy.types.Object):
        names = {bone.name for bone in rig.data.bones}
        owner = body.dominant_bones(human, names)
        self.points = np.array([tuple(v.co) for v in human.data.vertices])
        is_body = np.array(body.in_group(human, "body"))
        self.torso = is_body & np.array([o is not None and not has_word(o, ARM_WORDS) and not has_word(o, LEG_WORDS) and o not in HEAD_BONES for o in owner])
        self.trunk = is_body & np.array([not has_word(o, ARM_WORDS) and o != "head" for o in owner])  # torso, neck and legs
        bones = rig.data.bones
        self.arm_start = np.array(bones["upperarm_l"].head_local)
        arm_end = np.array(bones["upperarm_l"].tail_local)
        self.upper_arm = float(np.linalg.norm(arm_end - self.arm_start))
        self.arm_axis = (arm_end - self.arm_start) / self.upper_arm
        upper = is_body & np.array([o == "upperarm_l" for o in owner])
        relative = self.points[upper] - self.arm_start
        self.arm_along = relative @ self.arm_axis
        self.arm_radial = np.linalg.norm(relative - np.outer(self.arm_along, self.arm_axis), axis=1)
        self.waist_z = bones["spine_02"].head_local.z
        self.hip_z = bones["pelvis"].head_local.z - HIP_BELOW_PELVIS
        self.armpit_z = self.arm_start[2] - ARMPIT_BELOW_SHOULDER
        self.bust_z = (self.armpit_z + self.waist_z) / 2 + BUST_ABOVE_MIDDLE
        self.neck_z = bones["neck_01"].head_local.z
        self.knee_z = bones["calf_l"].head_local.z
        clavicle = bones["clavicle_l"]
        self.shoulder_x = clavicle.tail_local.x
        near = is_body & (np.abs(self.points[:, 0] - self.shoulder_x) < SHOULDER_SEARCH[0]) & (np.abs(self.points[:, 1] - clavicle.tail_local.y) < SHOULDER_SEARCH[1])
        self.shoulder_top = float(self.points[near, 2].max())
        neck = self.points[is_body & (np.abs(self.points[:, 2] - self.neck_z) < NECK_SLICE) & np.array([o == "neck_01" for o in owner])]
        self.neck_half = float(np.abs(neck[:, 0]).max()) if len(neck) else FALLBACK_NECK_HALF
        self.floor = float(self.points[is_body, 2].min())
        depth = self.points[self.torso, 1]
        self.centre_y = float((depth.min() + depth.max()) / 2)
        skin = [list(face.vertices) for face in human.data.polygons if all(is_body[i] for i in face.vertices)]
        self.surface = BVHTree.FromPolygons(self.points.tolist(), skin)
        self.lifts = {}

    def girth(self, z: float, mask: np.ndarray | None = None) -> float:
        """Round the body at this height, as a tape measure goes: over the hollows."""
        ring = self.points[(self.torso if mask is None else mask) & (np.abs(self.points[:, 2] - z) < SLICE)][:, :2]
        outline = ring[ConvexHull(ring).vertices]
        return float(np.sum(np.linalg.norm(outline - np.roll(outline, 1, 0), axis=1)))

    def extent(self, z: float) -> tuple[float, float, float] | None:
        """Half-width, and depth in front of and behind the centre line, of everything but the arms at this height."""
        ring = self.points[self.trunk & (np.abs(self.points[:, 2] - z) < EXTENT_SLICE)]
        if len(ring) < 4:
            return None
        return float(np.abs(ring[:, 0]).max()), float(self.centre_y - ring[:, 1].min()), float(ring[:, 1].max() - self.centre_y)

    def arm_radius(self, along: float) -> float:
        """The upper arm's thickness this far down it from the shoulder joint."""
        near = np.abs(self.arm_along - along) < ARM_SLICE
        return float(np.percentile(self.arm_radial[near] if near.sum() > 4 else self.arm_radial, ARM_PERCENTILE))

    def over_shoulder(self, x: float, front: bool) -> float:
        """How much longer the body's surface is than its height, from the bust line up to the shoulder's ridge at this x:
        in front over the bust, behind over the shoulder blades. Rays fan out in the side plane from a point inside the body."""
        centre = Vector((x, self.centre_y, self.bust_z))
        outline = []
        for angle in np.linspace(0, math.pi, RAY_FAN):
            hit = self.surface.ray_cast(centre, Vector((0, -math.cos(angle), math.sin(angle))))[0]
            if hit is not None:
                outline.append((hit.y, hit.z))
        outline = np.array(outline)
        ridge = int(np.argmax(outline[:, 1]))
        side = outline[: ridge + 1] if front else outline[ridge:][::-1]
        return max(0.0, shapes.length(side) - (side[-1, 1] - side[0, 1]))

    def lift(self, front: bool) -> Lift:
        """The cut above the bust line, longer by how far the body curves there."""
        if front not in self.lifts:
            self.lifts[front] = self.measure_lift(front)
        return self.lifts[front]

    def measure_lift(self, front: bool) -> Lift:
        height = self.shoulder_top - self.bust_z
        extra = self.over_shoulder((self.neck_half + self.shoulder_x) / 2, front)
        return Lift(self.bust_z, (height + extra) / height)
