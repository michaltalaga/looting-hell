"""Reaching: bends an arm so that its hand closes round a handle, and a leg so that its foot stands where it should.

A closed hand can turn round the handle it holds, and an elbow can swing round the line from shoulder to wrist. Of all
those ways the smoothest and least strained is found over the whole move at once, so that nothing jumps between frames."""
from dataclasses import dataclass

import numpy as np

from body import Body, Pose
from turns import AHEAD, UP, about, across, frame, twist_about, unit

ROLLS = np.radians(np.arange(0, 360, 15))
"""How far round its handle a hand may be turned."""
SWINGS = np.radians(np.arange(0, 360, 15))
"""How far round the line from shoulder to wrist an elbow may be swung."""
STRAIGHTEST = 0.995
"""How much of its length an arm or a leg may reach over."""
TWIST_MIDDLE = {"r": np.radians(35), "l": np.radians(-35)}
"""How far a forearm is twisted, from the body at rest, in the middle of what it can do."""
FOREARM_SHARE = 0.5
"""How much of a hand's twist the forearm takes, so that the wrist isn't wrung thin."""
SMOOTHING = (0.06, 0.25, 0.38, 0.25, 0.06)

# What strains a reach: each is worth 1 at this much, and four times that at twice as much.
EASY_TWIST, EASY_BEND = np.radians(45), np.radians(32)
EASY_LIFT, EASY_CROSSING, SHORT_BY = 0.16, 0.05, 0.01
# How far an elbow goes, and a hand turns, between two frames before that weighs as much.
SMOOTH_STEP, SMOOTH_TURN = 0.035, np.radians(14)
ROUND = 10
"""How many frames a move that loops is gone through beyond each end."""
CLEAR = 0.20
"""How far from the middle of the chest elbows like to stay, in metres."""


@dataclass
class Grip:
    """Where a hand holds on, frame by frame: the middle of the closed hand, the way from its little finger to its thumb, and a way square to that from which its turn round the handle is counted."""

    spots: np.ndarray
    along: np.ndarray
    side: np.ndarray


def lengths(body: Body, *bones: str) -> tuple[float, float]:
    """How long the two bones of a limb are: `bones` are the second and what hangs at its end."""
    return tuple(float(np.linalg.norm(body.moves[body.at(bone)])) for bone in bones)


def hinge(body: Body, middle: str, end: str) -> tuple[np.ndarray, ...]:
    """How a limb folds at rest: along its first bone and square to its fold, both in that bone's axes, then the same for its second."""
    lower = body.turns[body.at(middle)]
    along, on = unit(body.moves[body.at(middle)]), unit(body.moves[body.at(end)])
    fold = unit(np.cross(along, lower @ on))
    return along, fold, on, lower.T @ fold


def folded(starts: np.ndarray, ends: np.ndarray, sideways: np.ndarray, first: float, second: float) -> tuple[np.ndarray, np.ndarray]:
    """Where a limb's middle joint is when it reaches from `starts` to `ends`, out to this side of the straight line; and the end it can reach."""
    line = ends - starts
    far = np.clip(np.linalg.norm(line, axis=-1, keepdims=True), abs(first - second) + 1e-3, (first + second) * STRAIGHTEST)
    way = unit(line)
    along = (first**2 - second**2 + far**2) / (2 * far)
    return starts + way * along + sideways * np.sqrt(np.maximum(first**2 - along**2, 0)), starts + way * far


def bent(starts: np.ndarray, middles: np.ndarray, ends: np.ndarray, rest: tuple[np.ndarray, ...]) -> tuple[np.ndarray, np.ndarray]:
    """How a limb's two bones are turned to go through these joints, folding only as it folds at rest."""
    along, fold, on, lower_fold = rest
    first, second = unit(middles - starts), unit(ends - middles)
    square = unit(np.cross(first, second))
    return frame(first, square) @ frame(along, fold).T, frame(second, square) @ frame(on, lower_fold).T


def hold(pose: Pose, side: str, grip: Grip, on: np.ndarray, loops: bool) -> float:
    """Closes a hand round its handle in every frame, the arm following, and says how far off the worst of the frames in which it is `on` is, in metres."""
    body = pose.body
    upper, lower, hand, socket = (body.at(f"{bone}_{side}") for bone in ("upperarm", "lowerarm", "hand", "socket_hand"))
    first, second = lengths(body, f"lowerarm_{side}", f"hand_{side}")
    lean_shoulder(pose, side, grip, first + second)
    turns, spots = pose.places()
    shoulders, chest = spots[:, upper], turns[:, body.at("spine_03")]
    middle = (spots[:, body.at("upperarm_r")] + spots[:, body.at("upperarm_l")]) / 2
    out = across(shoulders - middle, UP[None])
    rest = hinge(body, f"lowerarm_{side}", f"hand_{side}")
    handle, hollow = body.turns[socket][:, 1], body.moves[socket]
    neutral = body.turns[hand]

    def hands(rolls: np.ndarray) -> np.ndarray:
        """How the hand is turned, for each frame's rolls."""
        plain = frame(grip.along, grip.side) @ frame(handle, body.turns[socket][:, 0]).T
        return about(grip.along[:, None], rolls) @ plain[:, None]

    def arms(turned: np.ndarray, swings: np.ndarray) -> tuple[np.ndarray, ...]:
        """The arm for each frame's hand and swing of the elbow."""
        wrists = grip.spots[:, None] - turned @ hollow
        starts = np.broadcast_to(shoulders[:, None], wrists.shape)
        line = unit(wrists - starts)
        down = across(np.broadcast_to(-UP - 0.6 * AHEAD, line.shape), line)
        sideways = (about(line, swings) @ down[..., None])[..., 0]
        elbows, reached = folded(starts, wrists, sideways, first, second)
        upper_turns, lower_turns = bent(starts, elbows, reached, rest)
        bend = np.swapaxes(lower_turns, -1, -2) @ turned @ neutral.T
        return elbows, wrists - reached, upper_turns, lower_turns, bend

    def strain(turned: np.ndarray, elbows: np.ndarray, short: np.ndarray, bend: np.ndarray) -> np.ndarray:
        twist = twist_about(bend, rest[2]) - TWIST_MIDDLE[side]
        twist = (twist + np.pi) % (2 * np.pi) - np.pi
        tip = np.arccos(np.clip(((bend @ rest[2]) * rest[2]).sum(-1), -1, 1))
        off = elbows - middle[:, None]
        lift = np.maximum(0, off[..., 1] + 0.12)
        crossing = np.maximum(0, CLEAR - (off * out[:, None]).sum(-1))
        return (twist / EASY_TWIST) ** 2 + (tip / EASY_BEND) ** 2 + (lift / EASY_LIFT) ** 2 + (crossing / EASY_CROSSING) ** 2 + (np.linalg.norm(short, axis=-1) / SHORT_BY) ** 2

    rolls, swings = (grid.ravel() for grid in np.meshgrid(ROLLS, SWINGS, indexing="ij"))
    every = lambda values: np.broadcast_to(values, (len(shoulders), len(values)))
    turned = hands(every(rolls))
    elbows, short, _, _, bend = arms(turned, every(swings))
    chosen = smoothest(strain(turned, elbows, short, bend), elbows, rolls, loops)
    roll, swing = (smoothed(np.unwrap(values[chosen]), loops)[:, None] for values in (rolls, swings))
    turned = hands(roll)
    _, short, upper_turns, lower_turns, _ = (part[:, 0] for part in arms(turned, swing))
    turn_arm(pose, side, upper_turns, lower_turns, turned[:, 0])
    return float((np.linalg.norm(short, axis=-1) * (on > 0.99)).max())


def turn_arm(pose: Pose, side: str, upper: np.ndarray, lower: np.ndarray, hand: np.ndarray) -> None:
    """Turns an arm's bones so, the forearm taking its share of the hand's twist."""
    body = pose.body
    along = hinge(body, f"lowerarm_{side}", f"hand_{side}")[2]
    # A twist that passes half a turn goes on from there, or the forearm would flip over between two frames.
    twist = np.unwrap(twist_about(np.swapaxes(lower, -1, -2) @ hand @ body.turns[body.at(f"hand_{side}")].T, along))
    pose.turn_to(f"upperarm_{side}", upper)
    pose.turn_to(f"lowerarm_{side}", lower @ about(along[None], twist * FOREARM_SHARE))
    pose.turn_to(f"hand_{side}", hand)


def smoothest(strain: np.ndarray, elbows: np.ndarray, rolls: np.ndarray, loops: bool) -> np.ndarray:
    """Which way each frame takes, for the least strain over all frames together, counting how far it is from one frame to the next."""
    turned = np.stack([np.cos(rolls), np.sin(rolls)], -1) / SMOOTH_TURN
    ways = np.concatenate([elbows / SMOOTH_STEP, np.broadcast_to(turned, (*strain.shape, 2))], -1).astype(np.float32)
    apart = (ways**2).sum(-1)
    frames = np.arange(len(strain))
    # A move that loops is also gone through a little before its start and after its end, so that it ends as it began.
    before, after = (min(ROUND, len(frames) - 1),) * 2 if loops else (0, 0)
    order = np.concatenate([frames[-1 - before : -1], frames, frames[1 : after + 1]])
    best, came = strain[order[0]], []
    for one, two in zip(order, order[1:]):
        cost = (best + apart[one])[:, None] + apart[two] - 2 * ways[one] @ ways[two].T
        came.append(cost.argmin(0))
        best = cost.min(0) + strain[two]
    path = [int(best.argmin())]
    for step in reversed(came):
        path.append(int(step[path[-1]]))
    return np.array(path[::-1])[before : before + len(strain)]


def smoothed(angles: np.ndarray, loops: bool) -> np.ndarray:
    """Takes the corners off a row of angles that went by steps."""
    wide = len(SMOOTHING) // 2
    for _ in range(3):
        padded = np.concatenate([angles[-wide - 1 : -1], angles, angles[1 : wide + 1]]) if loops else np.pad(angles, wide, mode="edge")
        angles = np.convolve(padded, SMOOTHING, mode="valid")
    return angles


def lean_shoulder(pose: Pose, side: str, grip: Grip, long: float) -> None:
    """Brings a shoulder toward a grip that is far for its arm."""
    _, spots = pose.places()
    collar, shoulder = spots[:, pose.body.at(f"clavicle_{side}")], spots[:, pose.body.at(f"upperarm_{side}")]
    way = grip.spots - shoulder
    far = np.linalg.norm(way, axis=-1, keepdims=True)
    wanted = shoulder + way / far * np.clip(far - 0.8 * long, 0, 0.12) * 0.5
    before, after = unit(shoulder - collar), unit(wanted - collar)
    square = np.cross(before, after)
    angle = np.arcsin(np.clip(np.linalg.norm(square, axis=-1), 0, 1))
    pose.turn_by(f"clavicle_{side}", about(unit(square), angle))


def stand(pose: Pose, side: str, spots: np.ndarray, turns: np.ndarray, knees: np.ndarray) -> None:
    """Puts a foot here, turned so, the knee pointing the given way."""
    body = pose.body
    calf, foot = f"calf_{side}", f"foot_{side}"
    hips = pose.place(f"thigh_{side}")[1]
    line = unit(spots - hips)
    knee, reached = folded(hips, spots, across(knees, line), *lengths(body, calf, foot))
    upper, lower = bent(hips, knee, reached, hinge(body, calf, foot))
    pose.turn_to(f"thigh_{side}", upper)
    pose.turn_to(calf, lower)
    pose.turn_to(foot, turns)
