"""Moves lent to a figure by the wardrobe's library: each bone paired with one of the library's turns as that one does, from
a pose in which its limbs point as the library's do at rest."""
from collections.abc import Mapping

import numpy as np
from body import HIPS, Body, Pose
from turns import about, share_of, unit

FRAMES_A_SECOND = 30
MIDDLE = 0.01
"""How far from the middle a bone of the trunk may lie, in metres."""
LEGS = ("thigh_", "calf_", "foot_", "ball_")


def lent(own: Body, library: Body, clip: str, bones: Mapping[str, str], stands: str, stride: float = 1) -> tuple[np.ndarray, Pose]:
    """The library's clip on a figure's own bones, named by the library's; what has no like there stays as in the move `stands`, under its parent. Long skirts take a shorter `stride`, a share of the library's."""
    long = library.lasts(clip)
    times = np.linspace(0, long, max(round(long * FRAMES_A_SECOND), 1) + 1)
    shown, spots = library.posed(clip, times).places()
    rests, rest_spots = at_rest(library).places()
    pairs = {own.at(name): library.at(like) for name, like in bones.items()}
    alike = pointed_alike(own, library, pairs)
    pose = own.posed(stands, np.zeros(len(times)))
    for place in own.order:
        if place in pairs:
            like = pairs[place]
            turned = shown[:, like] @ np.swapaxes(rests[:, like], -1, -2)
            if stride != 1 and library.names[like].startswith(LEGS):
                turned = share_of(turned, stride)
            pose.turn_to(own.names[place], turned @ alike[place])
    hips = next(name for name, like in bones.items() if like == HIPS)
    like, rest = library.at(HIPS), at_rest(own).place(hips)[1][0]
    size = rest[1] / rest_spots[0, like, 1]
    pose.move_to(hips, rest + size * (spots[:, like] - rest_spots[:, like]))
    return times, pose


def at_rest(body: Body) -> Pose:
    return Pose(body, body.turns[None].copy(), body.moves[None].copy())


def pointed_alike(own: Body, library: Body, pairs: Mapping[int, int]) -> dict[int, np.ndarray]:
    """Each paired bone's turn with the limbs pointing as the library's do at rest. The trunk keeps its own rest: both stand upright there, and the angle of its bones is each maker's own."""
    turns, spots = at_rest(own).places()
    like = at_rest(library).places()[0]
    found = {}
    for place in own.order:
        if place in pairs:
            rest = turns[0, place]
            trunk = abs(spots[0, place, 0]) < MIDDLE
            found[place] = rest if trunk else shortest(rest[:, 1], like[0, pairs[place]][:, 1]) @ rest
    return found


def shortest(start: np.ndarray, end: np.ndarray) -> np.ndarray:
    """The shortest turn that takes one direction to another."""
    axis = np.cross(start, end)
    return about(unit(axis), np.arctan2(np.linalg.norm(axis), start @ end))
