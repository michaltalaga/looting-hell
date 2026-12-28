"""Houses of any shape that fighters go into, each built from a plan: its walls, those between its rooms among them, what is let into them, and what stands inside.

One plan gives both halves of the model and what the game's rules know of the house, so the two can't differ: `record.py` writes the latter into the house's content."""
from collections.abc import Sequence
from dataclasses import dataclass
from typing import NamedTuple

import numpy as np

from part import Part, all_moved, panel, turned
from timber import beam
from wallwork import CUT, DOOR, FOOT, HEAD, LINTEL, SILL, THICK, WINDOW, Wall, between, doorway, infill, square, timber, window

Spot = tuple[float, float]
"""A place on the ground: how far to the house's right and to its back from its middle, in metres."""
POST = 0.24
STUDS_APART = 1.15
"""The furthest apart that the posts in a stretch of wall stand, in metres."""
PLANK = 0.30
FLOOR = 0.015
"""How high over the ground a floor lies: as far as two faces must be apart not to flicker, and under all that the game draws on the ground, such as blood."""


class Opening(NamedTuple):
    """A door or a window in a wall, its middle so far to the right of the wall's, as that is looked at from outside."""

    kind: str
    at: float = 0.0

    @property
    def edges(self) -> tuple[float, float]:
        half = (DOOR if self.kind == "door" else WINDOW) / 2
        return self.at - half, self.at + half


class Side(NamedTuple):
    """A wall between two corners, the one at its left first as it is looked at from outside: so the outer ones go round the house against the clock, seen from above."""

    start: Spot
    end: Spot
    openings: tuple[Opening, ...] = ()

    @property
    def wall(self) -> Wall:
        start, end = np.array(self.start, np.float32), np.array(self.end, np.float32)
        half = float(np.linalg.norm(end - start)) / 2
        x, y = (end - start) / (2 * half)
        return Wall((float(y), float(-x), 0.0), np.array((*(start + end) / 2, 0), np.float32), half)

    def edges(self, kind: str) -> tuple[Spot, ...]:
        return tuple(opening.edges for opening in self.openings if opening.kind == kind)


class Standing(NamedTuple):
    """Something in a house that is in people's way: what it is made of, looking to the front from the middle of the ground it takes, then where it is and how far round it is turned, in degrees against the clock."""

    parts: Sequence[Part]
    size: tuple[float, float, float]
    """Its width, depth and height."""
    at: Spot
    turn: float = 0.0


@dataclass(frozen=True)
class Plan:
    outer: tuple[Side, ...]
    rooms: tuple[tuple[Spot, ...], ...]
    """The corners of its rooms, against the clock, none of them bent inward. Together they are all of its floor."""
    inner: tuple[Side, ...] = ()
    standing: tuple[Standing, ...] = ()

    @property
    def sides(self) -> tuple[Side, ...]:
        return self.outer + self.inner


def rules_of(plan: Plan) -> dict[str, object]:
    """What the game's rules know of the house: its walls, the corners of its floor and what stands on it. Seen from its front, to its right and toward its front."""

    def lying(at: np.ndarray, width: float, depth: float, turn: float) -> dict[str, float]:
        return {"width": near(width), "depth": near(depth), "right": near(at[0]), "front": near(-at[1]), "turn": near(turn)}

    walls = []
    for side in plan.sides:
        wall = side.wall
        turn = float(np.degrees(np.arctan2(-wall.out[0], -wall.out[1])))
        openings = sorted((*opening.edges, opening.kind) for opening in side.openings)
        stretches = [("wall", *stretch) for stretch in between(*[(left, right) for left, right, _ in openings], half=wall.half + THICK / 2)]
        for kind, left, right in [(kind, left, right) for left, right, kind in openings] + stretches:
            walls.append({"kind": kind, **lying(wall.foot + wall.axes @ ((left + right) / 2, 0, 0), right - left, THICK, turn)})
    furniture = [{**lying(np.array(at), width, depth, -turn), "height": near(height)} for _, (width, depth, height), at, turn in plan.standing]
    return {"outline": [{"right": near(x), "front": near(-y)} for (x, y), _, _ in plan.outer], "walls": walls, **({"furniture": furniture} if furniture else {})}


def near(number: float) -> float:
    """To the millimetre, as the content has it."""
    return round(float(number), 3) + 0.0


def lower_half(plan: Plan, seed: int) -> list[Part]:
    """Walls to a man's chest on a foot of stone, those between rooms of timber alone, and what stands in the rooms."""
    parts = posts(plan, 0.0, CUT + 0.02, seed)
    for number, side in enumerate(plan.sides):
        wall, own, doors, windows = side.wall, seed + 100 * (number + 1), side.edges("door"), side.edges("window")
        foot = FOOT if side in plan.outer else 0.0
        openings = sorted((*doors, *windows))
        if foot:
            parts += [infill(wall, square(left, right, -0.05, foot), own + index, "masonry", THICK + 0.10) for index, (left, right) in enumerate(between(*sorted(doors), half=wall.half + 0.05))]
        stretches = between(*openings, half=wall.half)
        parts += [infill(wall, square(left, right, foot, CUT), own + 10 + index) for index, (left, right) in enumerate(stretches)]
        parts += [infill(wall, square(left, right, foot, SILL), own + 20) for left, right in windows]
        parts += [timber(wall, (left, foot + 0.05), (right, foot + 0.05), 0.14, own + 22 + index) for index, (left, right) in enumerate(between(*sorted(doors), half=wall.half))]
        parts += [timber(wall, (left, CUT - 0.05), (right, CUT - 0.05), 0.12, own + 26 + index) for index, (left, right) in enumerate(stretches)]
        parts += studs(wall, stretches, foot, CUT - 0.08, own + 30)
        parts += [part for index, door in enumerate(doors) for part in doorway(wall, own + 50 + index * 6, sum(door) / 2)]
        parts += [part for index, (left, right) in enumerate(windows) for part in window(wall, left, right, own + 70 + index * 8)]
    return parts + [part for thing in plan.standing for part in all_moved(thing.parts, (*thing.at, 0), turned((0, 0, thing.turn)))]


def upper_half(plan: Plan, top: float, seed: int) -> list[Part]:
    """The rest of the walls, up to this high, over the same doorways and windows."""
    parts = posts(plan, CUT, top, seed)
    for number, side in enumerate(plan.sides):
        wall, own, doors, windows = side.wall, seed + 100 * (number + 1), side.edges("door"), side.edges("window")
        stretches = between(*sorted((*doors, *windows)), half=wall.half)
        parts += [infill(wall, square(left, right, CUT, top), own + index) for index, (left, right) in enumerate(stretches)]
        parts += [infill(wall, square(left, right, HEAD + 0.04, top), own + 10) for left, right in windows]
        parts += [infill(wall, square(left, right, LINTEL + 0.16, top), own + 11) for left, right in doors if top > LINTEL + 0.16]
        parts += [timber(wall, (-wall.half, top - 0.05), (wall.half, top - 0.05), 0.18, own + 12, cuts=2)]
        parts += studs(wall, stretches, CUT, top - 0.10, own + 30)
    return parts


def corners(plan: Plan) -> list[Spot]:
    """Where walls end, each place once."""
    return list(dict.fromkeys(spot for side in plan.sides for spot in (side.start, side.end)))


def posts(plan: Plan, low: float, high: float, seed: int) -> list[Part]:
    """A post in every corner, square to one of the walls there."""
    outs = {spot: side.wall.out for side in reversed(plan.sides) for spot in (side.start, side.end)}
    return [beam((*spot, low), (*spot, high), POST, POST, "dark_wood", seed + index, outs[spot], cuts=1) for index, spot in enumerate(corners(plan))]


def studs(wall: Wall, stretches: Sequence[tuple[float, float]], low: float, high: float, seed: int) -> list[Part]:
    """Posts within the longer stretches of a wall, evenly between their ends."""
    places = [left + (right - left) * share / count for left, right in stretches for count in [int(np.ceil((right - left) / STUDS_APART))] for share in range(1, count)]
    return [timber(wall, (x, low), (x, high), 0.15, seed + index) for index, x in enumerate(places)]


def planks(room: Sequence[Spot], along: float, seed: int, paint: str = "wood", top: float = FLOOR) -> list[Part]:
    """A floor of boards in a room, lying this way, in degrees, so that the game need not know its shape to draw it; the ground shows between them."""
    turn = turned((0, 0, along))
    inside = np.array([(*spot, 0) for spot in room], np.float32) @ turn
    rng, made = np.random.default_rng(seed), []
    low, high = inside[:, 1].min(), inside[:, 1].max()
    count = int(np.ceil((high - low) / PLANK))
    for index in range(count):
        start = low + (high - low) * index / count
        outline = cut_to(cut_to([tuple(spot[:2]) for spot in inside], start + 0.006, 1), start + (high - low) / count - 0.006, -1)
        if len(outline) >= 3:
            made.append(panel(outline, 0.03, paint, turn @ (0, 0, top - 0.015 - rng.uniform(0, 0.003)), turn, seed + index))
    return made


def cut_to(outline: Sequence[Spot], line: float, side: int) -> list[Spot]:
    """What of a piece of ground lies over this line across it, or under it where `side` is less than none."""
    kept = []
    for one, other in zip(outline, (*outline[1:], outline[0])):
        first, second = (one[1] - line) * side, (other[1] - line) * side
        if first >= 0:
            kept.append(one)
        if first * second < 0:
            share = first / (first - second)
            kept.append((one[0] + (other[0] - one[0]) * share, line))
    return kept


def wider(outline: Sequence[Spot], by: float) -> list[Spot]:
    """The corners of an outline moved out by so much, so that its sides lie that far outside, as a roof's eaves do beyond the walls."""
    moved = []
    for before, corner, after in zip((outline[-1], *outline[:-1]), outline, (*outline[1:], outline[0])):
        ways = [np.array(far, np.float64) - near_ for near_, far in ((before, corner), (corner, after))]
        outs = [np.array((way[1], -way[0])) / np.linalg.norm(way) for way in ways]
        across = outs[0] + outs[1]
        moved.append(tuple(float(value) for value in np.array(corner) + across * by * 2 / (across @ across)))
    return moved
