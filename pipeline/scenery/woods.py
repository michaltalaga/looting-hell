"""What grows, or did: dead trees, a hanging oak, pines, thorns, a stump and rocks."""
import numpy as np

import remains
from part import Part, Prop, Stain, pole

BARE = "bark"


def grown(start: np.ndarray, way: np.ndarray, long: float, thick: float, rng: np.random.Generator, depth: int, seed: int, paint: str = BARE, bow: float = 0.28, reach: float = 0.62, sides: int = 6, forks: tuple[int, int] = (2, 3), droop: float = 0.0) -> list[Part]:
    """A branch, twisted as if in pain, and what grows out of it, down to twigs ending in points. `bow` is how much it turns from joint to joint, `reach` how long each fork is beside what it grows from, `droop` how much its ends hang."""
    steps = 4 if depth > 1 else 3
    line, heading = [start], way / np.linalg.norm(way)
    for _ in range(steps):
        heading = heading + rng.normal(0, bow, 3) + (0, 0, 0.10 - droop)
        heading /= np.linalg.norm(heading)
        line.append(line[-1] + heading * long / steps)
    last = 0.0 if depth == 0 else 0.52
    thickness = [thick * (1 + (last - 1) * share) for share in np.linspace(0, 1, steps + 1)]
    made = [pole(line, thickness, paint, max(sides, 3), 2 if depth > 1 else 1, seed, rough=0.13, ends=(False, False))]
    if depth == 0:
        return made
    count = rng.integers(forks[0], forks[1] + 1)
    turn = rng.uniform(0, 6.28)
    for index in range(count):
        joint = steps if index == 0 else int(rng.integers(max(steps // 2, 1), steps + 1))
        ahead = line[joint] - line[joint - 1]
        ahead /= np.linalg.norm(ahead)
        side = np.cross(ahead, (0.3, 0.2, 1.0))
        side /= np.linalg.norm(side)
        up = np.cross(side, ahead)
        angle = turn + 6.28 * index / count + rng.uniform(-0.5, 0.5)
        spread = rng.uniform(0.55, 1.05)
        onward = ahead * np.cos(spread) + (side * np.cos(angle) + up * np.sin(angle)) * np.sin(spread)
        made += grown(line[joint], onward, long * reach * rng.uniform(0.8, 1.2), thickness[joint] * rng.uniform(0.62, 0.85), rng, depth - 1, seed * 5 + index + 1, paint, bow, reach, sides - 1, forks, droop)
    return made


def roots(rng: np.random.Generator, count: int, thick: float, reach: float, seed: int, paint: str = BARE, high: float = 0.35) -> list[Part]:
    """Roots clawing over the ground from a trunk at the middle."""
    made = []
    for index in range(count):
        angle = 6.28 * index / count + rng.uniform(-0.35, 0.35)
        out, side = np.array((np.cos(angle), np.sin(angle), 0)), np.array((-np.sin(angle), np.cos(angle), 0))
        long, wander = reach * rng.uniform(0.7, 1.15), rng.uniform(-0.3, 0.3, 2) * reach
        line = [out * thick * 0.35 + (0, 0, high), out * long * 0.35 + (0, 0, high * 0.42), out * long * 0.7 + side * wander[0] + (0, 0, 0.05), out * long + side * wander[1] + (0, 0, -0.08)]
        made.append(pole(line, [thick * 0.55, thick * 0.42, thick * 0.26, thick * 0.08], paint, 5, 2, seed + index, rough=0.15, ends=(False, False)))
    return made


def dead_tree() -> Prop:
    """A dead tree grown like a hand clawing out of the ground, a noose left on it and skulls at its foot."""
    rng = np.random.default_rng(12)
    trunk = [(0, 0, -0.1), (0.05, 0.02, 0.45), (-0.10, 0.06, 1.15), (0.08, -0.05, 1.85), (0.02, 0.02, 2.45)]
    parts = [pole(trunk, [0.40, 0.27, 0.22, 0.20, 0.17], BARE, 9, 3, 1, rough=0.14, ends=(False, False))]
    parts += roots(rng, 6, 0.30, 1.05, 20)
    limbs = (((0.0, 0.02, 2.40), (-0.35, 0.10, 1.0), 1.35, 0.15), ((0.05, 0.0, 2.35), (0.65, -0.25, 0.85), 1.30, 0.14), ((-0.05, 0.03, 1.55), (-1.0, -0.35, 0.55), 1.15, 0.115), ((0.05, -0.02, 1.85), (0.95, 0.55, 0.45), 1.05, 0.105), ((0.0, 0.05, 2.1), (-0.1, 1.0, 0.6), 1.0, 0.10))
    for index, (start, way, long, thick) in enumerate(limbs):
        parts += grown(np.array(start), np.array(way), long, thick, rng, 2, 40 + index * 31)
    parts += noose((-0.72, -0.30, 2.05), 0.75, 90)
    parts += [remains.skull((0.52, -0.40, 0.12), 0.26, (10, 0, 30)), remains.skull((0.30, -0.62, 0.10), 0.24, (-16, 25, -20), jaw=False, seed=3)]
    return Prop(parts, 1024, mud=0.35, moss=0.5, shade_reach=0.5, stains=(Stain("soot", (0.1, 0, 2.6), (0.5, 0.5, 0.7)),))


def noose(at: tuple[float, float, float], drop: float, seed: int) -> list[Part]:
    """A hangman's noose on a branch."""
    x, y, z = at
    ring = [(x + 0.11 * np.sin(turn), y, z - drop - 0.17 - 0.16 * np.cos(turn) * -1) for turn in np.linspace(np.pi, 3 * np.pi, 9)]
    return [remains.rope([(x, y, z + 0.05), (x + 0.02, y, z - drop * 0.5), (x, y, z - drop)], 0.016, 1, seed), remains.lashing((x, y, z - drop + 0.06), (0, 0, 1), 0.030, 0.16, seed + 1, 5), remains.rope(ring, 0.016, 1, seed + 2)]
