"""What a creature's own build asks of moves made for a man: a wrist's turn shared out along the arm, so that a thick one
isn't wrung thin at the elbow, and legs of other lengths kept out of the ground it falls on."""
from collections.abc import Sequence

import numpy as np
from moves import place_above, sampled, trs, turn_between, turned
from skeleton import Skeleton, turn_of

from rig import Keys
from tail import continuous, off_ground, pose

TO_HAND, TO_UPPER = 0.50, 0.20
"""How much of a forearm's turn round itself the hand and the upper arm take over."""
FINGERS = ("index", "middle", "ring", "pinky", "thumb")
STEPS_A_SECOND = 24
LEGS = [("thigh_l", "calf_l", "foot_l", "ball_l"), ("thigh_r", "calf_r", "foot_r", "ball_r")]
CONJUGATE = np.array((-1, -1, -1, 1))


def unwrung(keys: Keys, skeleton: Skeleton) -> Keys:
    """The arms' turns with each forearm's twist shared out between it, the hand and the upper arm; all of them still lie where they did."""
    nodes = {node["name"]: node for node in skeleton.nodes}
    made = dict(keys)
    for side in ("l", "r"):
        upper, lower, hand = (f"{bone}_{side}" for bone in ("upperarm", "lowerarm", "hand"))
        times = keys[(lower, "rotation")][0]
        turns = {bone: at_times(keys, nodes, bone, times) for bone in (upper, lower, hand)}
        down_upper, down_lower = (along(nodes[bone]) for bone in (lower, hand))
        rest = np.array(nodes[lower].get("rotation", (0, 0, 0, 1))) * CONJUGATE
        twist = np.unwrap([2 * np.arctan2(own[:3] @ down_lower, own[3]) for own in (turned(rest, turn) for turn in turns[lower])], period=2 * np.pi)
        twist -= 2 * np.pi * np.round(np.median(twist) / (2 * np.pi))
        shared = {
            upper: [turned(turn, about(down_upper, TO_UPPER * by)) for turn, by in zip(turns[upper], twist)],
            lower: [turned(turned(about(down_upper, -TO_UPPER * by), turn), about(down_lower, -TO_HAND * by)) for turn, by in zip(turns[lower], twist)],
            hand: [turned(about(down_lower, TO_HAND * by), turn) for turn, by in zip(turns[hand], twist)],
        }
        made |= {(bone, "rotation"): (times, continuous(np.array(each))) for bone, each in shared.items()}
    return made


def opened(keys: Keys, skeleton: Skeleton, side: str, share: float) -> Keys:
    """A hand's fingers, which moves keep closed, opened this much of the way to how they lie at rest."""
    rests = {node["name"]: np.array(node.get("rotation", (0, 0, 0, 1))) for node in skeleton.nodes}
    made = dict(keys)
    for finger in FINGERS:
        for joint in (1, 2, 3):
            path = (f"{finger}_0{joint}_{side}", "rotation")
            if path in keys:
                times, turns = keys[path]
                rest = rests[path[0]]
                between = (1 - share) * turns * np.sign(turns @ rest)[:, None] + share * rest
                made[path] = (times, between / np.linalg.norm(between, axis=1, keepdims=True))
    return made


def at_times(keys: Keys, nodes: dict[str, dict], bone: str, times: np.ndarray) -> np.ndarray:
    """A bone's turns at these times."""
    if (bone, "rotation") not in keys:
        return np.tile(nodes[bone].get("rotation", (0, 0, 0, 1)), (len(times), 1))
    own_times, turns = keys[(bone, "rotation")]
    found = sampled(own_times, continuous(turns), times)
    return found / np.linalg.norm(found, axis=1, keepdims=True)


def along(child: dict) -> np.ndarray:
    """The way from a bone's joint to its child's, in the bone's own space."""
    way = np.array(child["translation"])
    return way / np.linalg.norm(way)


def about(axis: np.ndarray, angle: float) -> np.ndarray:
    return np.append(np.sin(angle / 2) * axis, np.cos(angle / 2))


def out_of_ground(keys: Keys, skeleton: Skeleton, chains: Sequence[Sequence[str]] = LEGS) -> Keys:
    """Bones that would sink into the ground raised to lie on it."""
    long = max(times[-1] for times, _ in keys.values())
    times = np.linspace(0, long, round(long * STEPS_A_SECOND) + 1)
    places = {node["name"]: at for at, node in enumerate(skeleton.nodes)}
    ends = {name: end for name, (_, end) in skeleton.lines().items()}
    made: dict[str, list] = {name: [] for chain in chains for name in chain}
    for time in times:
        posed = pose(skeleton.nodes, keys, time)
        for chain in chains:
            worlds = [place_above(posed, places[name]) @ trs(posed[places[name]]) for name in chain]
            tip = worlds[-1] @ np.linalg.inv(skeleton.place_of(skeleton.names.index(chain[-1]))) @ np.append(ends[chain[-1]], 1)
            joints = np.array([*(world[:3, 3] for world in worlds), tip[:3]])
            ways = np.diff(joints, axis=0)
            lengths = np.linalg.norm(ways, axis=1)
            ways /= lengths[:, None]
            raised = off_ground(ways, joints[0][1], lengths)
            before = place_above(posed, places[chain[0]])[:3, :3]
            for name, world, way, other in zip(chain, worlds, ways, raised):
                now = trs({"rotation": turn_between(way, other)})[:3, :3] @ world[:3, :3]
                made[name].append(turn_of(np.linalg.inv(before) @ now))
                before = now
    return keys | {(name, "rotation"): (times, continuous(np.array(turns))) for name, turns in made.items()}
