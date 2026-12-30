"""A move of a beast on four legs, told by a few moments: how its body lies, where each paw is and where it holds its head.
What lies between them is worked out, every leg bending as it must for its paw to be there."""
from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, fields

import numpy as np

from body import Body, Pose
from limbs import bent, folded, hinge, lengths
from motion import FRAMES_A_SECOND, Way, eased
from turns import across, leaned, unit

HIPS = "hips"
FORE = ("foreleg_up", "foreleg_low", "forepaw")
HIND = ("thigh", "shin", "foot")
LEGS = {"fore_l": (FORE, "L"), "fore_r": (FORE, "R"), "hind_l": (HIND, "L"), "hind_r": (HIND, "R")}
"""Each leg's three bones, and the side it is on. The last goes from the wrist or the heel to the paw."""
PADS = {FORE: (0.012, 0.250), HIND: (0.012, -0.262)}
"""How high the middle of a paw's sole is as the beast stands, and how far ahead."""
FOLDS = {FORE: (0.0, 0.0, -1.0), HIND: (0.0, 0.0, 1.0)}
"""Which way a leg's middle joint points: an elbow back, a knee ahead."""


@dataclass(frozen=True)
class Paws:
    """How the beast is at one time of a move. What isn't said is as it stands."""

    at: float
    """When, in seconds."""
    body: Way = (0, 0, 0)
    """How far its hips are from where they are as it stands, in metres: to its left, up and ahead."""
    lean: Way = (0, 0, 0)
    """How its whole body is turned at the hips, in degrees: to the left, nose down, and over to the right."""
    back: Way = (0, 0, 0)
    """How its back is bent besides, from the loins to the shoulders."""
    neck: Way = (0, 0, 0)
    head: Way = (0, 0, 0)
    jaw: float = 0
    """How far its mouth is open, in degrees."""
    tail: Way = (0, 0, 0)
    ears: float = 0
    """How far its ears are laid back, in degrees."""
    fore_l: Way = (0, 0, 0)
    """Where a paw is, from where it stands."""
    fore_r: Way = (0, 0, 0)
    hind_l: Way = (0, 0, 0)
    hind_r: Way = (0, 0, 0)
    tipped: Mapping[str, float] = field(default_factory=dict)
    """How far each leg's paw is tipped toward its toes, by the leg's name, in degrees; less than 0 for a heel let down behind it."""


Track = dict[str, np.ndarray]


def told_by(moments: Sequence[Paws], lasts: float) -> tuple[np.ndarray, Track]:
    """The times of a move that repeats, and all that its moments say at each of them."""
    times = np.linspace(0, lasts, round(lasts * FRAMES_A_SECOND) + 1)
    told = np.array([*(moment.at for moment in moments), lasts])
    all_round = [*moments, moments[0]]
    said = {each.name: np.array([getattr(moment, each.name) for moment in all_round], float).reshape(len(told), -1) for each in fields(Paws) if each.name not in ("at", "tipped")}
    said |= {f"{leg}_tipped": np.array([[moment.tipped.get(leg, 0.0)] for moment in all_round], float) for leg in LEGS}
    return times, {name: eased(told, values, times) for name, values in said.items()}


def on_paws(body: Body, count: int, track: Track) -> Pose:
    """The beast with its body, head and paws where a track says, frame by frame."""
    pose = Pose(body, *(np.repeat(rest[None], count, 0) for rest in (body.turns, body.moves)))
    pose.move_to(HIPS, pose.place(HIPS)[1] + track["body"])
    pose.turn_by(HIPS, leaned(track["lean"]))
    for bone in ("spine", "chest"):
        pose.turn_by(bone, leaned(track["back"] / 2))
    pose.turn_by("neck", leaned(track["neck"]))
    pose.turn_by("head", leaned(track["head"]))
    nods = lambda name: np.concatenate([np.zeros_like(track[name]), track[name], np.zeros_like(track[name])], -1)
    pose.turn_by("jaw", leaned(nods("jaw")))
    for bone in ("ear_L", "ear_R"):
        pose.turn_by(bone, leaned(-nods("ears")))
    for bone in ("tail_1", "tail_2"):
        pose.turn_by(bone, leaned(track["tail"] / 2))
    for leg in LEGS:
        put_paw(pose, leg, track[leg], track[f"{leg}_tipped"])
    return pose


def put_paw(pose: Pose, leg: str, off: np.ndarray, tipped: np.ndarray) -> None:
    """Puts a paw so far from where it stands, tipped so toward its toes, the leg after it."""
    body = pose.body
    bones, side = LEGS[leg]
    upper, lower, paw = (f"{bone}_{side}" for bone in bones)
    rest = Pose(body, body.turns[None], body.moves[None])
    turned, wrist = (each[0] for each in rest.place(paw))
    high, ahead = PADS[bones]
    pad = np.array((wrist[0], high, ahead))
    tips = leaned(np.concatenate([np.zeros_like(tipped), tipped, np.zeros_like(tipped)], -1))
    spots = pad + off + (tips @ (wrist - pad)[:, None])[..., 0]
    trunk = pose.place(body.names[body.above[body.at(upper)] or 0])[0] @ rest.place(body.names[body.above[body.at(upper)] or 0])[0][0].T
    root = pose.place(upper)[1]
    line = unit(spots - root)
    middle, reached = folded(root, spots, across((trunk @ np.array(FOLDS[bones])[:, None])[..., 0], line), *lengths(body, lower, paw))
    first, second = bent(root, middle, reached, hinge(body, lower, paw))
    pose.turn_to(upper, first)
    pose.turn_to(lower, second)
    pose.turn_to(paw, tips @ turned)


def short_of(pose: Pose, track: Track) -> dict[str, float]:
    """How far off its place each leg's paw is at worst, in metres, where it is too short to reach."""
    asked = on_paws(pose.body, 1, {name: np.zeros((1, values.shape[1])) for name, values in track.items()})
    found = {}
    for leg, (bones, side) in LEGS.items():
        paw = f"{bones[2]}_{side}"
        high, ahead = PADS[bones]
        turned, wrist = (each[0] for each in asked.place(paw))
        pad = np.array((wrist[0], high, ahead))
        turns, spots = pose.place(paw)
        there = spots + (turns @ turned.T @ (pad - wrist)[:, None])[..., 0]
        found[leg] = float(np.linalg.norm(there - pad - track[leg], axis=-1).max())
    return found
