"""A move told by a few moments: how the hips and chest lean, where the feet step, and where the weapon is. What lies between
them is worked out, both hands staying on the weapon, on top of one of the library's moves."""
from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass, fields, replace

import numpy as np
from scipy.interpolate import PchipInterpolator

from body import HIPS, SOCKETS, Body, Pose
from fingers import close_fingers
from limbs import Grip, hold, stand
from turns import AHEAD, across, frame, leaned, share_of, unit

FRAMES_A_SECOND = 30
SPINE = ("spine_01", "spine_02", "spine_03")
ARM = 0.5295
"""How long the arm is that moments are told for, in metres: a longer or shorter one holds things farther or nearer."""
HIPS_HIGH = 0.914
"""How high the hips are that moments are told for."""
NOCK, SHELF = 0.055, 0.021
"""How far over a bow's grip an arrow lies on it, and how far to its left, in metres."""
PUT_AWAY = np.array([0.0, -100.0, 0.0])
"""Where a missile is while there is none to be seen: far under the ground, which the game takes as a sign to leave it out."""
JOINING = 0.4
"""How long a move takes to leave the one it `joins`, and to come back to it, in seconds."""

Way = tuple[float, float, float]
"""Three numbers: to the figure's left, up and ahead, in metres; or a turn to the left, a lean ahead and a lean to the right, in degrees."""


@dataclass(frozen=True)
class Moment:
    """How the figure is at one time of a move. What isn't said is as in the library's move under it."""

    at: float
    """When, in seconds."""
    grip: Way
    """Where the right hand is, from the middle between the shoulders."""
    along: Way
    """Which way the weapon points."""
    up: Way
    """Which way the side of the weapon that faces up when it is levelled points: a gun's barrel, the back of a blade."""
    slide: float = 0.0
    """How far along the weapon from its own grip the right hand holds it, in metres."""
    left: float = 0.0
    """How far along the weapon from its own grip the left hand holds it."""
    right_on: float = 1.0
    """Whether the right hand is where `grip` says (1), or does as in the library's move, the weapon with it (0)."""
    left_on: float = 1.0
    """Whether the left hand is on the weapon, or where `left_at` says (1), or does as in the library's move (0)."""
    left_at: Way = (0.22, -0.28, 0.28)
    """In a move of one hand, where the left hand is, from the middle between the shoulders. A bow is in the left hand, so there it is the right one."""
    left_along: Way = (0.0, 0.8, 0.6)
    """In a move of one hand, or with a bow, which way what that other hand holds points; never straight to a side."""
    left_up: Way = (0.0, 1.0, 0.0)
    """Where a move `lays` what that other hand holds, which way its back looks, as made."""
    from_ground: float = 0.0
    """Whether `grip` and `left_at` are counted from the point between the feet instead of the shoulders (1), for hands that go to something on the ground, however tall the figure is."""
    stands: float = 0.0
    """Whether the weapon stands on the ground (1), sliding through the right hand to reach it."""
    aside: Way = (0.0, 0.0, 0.0)
    """How far off the weapon the left hand is, such as when it loads a gun."""
    draw: float = 0.0
    """How far behind a bow's grip its string is pulled, in metres."""
    on_string: float = 0.0
    """Whether the hand that isn't on a bow's grip pulls its string (1), or is where `left_at` says (0)."""
    hips: Way = (0.0, 0.0, 0.0)
    hips_turn: Way = (0.0, 0.0, 0.0)
    chest: Way = (0.0, 0.0, 0.0)
    """How far the back turns and leans, over that of the hips."""
    head: Way = (0.0, 0.0, 0.0)
    left_foot: Way = (0.0, 0.0, 0.0)
    right_foot: Way = (0.0, 0.0, 0.0)
    feet_turn: tuple[float, float] = (0.0, 0.0)
    """How far each foot turns out to the figure's left, the left one first, in degrees."""


def mirrored(moment: Moment) -> Moment:
    """The same done to the other side, by the other hand and foot; for a move of hands that hold nothing, or a pole each."""
    other = lambda way: (-way[0], way[1], way[2])
    turned = lambda way: (-way[0], way[1], -way[2])
    return replace(
        moment,
        grip=other(moment.left_at),
        along=other(moment.left_along),
        right_on=moment.left_on,
        left_on=moment.right_on,
        left_at=other(moment.grip),
        left_along=other(moment.along),
        hips=other(moment.hips),
        hips_turn=turned(moment.hips_turn),
        chest=turned(moment.chest),
        head=turned(moment.head),
        left_foot=other(moment.right_foot),
        right_foot=other(moment.left_foot),
        feet_turn=(-moment.feet_turn[1], -moment.feet_turn[0]),
    )


@dataclass(frozen=True)
class Drop:
    """How a weapon falls out of the hands and lies on the ground."""

    at: float
    """When it is let go, in seconds."""
    down: float
    """When it lies still."""
    spot: Way
    """Where its own grip then is, from the point between the feet."""
    along: Way
    up: Way


@dataclass(frozen=True)
class Missile:
    """What a weapon shoots, which goes from the hand that loads it to the weapon and is gone once it is shot. All times are in seconds."""

    taken: float
    """When it is first in the hand that loads: before that it isn't there."""
    laid: float
    """When it is on the weapon, its tail on the string: from here on the hand and the string go together."""
    shot: float
    """When it is gone again."""
    pointing: Way = (0.1, -0.95, -0.15)
    """Which way it points as it is taken."""


ALWAYS = Missile(-1.0, -1.0, np.inf)
"""On the weapon all the time."""


@dataclass(frozen=True)
class Nut:
    """What holds a crossbow's string once it is pulled, from the weapon's grip, in metres."""

    along: float
    over: float


@dataclass(frozen=True)
class Move:
    """A move of a figure that holds a weapon in both hands."""

    moments: tuple[Moment, ...]
    under: str
    """The library's move it goes on top of."""
    joins: str | None = None
    """The move it is played between two rounds of: it starts and ends exactly as that one does."""
    seconds: float | None = None
    """How long it lasts: as long as the library's when not said."""
    still: bool = False
    """The library's move is held at its first moment, so that the feet stay where they stand."""
    follows: float = 1.0
    """How much the weapon turns with the chest, from not at all to wholly."""
    tilt: float = 0.0
    """How far the right hand's hold is tipped up from the weapon's line, in degrees, as on the neck of a gun's stock."""
    loops: bool = True
    keeps_head: float = 1.0
    """How much the head keeps facing as the library's move has it while the back turns."""
    one_hand: bool = False
    """The weapon is in the right hand alone, and the left one is free, or holds a thing of its own."""
    lays: bool = False
    """In a move of one hand, the thing in the left one lies just as `left_along` and `left_up` say, however that hand is turned round it: a book, say, which isn't as round as a handle."""
    drops: Drop | None = None
    blade: bool = True
    """The weapon has an edge, on the side away from `up`; otherwise it is a gun, its barrel on the side of `up`."""
    foot: float = 0.0
    """How far the weapon goes on from its own grip to the end it stands on, in metres: behind the grip when less than nothing."""
    stride: float = 1.0
    """How long the steps are, and how high the feet are lifted, as a share of the library's."""
    bow: bool = False
    """The weapon is a bow: `grip` says where the left hand holds it, and the right one pulls its string."""
    missile: Missile | None = None
    """What it shoots, while there is any to be seen."""
    nut: Nut | None = None
    """Where a crossbow's string is held."""
    closed: float | None = None
    """How far the fingers of both hands are closed, from stretched out (0) to a fist (1): as they hold what they hold when not said."""


def played(body: Body, move: Move) -> tuple[np.ndarray, Pose, float]:
    """The move on this body: its times, its pose at each, and how far a hand is off its hold at worst, in metres."""
    lasts = move.seconds or body.lasts(move.under)
    times, before, pose, track = bodily(body, move, lasts)
    off = take_up(pose, before, track, move, times)
    if move.closed is not None:
        for side in ("r", "l"):
            close_fingers(pose, side, move.closed)
    if move.joins:
        eased_from(pose, body.posed(move.joins, times % (body.lasts(move.joins) + 1e-6)), body.order, np.clip(np.minimum(times, lasts - times) / JOINING, 0, 1))
    return times, pose, off


def bodily(body: Body, move: Move, lasts: float) -> tuple[np.ndarray, Pose, Pose, dict[str, np.ndarray]]:
    """The move but for its arms: its times, the library's pose under it at each, its own, and all that its moments say."""
    times = np.linspace(0, lasts, round(lasts * FRAMES_A_SECOND) + 1)
    under = np.zeros_like(times) if move.still else times % (body.lasts(move.under) + 1e-6)
    before = body.posed(move.under, under)
    track = tracks(move, times, lasts)
    pose = before.copy()
    lean(pose, before, track, move)
    step(pose, before, track, move.stride)
    return times, before, pose, track


def tracks(move: Move, times: np.ndarray, lasts: float) -> dict[str, np.ndarray]:
    """Everything that moments say, at each time: it eases from one to the next and never overshoots."""
    moments = move.moments
    told = np.array([moment.at for moment in moments])
    if move.loops and len(moments) > 1 and told[-1] < lasts:
        moments, told = (*moments, moments[0]), np.append(told, lasts)
    found = {}
    for name in (each.name for each in fields(Moment) if each.name != "at"):
        values = np.array([getattr(moment, name) for moment in moments], float)
        if name not in ("along", "up"):
            found[name] = eased(told, values.reshape(len(moments), -1), times)
    held = np.array([frame(np.array(moment.along, float), np.array(moment.up, float)) for moment in moments])
    found["held"] = turned_through(told, held, times)
    return found


def eased(told: np.ndarray, values: np.ndarray, times: np.ndarray) -> np.ndarray:
    return np.repeat(values[:1], len(times), 0) if len(told) == 1 else PchipInterpolator(told, values)(np.clip(times, told[0], told[-1]))


def turned_through(told: np.ndarray, turns: np.ndarray, times: np.ndarray) -> np.ndarray:
    """Turns between those told, each reached by the shortest way at an even, eased pace."""
    if len(told) == 1:
        return np.repeat(turns[:1], len(times), 0)
    steps = np.swapaxes(turns[:-1], -1, -2) @ turns[1:]
    way = eased(told, np.arange(len(told), dtype=float), times)
    place = np.clip(way.astype(int), 0, len(steps) - 1)
    return turns[place] @ share_of(steps[place], way - place)


def lean(pose: Pose, before: Pose, track: dict[str, np.ndarray], move: Move) -> None:
    """Moves and turns the hips, bends the back and keeps the head up."""
    turns, spots = before.places()
    size = spots[0, pose.body.at(HIPS), 1] / HIPS_HIGH
    pose.move_to(HIPS, spots[:, pose.body.at(HIPS)] + track["hips"] * size)
    pose.turn_by(HIPS, leaned(track["hips_turn"]))
    for bone in SPINE:
        pose.turn_by(bone, leaned(track["chest"] / len(SPINE)))
    head = pose.body.at("head")
    now = pose.places()[0][:, head]
    kept = share_of(turns[:, head] @ np.swapaxes(now, -1, -2), move.keeps_head)
    pose.turn_by("neck_01", share_of(kept, 0.5))
    pose.turn_to("head", leaned(track["head"]) @ kept @ now)


def step(pose: Pose, before: Pose, track: dict[str, np.ndarray], stride: float) -> None:
    """Keeps the feet where the library's move has them, or steps off from there, with steps of this share of its own."""
    turns, spots = before.places()
    size = spots[0, pose.body.at(HIPS), 1] / HIPS_HIGH
    for number, (side, moved) in enumerate((("l", "left_foot"), ("r", "right_foot"))):
        thigh, calf, foot = (pose.body.at(f"{bone}_{side}") for bone in ("thigh", "calf", "foot"))
        turn = leaned(np.stack([track["feet_turn"][:, number], *np.zeros((2, len(spots)))], -1))
        middle = (spots[:, thigh] + spots[:, foot]) / 2
        knees = (turn @ unit(spots[:, calf] - middle + 0.1 * AHEAD)[..., None])[..., 0]
        steps = spots[:, foot] if stride == 1 else shortened(spots[:, foot], stride)
        stand(pose, side, steps + track[moved] * size, turn @ turns[:, foot], knees)


def shortened(spots: np.ndarray, stride: float) -> np.ndarray:
    """Where a foot is on steps of this share of those it takes: as evenly over the ground, but not as far, nor as high."""
    middle = np.array((0, spots[:, 1].min(), (spots[:, 2].max() + spots[:, 2].min()) / 2))
    return middle + (spots - middle) * (1, stride, stride)


def take_up(pose: Pose, before: Pose, track: dict[str, np.ndarray], move: Move, times: np.ndarray) -> float:
    """Brings the hands and the weapon to where the move has them. Says how far off a hand is at worst, in metres."""
    body = pose.body
    _, spots = pose.places()
    middle = (spots[:, body.at("upperarm_r")] + spots[:, body.at("upperarm_l")]) / 2
    facing = share_of(chest_facing(pose), move.follows)
    size = arm_of(body) / ARM
    held = facing @ track["held"]
    along, up = held[..., 0], held[..., 1]
    grounded = track["from_ground"]
    from_middle = lambda ways: (facing @ ways[..., None])[..., 0] * size
    reached = lambda ways: (middle + from_middle(ways)) * (1 - grounded) + ways * grounded
    main = reached(track["grip"])
    slide = track["slide"] * size
    slide += track["stands"] * (standing(main, along, move.foot) - slide)
    grip = main - along * slide
    tilt = np.radians(move.tilt)
    holding = Grip(main, np.cos(tilt) * along + np.sin(tilt) * up, np.cos(tilt) * up - np.sin(tilt) * along)
    if move.bow or move.one_hand:
        points = (facing @ unit(track["left_along"])[..., None])[..., 0]
        # Counted from much the same side as at a bow's string, so that a hand on its way there isn't turned right over.
        side = np.cross(points, facing[..., 0]) if move.bow else np.cross(facing[..., 0], points)
        other = Grip(reached(track["left_at"]), points, unit(side))
        if move.bow:
            other = drawing(other, grip + along * NOCK + up * track["draw"] * size, along, up, track["on_string"])
    else:
        other = Grip(grip + along * track["left"] * size + from_middle(track["aside"]), along, up)
    on = {"r": track["right_on"][:, 0], "l": track["left_on"][:, 0]}
    weapon, loading = ("l", "r") if move.bow else ("r", "l")
    off = hold(pose, weapon, holding, on[weapon], move.loops)
    # The weapon goes into the hand before the hand is let back to what the library's move does, so that it goes along.
    put(pose, SOCKETS[0], grip, along, up, move.blade)
    ease_back(pose, before, weapon, on[weapon])
    if on[loading].any():
        off = max(off, hold(pose, loading, other, on[loading], move.loops))
        ease_back(pose, before, loading, on[loading])
    if move.lays:
        put(pose, SOCKETS[1], other.spots, other.along, (facing @ track["left_up"][..., None])[..., 0], blade=False)
    if move.bow:
        # It hangs from the bones of the arm that has just been moved.
        put(pose, SOCKETS[0], grip, along, up, move.blade)
    if move.drops:
        fall(pose, move.drops, times, move.blade)
    if move.missile or move.bow or move.nut:
        load(pose, move, times, other.spots)
    return off


def drawing(free: Grip, string: np.ndarray, along: np.ndarray, up: np.ndarray, on: np.ndarray) -> Grip:
    """The hand that shoots a bow: free, or on its way to the string, or on it."""
    return Grip(free.spots + (string - free.spots) * on, unit(free.along + (along - free.along) * on), unit(free.side + (up - free.side) * on))


def load(pose: Pose, move: Move, times: np.ndarray, hand: np.ndarray) -> None:
    """Puts what the weapon shoots into the other hand's socket: in the hand that takes it, then on the weapon, and out of sight whenever there is none."""
    turns, spots = pose.place(SOCKETS[0])
    missile = move.missile or Missile(np.inf, np.inf, np.inf)
    if move.bow:
        # From the string past the bow's side, on which it lies.
        tail = hand
        way = unit(np.einsum("fij,j->fi", turns, (0.0, NOCK, SHELF)) + spots - hand)
    else:
        nut = move.nut
        assert nut, "what shoots is a bow, or has a nut"
        along, over = turns[..., 1], -turns[..., 2]
        # The hand pulls the string as far as the nut, which keeps it there once the hand goes on to something else.
        pulled = np.maximum(((hand - spots) * along).sum(-1, keepdims=True), nut.along)
        loading = (times >= missile.laid) & (missile.laid > 0)
        pulled = np.minimum.accumulate(np.where(loading[:, None], pulled, np.inf if missile.laid > 0 else nut.along), axis=0)
        pulled = np.where(np.isfinite(pulled), pulled, nut.along)
        tail, way = spots + along * pulled + over * nut.over, along
        tail = np.where((times < missile.laid)[:, None], hand, tail)
    share = np.clip((times - missile.taken) / max(missile.laid - missile.taken, 1e-6), 0, 1)[:, None] if np.isfinite(missile.taken) else np.ones((len(times), 1))
    share = share * share * (3 - 2 * share)
    way = unit(np.array(missile.pointing) * (1 - share) + way * share)
    there = ((times >= missile.taken) & (times < missile.shot))[:, None]
    side = across(np.broadcast_to(turns[..., 1] if move.bow else turns[..., 0], way.shape), way)
    pose.turn_to(SOCKETS[1], np.stack([side, way, np.cross(side, way)], -1))
    pose.move_to(SOCKETS[1], np.where(there, tail, PUT_AWAY))


def chest_facing(pose: Pose) -> np.ndarray:
    """How far the chest is turned from how it is as the library stands idle, frame by frame."""
    chest = pose.body.at("spine_03")
    return pose.places()[0][:, chest] @ pose.body.posed("idle", np.zeros(1)).places()[0][0, chest].T


def ease_back(pose: Pose, before: Pose, side: str, on: np.ndarray) -> None:
    """Leaves an arm, and what it holds, as far from the library's move as it is `on`."""
    arm = ("clavicle", "upperarm", "lowerarm", "hand", "socket_hand") if side == "r" else ("clavicle", "upperarm", "lowerarm", "hand")
    eased_from(pose, before, [pose.body.at(f"{bone}_{side}") for bone in arm], on)


def eased_from(pose: Pose, other: Pose, places: Iterable[int], share: np.ndarray) -> None:
    """Leaves these bones of a pose only this share of the way from another pose."""
    for place in places:
        start = other.turns[:, place]
        pose.turns[:, place] = start @ share_of(np.swapaxes(start, -1, -2) @ pose.turns[:, place], share)
        pose.moves[:, place] = other.moves[:, place] + (pose.moves[:, place] - other.moves[:, place]) * share[:, None]


def fall(pose: Pose, drop: Drop, times: np.ndarray, blade: bool) -> None:
    """Lets the weapon go from where it is held at that time, faster and faster, until it lies on the ground."""
    turns, spots = pose.place(SOCKETS[0])
    let_go = np.searchsorted(times, drop.at)
    share = np.clip((times - drop.at) / (drop.down - drop.at), 0, 1)
    lying = weapon_turn(unit(np.array(drop.along)), across(np.array(drop.up), unit(np.array(drop.along))), blade)
    start, way = turns[let_go], turns[let_go].T @ lying
    turned = start @ share_of(np.repeat(way[None], len(times), 0), share**1.5)
    moved = spots[let_go] + (np.array(drop.spot) - spots[let_go]) * np.stack([share, share**2, share], -1)
    gone = times >= drop.at
    pose.turn_to(SOCKETS[0], np.where(gone[:, None, None], turned, turns))
    pose.move_to(SOCKETS[0], np.where(gone[:, None], moved, spots))


def standing(right: np.ndarray, along: np.ndarray, foot: float) -> np.ndarray:
    """How far along a weapon from its grip a hand holds it when the weapon's end is on the ground."""
    steep = np.where(np.abs(along[:, 1:2]) < 0.3, 0.3, along[:, 1:2])
    return right[:, 1:2] / steep + foot


def arm_of(body: Body) -> float:
    return float(sum(np.linalg.norm(body.moves[body.at(bone)]) for bone in ("lowerarm_r", "hand_r")))


def put(pose: Pose, socket: str, grip: np.ndarray, along: np.ndarray, up: np.ndarray, blade: bool) -> None:
    """Turns and moves the weapon in its hold, whichever way the hand is turned: its own grip here, pointing there."""
    pose.turn_to(socket, weapon_turn(along, up, blade))
    pose.move_to(socket, grip)


def weapon_turn(along: np.ndarray, up: np.ndarray, blade: bool) -> np.ndarray:
    """What is held points along its socket's second axis; a blade cuts against the first, and a gun's barrel lies against the third."""
    first = up if blade else np.cross(up, along)
    return np.stack([first, along, np.cross(first, along)], -1)
