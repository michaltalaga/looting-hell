"""How a piece is cut into meshes of its own, so that what no one sees under clothes isn't drawn: the bare body into regions, hair into what a hat covers and what it doesn't."""
from collections.abc import Callable
from dataclasses import dataclass

import bmesh
import bpy
import numpy as np

from build import Build
from cloth import neck_opening
from forms import unit

ARM_REACH = 0.066
"""How far from an arm's middle line its skin lies at most, in metres, in a lean woman."""
SLEEVE_FROM = 0.30
"""How far down the upper arm the shoulder ends."""
WIDEST_NECK = (0.032, 0.075)
"""How wide and deep the widest neckline of any top is cut."""
COLLAR_PAST = 0.030
"""How far the skin is still drawn under a neckline's edge, in metres."""
SHINS_FROM = 0.065
"""How far under the knee the shins begin, which boots and foot wraps cover, in metres."""
BONES_RUN_ON = 0.045
"""How much further down bare bones do: a boot stands off them, so one looks into it."""


@dataclass(frozen=True)
class Cut:
    """A flat cut through the body between two regions, made only in the faces it is meant for."""

    at: np.ndarray
    way: np.ndarray
    here: Callable[[np.ndarray], np.ndarray]


class Parts:
    """Names for the parts of a mesh, and the cuts between them."""

    def of(self, points: np.ndarray) -> np.ndarray:
        """The name of the part each point is in."""
        raise NotImplementedError

    def cuts(self) -> list[Cut]:
        raise NotImplementedError

    def cut(self, mesh: bpy.types.Mesh) -> None:
        """Gives the mesh edges along every cut, so that its faces can be told apart by part."""
        made = bmesh.new()
        made.from_mesh(mesh)
        for cut in self.cuts():
            faces = list(made.faces)
            meant = cut.here(np.array([face.calc_center_median() for face in faces], np.float32))
            chosen = [face for face, wanted in zip(faces, meant) if wanted]
            parts = {part for face in chosen for part in (*face.verts, *face.edges, face)}
            bmesh.ops.bisect_plane(made, geom=list(parts), dist=0.002, plane_co=cut.at, plane_no=cut.way)
        bmesh.ops.triangulate(made, faces=made.faces)
        made.to_mesh(mesh)
        made.free()


class HairParts(Parts):
    """Hair parted where a hat's brim sits: its crown goes under the hat."""

    def __init__(self, build: Build) -> None:
        self.at = build.head.there((0, 0, 0.055))
        self.way = unit((0, 0.16, 1))

    def of(self, points: np.ndarray) -> np.ndarray:
        return np.where((points - self.at) @ self.way > 0, "crown", "lengths")

    def cuts(self) -> list[Cut]:
        return [Cut(self.at, self.way, lambda points: np.ones(len(points), bool))]


class Regions(Parts):
    """The bare body's regions."""

    def __init__(self, build: Build) -> None:
        self.build = build
        shoulder, elbow, wrist = (build.at(bone) for bone in ("upperarm_l", "lowerarm_l", "hand_l"))
        self.arm_from = shoulder + SLEEVE_FROM * (elbow - shoulder)
        self.elbow_from = elbow - 0.030 * unit(elbow - shoulder)
        self.hand_from = wrist - 0.018 * unit(wrist - elbow)
        self.upper, self.lower = unit(elbow - shoulder), unit(wrist - elbow)
        self.arm_line = np.array([shoulder, elbow, wrist, build.at("middle_01_l"), build.tip("middle_03_l")])
        knee, ankle = build.at("calf_l")[2], build.at("foot_l")[2]
        self.opening = neck_opening(build, *WIDEST_NECK)
        self.heights = {"shoulders": float(build.at("clavicle_l")[2] - 0.035), "waist": float(build.at("spine_02")[2] + 0.02), "legs": float(build.at("thigh_l")[2] - 0.075), "knees": knee + 0.075, "shins": knee - SHINS_FROM - BONES_RUN_ON * build.shape.fleshless, "feet": ankle + 0.050}

    def of(self, points: np.ndarray) -> np.ndarray:
        """The name of the region each point is in."""
        high = points[:, 2]
        names = np.full(len(points), "shoulders", dtype="U12")
        for name, line in (("chest", "shoulders"), ("hips", "waist"), ("thighs", "legs"), ("knees", "knees"), ("shins", "shins"), ("feet", "feet")):
            names[high < self.heights[line]] = name
        left = points * np.where(points[:, :1] < 0, (-1, 1, 1), 1)
        arm = self.on_arm(left)
        names[arm & ((left - self.arm_from) @ self.upper < 0)] = "shoulders"
        for name, start, way in (("upper-arms", self.arm_from, self.upper), ("forearms", self.elbow_from, self.upper), ("hands", self.hand_from, self.lower)):
            names[arm & ((left - start) @ way > 0)] = name
        # Not cut along a line, as its edge is under every top.
        names[(names == "shoulders") & (self.opening(points) > -COLLAR_PAST)] = "collar"
        return names

    def on_arm(self, left: np.ndarray) -> np.ndarray:
        away = np.full(len(left), 9.0)
        for number, (start, end) in enumerate(zip(self.arm_line[:-1], self.arm_line[1:])):
            along = end - start
            share = np.clip((left - start) @ along / (along @ along), 0, 1)[:, None]
            away = np.minimum(away, np.linalg.norm(left - start - share * along, axis=-1) / (1 if number < 2 else 1.4))
        return away < ARM_REACH * self.build.shape.limbs

    def cuts(self) -> list[Cut]:
        up = np.array((0, 0, 1.0))

        def off_arm(points: np.ndarray) -> np.ndarray:
            return ~self.on_arm(points * np.where(points[:, :1] < 0, (-1, 1, 1), 1))

        def on_side(side: int) -> Callable[[np.ndarray], np.ndarray]:
            return lambda points: (points[:, 0] * side > 0) & self.on_arm(points * (side, 1, 1))

        flat = [Cut(np.array((0, 0, high)), up, off_arm) for high in self.heights.values()]
        arms = [Cut(at * (side, 1, 1), way * (side, 1, 1), on_side(side)) for side in (1, -1) for at, way in ((self.arm_from, self.upper), (self.elbow_from, self.upper), (self.hand_from, self.lower))]
        return [*flat, *arms]
