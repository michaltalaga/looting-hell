"""How a fighter falls dead besides the library's own way, onto the back: onto the face, onto the side and crumpled up. Each
goes down on a side of its own, so that those who fall on one spot lie round it, no two alike.

A fall is told by a few postures: which way each limb points. How high the body is and where it goes are worked out from
what it rests on: that touches the ground, and doesn't slide."""
from dataclasses import dataclass

import numpy as np

from body import HIPS, Body, Pose
from limbs import bent, hinge
from motion import FRAMES_A_SECOND, turned_through
from turns import AHEAD, UP, about, frame, share_of, unit

Way = tuple[float, float, float]
"""To the figure's left, up and ahead, as it stood before it fell."""
Facing = tuple[Way, Way]
"""Which way the front of a part of the trunk faces, and which way its upper end points."""
Limb = tuple[Way, Way]
"""Which way a limb's upper bone points, and which way its lower one."""

LEFT_AND_RIGHT = ("l", "r")
TRUNK = {"pelvis": 0.0, "spine_01": 0.33, "spine_02": 0.67, "spine_03": 1.0}
"""The bones between the hips and the chest, and how far each is on the way from how the hips are turned to how the chest is."""
RESTS_ON = {
    "pelvis": 0.11,
    "spine_02": 0.11,
    "spine_03": 0.12,
    "neck_01": 0.06,
    "socket_head": 0.10,
    **{f"{bone}_{side}": thick for side in LEFT_AND_RIGHT for bone, thick in {"upperarm": 0.07, "lowerarm": 0.045, "hand": 0.03, "thigh": 0.10, "calf": 0.055, "foot": 0.05, "ball": 0.0}.items()},
}
"""The joints a body may rest on, and how thick it is round each, in metres."""
FIRM = 0.012
"""How near the ground a joint is that holds the body where it is, in metres: one twice as high holds it far less."""


@dataclass(frozen=True)
class Posture:
    """How the body is at one time of a fall."""

    at: float
    hips: Facing
    chest: Facing
    head: Facing
    left_arm: Limb
    right_arm: Limb
    left_leg: Limb
    right_leg: Limb
    toes: tuple[float, float] = (0.0, 0.0)
    """How far each foot is stretched out, the left one first, in degrees."""


ONTO_THE_FACE = (
    Posture(
        0.16,
        hips=((0, 0.10, 1), (0, 1, -0.10)),
        chest=((0, 0.28, 1), (0, 1, -0.28)),
        head=((0, 0.45, 1), (0, 1, -0.45)),
        left_arm=((0.60, -0.70, 0.10), (0.35, -0.10, 0.90)),
        right_arm=((-0.60, -0.70, 0.10), (-0.35, -0.10, 0.90)),
        left_leg=((0.10, -1, 0.28), (0.05, -1, -0.12)),
        right_leg=((-0.10, -1, 0.05), (-0.05, -1, -0.40)),
    ),
    Posture(
        0.42,
        hips=((0, -0.10, 1), (0, 1, 0.10)),
        chest=((0, -0.25, 1), (0, 1, 0.25)),
        head=((0.1, -0.65, 1), (0, 1, 0.65)),
        left_arm=((0.35, -1, 0.05), (0.15, -0.9, 0.45)),
        right_arm=((-0.35, -1, 0.05), (-0.15, -0.9, 0.45)),
        left_leg=((0.16, -0.75, 0.65), (0.04, -0.60, -0.80)),
        right_leg=((-0.16, -0.85, 0.50), (-0.04, -0.50, -0.88)),
        toes=(-15, -25),
    ),
    Posture(
        0.64,
        hips=((0, -0.35, 0.95), (0.02, 0.95, 0.35)),
        chest=((0.05, -0.55, 0.85), (0.04, 0.85, 0.55)),
        head=((0.2, -0.85, 0.55), (0, 0.55, 0.85)),
        left_arm=((0.40, -0.85, 0.30), (0.20, -0.70, 0.65)),
        right_arm=((-0.45, -0.70, 0.50), (-0.20, -0.45, 0.85)),
        left_leg=((0.22, -1, 0.15), (0.05, -0.06, -1)),
        right_leg=((-0.18, -1, 0.08), (-0.05, -0.04, -1)),
        toes=(35, 35),
    ),
    Posture(
        0.88,
        hips=((0, -0.90, 0.40), (0.02, 0.40, 0.90)),
        chest=((0.08, -0.95, 0.28), (0.04, 0.28, 0.95)),
        head=((0.55, -0.80, 0.10), (0, 0.15, 0.98)),
        left_arm=((0.62, -0.45, 0.10), (0.45, -0.55, 0.45)),
        right_arm=((-0.62, -0.25, 0.72), (-0.15, -0.30, 0.95)),
        left_leg=((0.36, -0.65, -0.65), (0.08, 0.02, -1)),
        right_leg=((-0.16, -0.60, -0.78), (-0.08, 0.02, -1)),
        toes=(45, 45),
    ),
    Posture(
        1.04,
        hips=((0.05, -1, 0.02), (0, 0.02, 1)),
        chest=((0.06, -1, -0.04), (0.05, -0.04, 1)),
        head=((0.85, -0.50, 0.05), (0.05, -0.02, 1)),
        left_arm=((0.80, -0.10, -0.25), (0.60, -0.05, -0.75)),
        right_arm=((-0.74, -0.08, 0.66), (-0.10, 0.0, 1)),
        left_leg=((0.60, -0.10, -0.78), (0.10, 0.03, -1)),
        right_leg=((-0.14, -0.10, -1), (-0.20, 0.10, -1)),
        toes=(50, 50),
    ),
    Posture(
        1.45,
        hips=((0.08, -1, 0.02), (0, 0.02, 1)),
        chest=((0.10, -1, -0.03), (0.06, -0.03, 1)),
        head=((0.93, -0.36, 0.08), (0.05, 0, 1)),
        left_arm=((0.66, -0.10, -0.62), (0.32, -0.02, -0.95)),
        right_arm=((-0.78, -0.08, 0.60), (-0.12, 0.0, 1)),
        left_leg=((0.70, -0.09, -0.68), (0.06, 0.03, -1)),
        right_leg=((-0.14, -0.08, -1), (-0.20, 0.05, -1)),
        toes=(58, 58),
    ),
)
"""The knees give, and the body tips over them onto its front, one arm flung out ahead and the head on its side."""

ONTO_THE_SIDE = (
    Posture(
        0.16,
        hips=((0.10, 0.02, 1), (0.05, 1, 0)),
        chest=((0.38, 0.05, 0.95), (0.18, 1, -0.05)),
        head=((0.25, 0.05, 1), (-0.12, 1, 0.05)),
        left_arm=((0.70, -0.65, -0.10), (0.65, -0.30, 0.60)),
        right_arm=((-0.40, -0.85, 0.25), (0.25, -0.45, 0.85)),
        left_leg=((0.12, -1, 0.20), (0.06, -1, -0.20)),
        right_leg=((-0.14, -1, 0.10), (-0.08, -1, -0.30)),
    ),
    Posture(
        0.42,
        hips=((0.08, -0.08, 1), (0.25, 0.97, 0.08)),
        chest=((0.20, -0.25, 0.95), (0.45, 0.88, 0.15)),
        head=((0.15, -0.40, 0.90), (0.55, 0.80, 0.30)),
        left_arm=((0.60, -0.78, 0.15), (0.60, -0.60, 0.50)),
        right_arm=((-0.10, -0.95, 0.30), (0.30, -0.60, 0.72)),
        left_leg=((0.12, -0.72, 0.68), (-0.02, -0.62, -0.78)),
        right_leg=((-0.18, -0.88, 0.45), (-0.10, -0.80, -0.58)),
        toes=(-15, -10),
    ),
    Posture(
        0.68,
        hips=((0.0, -0.05, 1), (0.62, 0.78, 0.05)),
        chest=((0.05, -0.20, 0.98), (0.78, 0.60, 0.10)),
        head=((0.05, -0.30, 0.95), (0.80, 0.55, 0.20)),
        left_arm=((0.78, -0.50, 0.36), (0.80, -0.30, 0.50)),
        right_arm=((0.10, -0.80, 0.58), (0.35, -0.50, 0.78)),
        left_leg=((-0.18, -0.40, 0.88), (-0.30, -0.16, -0.94)),
        right_leg=((-0.34, -0.55, 0.76), (-0.26, -0.55, -0.78)),
        toes=(20, 5),
    ),
    Posture(
        0.92,
        hips=((-0.05, -0.12, 1), (0.98, 0.12, 0.05)),
        chest=((-0.02, -0.28, 0.96), (1, 0.05, 0.03)),
        head=((-0.05, -0.20, 0.98), (0.98, 0.16, 0.10)),
        left_arm=((0.42, -0.10, 0.90), (0.88, -0.04, 0.45)),
        right_arm=((0.12, -0.62, 0.78), (-0.20, -0.45, 0.86)),
        left_leg=((-0.48, -0.04, 0.88), (-0.56, 0.0, -0.82)),
        right_leg=((-0.36, -0.18, 0.92), (-0.60, -0.16, -0.78)),
        toes=(35, 25),
    ),
    Posture(
        1.08,
        hips=((-0.05, -0.20, 0.98), (1, 0.0, -0.05)),
        chest=((-0.02, -0.42, 0.90), (1, 0.02, 0.05)),
        head=((-0.12, -0.36, 0.92), (0.98, -0.12, 0.12)),
        left_arm=((0.36, -0.08, 0.93), (0.92, -0.02, 0.38)),
        right_arm=((0.10, -0.66, 0.74), (-0.36, -0.28, 0.88)),
        left_leg=((-0.55, -0.03, 0.83), (-0.62, 0.0, -0.78)),
        right_leg=((-0.26, -0.20, 0.94), (-0.66, -0.14, -0.74)),
        toes=(40, 35),
    ),
    Posture(
        1.45,
        hips=((-0.05, -0.24, 0.97), (1, 0.0, -0.05)),
        chest=((-0.02, -0.48, 0.87), (1, 0.02, 0.05)),
        head=((-0.14, -0.46, 0.88), (0.98, -0.10, 0.10)),
        left_arm=((0.36, -0.08, 0.93), (0.93, -0.02, 0.36)),
        right_arm=((0.08, -0.62, 0.78), (-0.42, -0.24, 0.88)),
        left_leg=((-0.55, -0.03, 0.83), (-0.62, 0.0, -0.78)),
        right_leg=((-0.24, -0.20, 0.95), (-0.68, -0.13, -0.72)),
        toes=(45, 40),
    ),
)
"""Down on the left hip and over onto that side, the knees drawn up."""

CRUMPLED = (
    Posture(
        0.16,
        hips=((0, -0.15, 1), (0, 1, 0.15)),
        chest=((-0.10, -0.50, 0.87), (0, 0.87, 0.50)),
        head=((0, -0.30, 0.95), (0, 0.95, 0.30)),
        left_arm=((0.38, -0.88, 0.28), (-0.55, -0.20, 0.80)),
        right_arm=((-0.38, -0.88, 0.28), (0.30, -0.35, 0.88)),
        left_leg=((0.12, -1, 0.30), (0.05, -1, -0.24)),
        right_leg=((-0.12, -1, 0.20), (-0.05, -1, -0.34)),
    ),
    Posture(
        0.44,
        hips=((0.10, -0.05, 1), (-0.10, 0.99, 0.05)),
        chest=((0.05, -0.38, 0.92), (-0.12, 0.92, 0.38)),
        head=((0.10, -0.60, 0.80), (-0.10, 0.80, 0.60)),
        left_arm=((0.40, -0.90, 0.18), (-0.55, -0.35, 0.75)),
        right_arm=((-0.45, -0.88, 0.10), (-0.05, -0.65, 0.75)),
        left_leg=((0.26, -0.62, 0.74), (0.08, -0.68, -0.72)),
        right_leg=((-0.02, -0.66, 0.75), (-0.06, -0.62, -0.78)),
        toes=(-20, -20),
    ),
    Posture(
        0.70,
        hips=((0.30, 0.15, 0.94), (-0.38, 0.92, -0.05)),
        chest=((0.22, -0.10, 0.97), (-0.42, 0.90, 0.10)),
        head=((0.15, -0.35, 0.92), (-0.45, 0.80, 0.38)),
        left_arm=((0.25, -0.95, 0.12), (-0.60, -0.10, 0.78)),
        right_arm=((-0.70, -0.70, 0.05), (-0.60, -0.55, 0.58)),
        left_leg=((0.42, -0.18, 0.89), (0.34, -0.45, -0.82)),
        right_leg=((0.24, -0.30, 0.92), (0.26, -0.18, -0.95)),
        toes=(-5, 20),
    ),
    Posture(
        0.94,
        hips=((0.30, 0.50, 0.81), (-0.85, 0.50, -0.05)),
        chest=((0.36, 0.72, 0.58), (-0.88, 0.42, -0.10)),
        head=((0.45, 0.55, 0.70), (-0.80, 0.60, 0.05)),
        left_arm=((0.28, -0.62, -0.72), (0.20, 0.35, 0.90)),
        right_arm=((-0.62, -0.42, 0.66), (-0.80, -0.10, 0.58)),
        left_leg=((0.44, 0.05, 0.90), (0.62, -0.42, -0.66)),
        right_leg=((0.46, -0.12, 0.88), (0.54, -0.05, -0.84)),
        toes=(10, 30),
    ),
    Posture(
        1.12,
        hips=((0.10, 0.62, 0.78), (-1, 0.05, 0.05)),
        chest=((0.05, 0.98, 0.18), (-0.99, 0.04, -0.12)),
        head=((0.05, 0.80, -0.60), (-0.98, -0.02, -0.15)),
        left_arm=((0.40, -0.22, -0.88), (0.36, 0.44, 0.82)),
        right_arm=((-0.34, -0.12, 0.93), (-0.92, -0.02, 0.38)),
        left_leg=((0.40, -0.10, 0.91), (0.78, -0.24, -0.58)),
        right_leg=((0.62, -0.09, 0.78), (0.52, -0.01, -0.85)),
        toes=(25, 40),
    ),
    Posture(
        1.50,
        hips=((0.10, 0.60, 0.80), (-1, 0.05, 0.05)),
        chest=((0.05, 0.99, 0.14), (-0.99, 0.02, -0.12)),
        head=((0.10, 0.50, -0.86), (-0.98, -0.02, -0.14)),
        left_arm=((0.42, -0.20, -0.88), (0.38, 0.40, 0.83)),
        right_arm=((-0.30, -0.10, 0.95), (-0.93, -0.01, 0.36)),
        left_leg=((0.38, -0.13, 0.92), (0.80, -0.22, -0.56)),
        right_leg=((0.62, -0.08, 0.78), (0.52, -0.01, -0.85)),
        toes=(30, 45),
    ),
)
"""Folded over the wound, the legs give under the body, which sinks back over them and to its right, onto its back."""

FALLS = {"death-front": ONTO_THE_FACE, "death-side": ONTO_THE_SIDE, "death-crumpled": CRUMPLED}


def fallen(body: Body, postures: tuple[Posture, ...]) -> tuple[np.ndarray, Pose]:
    """The fall on this body, from how it stands idle: its times, and its pose at each."""
    told = np.array([0.0, *(posture.at for posture in postures)])
    times = np.linspace(0, told[-1], round(told[-1] * FRAMES_A_SECOND) + 1)
    pose = body.posed("idle", np.zeros_like(times))
    standing = body.posed("idle", np.zeros(1)).places()[0][0]
    keyed = [in_figure_space(body, posture) for posture in postures]
    for bone in sorted(keyed[0], key=lambda name: body.depth(body.at(name))):
        pose.turn_to(bone, turned_through(told, np.stack([standing[body.at(bone)], *(turns[bone] for turns in keyed)]), times))
    rested(pose)
    return times, pose


def in_figure_space(body: Body, posture: Posture) -> dict[str, np.ndarray]:
    """How each bone that a posture tells of is turned."""
    drawn = Pose(body, body.turns[None], body.moves[None]).places()[0][0]
    facing = lambda ways: frame(np.array(ways[1], float), np.array(ways[0], float)) @ frame(UP, AHEAD).T
    hips, chest, head = (facing(ways) for ways in (posture.hips, posture.chest, posture.head))
    turns = {bone: between(hips, chest, share) @ drawn[body.at(bone)] for bone, share in TRUNK.items()}
    turns |= {"neck_01": between(chest, head, 0.5) @ drawn[body.at("neck_01")], "head": head @ drawn[body.at("head")]}
    for side, arm, leg, toes in zip(LEFT_AND_RIGHT, (posture.left_arm, posture.right_arm), (posture.left_leg, posture.right_leg), posture.toes):
        turns |= limb(body, arm, f"upperarm_{side}", f"lowerarm_{side}", f"hand_{side}")
        turns |= limb(body, leg, f"thigh_{side}", f"calf_{side}", f"foot_{side}")
        foot = f"foot_{side}"
        turns[foot] = turns[f"calf_{side}"] @ body.turns[body.at(foot)] @ about(np.array([1.0, 0, 0]), np.radians(toes))
    return turns


def between(one: np.ndarray, other: np.ndarray, share: float) -> np.ndarray:
    """The turn this share of the way from one to the other."""
    return one @ share_of((one.T @ other)[None], share)[0]


def limb(body: Body, ways: Limb, upper: str, lower: str, end: str) -> dict[str, np.ndarray]:
    start, (first, second) = np.zeros(3), (unit(np.array(way, float)) for way in ways)
    return dict(zip((upper, lower), bent(start, first, first + second, hinge(body, lower, end))))


def rested(pose: Pose) -> None:
    """Lets the body down until it touches the ground in every frame, and moves it so that what it rests on stays where it is."""
    spots = pose.places()[1]
    joints = [pose.body.at(bone) for bone in RESTS_ON]
    over = spots[:, joints, 1] - np.array(list(RESTS_ON.values()))
    lowest = over.min(1, keepdims=True)
    firm = np.exp(-(((over - lowest) / FIRM) ** 2) / 2)
    held = (firm[1:] + firm[:-1])[..., None]
    slid = (np.diff(spots[:, joints], axis=0) * held).sum(1) / held.sum(1)
    moved = np.concatenate([np.zeros((1, 3)), -np.cumsum(slid, 0)])
    moved[:, 1] = -lowest[:, 0]
    pose.move_to(HIPS, spots[:, pose.body.at(HIPS)] + moved)
