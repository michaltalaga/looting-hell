"""A tail on a rig that has none: its bones, and how it swings in every move. It is pulled toward how it hangs at rest, the
less the nearer its tip, so that it lags behind the hips, swings past and sways by itself."""
from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np
from moves import place_above, sampled, trs
from skeleton import Skeleton, turn_of

from rig import UPRIGHT, Finish, Keys

STEPS_A_SECOND = 30
ROUNDS = 3
"""How often a move that repeats is gone through before its tail is kept, so that its end meets its start."""
OVER_GROUND = 0.03
"""How near the ground the tail's middle line may come, in metres."""


@dataclass(frozen=True)
class Tail:
    line: Sequence[tuple[float, float, float]]
    """Where its bones start and the last one ends as it hangs at rest, along Blender's axes."""
    parent: str
    stiff: float = 90.0
    """How strongly its root is pulled back to rest, a second a second."""
    loose: float = 0.55
    """How much weaker that pull is at its tip, as a share."""
    drag: float = 9.0
    """How soon it stops swinging, a second."""
    sway: float = 0.16
    """How far it sways aside by itself, in radians a bone."""
    weight: float = 150.0
    """How strongly it is drawn to the ground once nothing holds it up any more, a second a second."""

    @property
    def names(self) -> list[str]:
        return [f"tail_{number}" for number in range(1, len(self.line))]

    def grown(self, skeleton: Skeleton) -> Skeleton:
        """The bones with the tail's added, each along its piece of the line."""
        line = np.array(self.line) @ UPRIGHT
        above = self.parent
        for name, start, end in zip(self.names, line, line[1:]):
            skeleton = skeleton.with_bone(name, above, placed_along(start, end - start))
            above = name
        return skeleton

    def swinging(self, once: Sequence[str], limp: Sequence[str] = ()) -> Finish:
        """Adds the tail's turns to a move; `once` names the moves that don't repeat, and `limp` those at whose end it has gone limp."""

        def finish(name: str, keys: Keys, skeleton: Skeleton) -> Keys:
            return keys | self.turns(keys, skeleton, name not in once, name in limp)

        return finish

    def turns(self, keys: Keys, skeleton: Skeleton, repeats: bool, limp: bool) -> Keys:
        long = max(times[-1] for times, _ in keys.values())
        times = np.linspace(0, long, max(round(long * STEPS_A_SECOND), 2) + 1)
        parent = next(at for at, node in enumerate(skeleton.nodes) if node["name"] == self.parent)
        holder = np.array([place_above(posed := pose(skeleton.nodes, keys, time), parent) @ trs(posed[parent]) for time in times])
        rest = [skeleton.place_of(skeleton.names.index(name)) for name in (self.parent, *self.names)]
        ways = np.diff(np.array(self.line) @ UPRIGHT, axis=0)
        lengths = np.linalg.norm(ways, axis=-1)
        own = (ways / lengths[:, None]) @ rest[0][:3, :3]
        sides = holder[:, :3, :3] @ rest[0][0, :3]
        root = np.linalg.inv(rest[0]) @ rest[1][:, 3]
        found = self.swung(holder, own, root, lengths, sides, times, repeats, limp)
        axes = [holder[:, :3, :3]]
        made = {}
        for number, name in enumerate(self.names):
            axes.append(np.array([axes_of(way, side) for way, side in zip(found[:, number], sides)]))
            turns = np.array([turn_of(np.linalg.inv(one) @ other) for one, other in zip(axes[-2], axes[-1])])
            made[(name, "rotation")] = (times, continuous(turns))
        return made

    def swung(self, holder: np.ndarray, own: np.ndarray, root: np.ndarray, lengths: np.ndarray, sides: np.ndarray, times: np.ndarray, repeats: bool, limp: bool) -> np.ndarray:
        """Which way each of its bones points at each time."""
        step, count = times[1], len(own)
        pull = self.stiff * (1 - self.loose * np.arange(count) / max(count - 1, 1))[:, None]
        now, speed = own @ holder[0, :3, :3].T, np.zeros((count, 3))
        kept = np.zeros((len(times), count, 3))
        for lap in range(ROUNDS if repeats else 1):
            for frame, held in enumerate(holder):
                beat = 2 * np.pi * times[frame] / times[-1] if repeats else 0
                wanted = own @ held[:3, :3].T + self.sway * np.sin(beat - 0.7 * np.arange(count))[:, None] * sides[frame]
                falls = np.array((0, -self.weight * times[frame] / times[-1] if limp else 0, 0))
                speed += step * (pull * (wanted - now) - self.drag * speed + falls)
                now = now + step * speed
                now /= np.linalg.norm(now, axis=-1, keepdims=True)
                now = off_ground(now, (held @ root)[1], lengths)
                kept[frame] = now
        if repeats:
            # What still differs after so many rounds is shared out over the last one.
            share = np.linspace(0, 1, len(times))[:, None, None]
            kept = kept + share * (kept[0] - kept[-1])
            kept /= np.linalg.norm(kept, axis=-1, keepdims=True)
        return kept


def off_ground(ways: np.ndarray, high: float, lengths: np.ndarray) -> np.ndarray:
    """The bones' ways raised where they would run into the ground."""
    ways = ways.copy()
    for way, long in zip(ways, lengths):
        least = np.clip((OVER_GROUND - high) / long, -1, 0.9)
        if way[1] < least:
            level = np.array((way[0], 0, way[2]))
            way[:] = level / max(np.linalg.norm(level), 1e-6) * np.sqrt(1 - least**2) + (0, least, 0)
        high += long * way[1]
    return ways


def placed_along(start: np.ndarray, way: np.ndarray) -> np.ndarray:
    """A bone's place from where it starts and the way it runs, its own x to the figure's left."""
    place = np.eye(4)
    place[:3, :3], place[:3, 3] = axes_of(way, np.array((1.0, 0, 0))), start
    return place


def axes_of(way: np.ndarray, side: np.ndarray) -> np.ndarray:
    """Axes whose y runs this way and whose x is as near as can be to a side."""
    along = way / np.linalg.norm(way)
    across = side - along * (side @ along)
    across /= np.linalg.norm(across)
    return np.stack([across, along, np.cross(across, along)], -1)


def pose(nodes: list[dict], keys: Keys, time: float) -> list[dict]:
    """The nodes as a move has them at a time."""
    return [node | {path: sampled(*keys[(node["name"], path)], np.array([time]))[0].tolist() for path in ("rotation", "translation") if (node["name"], path) in keys} for node in nodes]


def continuous(turns: np.ndarray) -> np.ndarray:
    """Quaternions with their signs chosen so that each is near the last."""
    turns = turns.copy()
    for one, other in zip(turns, turns[1:]):
        if one @ other < 0:
            other *= -1
    return turns
