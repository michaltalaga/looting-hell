"""Tents: cloth hung over poles and pegged down, patched and sagging, open at the front (-y)."""
import numpy as np

from part import Part, pole, sheet
from remains import rag, rope
from timber import beam

SAG = 0.07
"""How far a tent's roof sinks between its ridge and its eaves, as a share of its length."""


def cloth_between(top: np.ndarray, foot: np.ndarray, paint: str, seed: int, rows: int = 4, sag: float = SAG, tears: float = 0.0) -> Part:
    """Cloth from one line of places to another, sinking between them; `tears` is how far its foot is torn up."""
    rng = np.random.default_rng(seed)
    top, foot = np.asarray(top, np.float32), np.asarray(foot, np.float32)
    columns = len(top)
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(foot, axis=0), axis=1))])
    surface, flat = np.zeros((rows + 1, columns, 3), np.float32), np.zeros((rows + 1, columns, 3), np.float32)
    short = rng.uniform(0, tears, columns)
    for row, column in np.ndindex(rows + 1, columns):
        down = row / rows
        long = float(np.linalg.norm(foot[column] - top[column]))
        between = 0.5 - 0.5 * np.cos(2 * np.pi * column / max(columns - 1, 1) * 2)
        dip = 4 * down * (1 - down) * sag * long * (0.6 + 0.4 * between)
        surface[row, column] = top[column] + (foot[column] - top[column]) * down * (1 - short[column] * (row == rows)) - np.array((0, 0, dip))
        flat[row, column] = (down * long, along[column], 0)
    return sheet(surface, flat, paint, seed=seed)


def ridge_tent(at: tuple[float, float], half: float, deep: float, eave: float, ridge: float, paint: str, seed: int, open_front: bool = True, pegged: bool = True) -> list[Part]:
    """A tent whose ridge runs from front to back: `half` its width, `deep` half its depth; its front flaps are tied back when it is open."""
    x, y = at
    columns = 8
    ys = np.linspace(y - deep, y + deep, columns)
    dips = 0.10 * (0.5 - 0.5 * np.cos(np.linspace(0, 2 * np.pi, columns)))
    top = np.stack([np.full(columns, x), ys, ridge - dips], -1)
    parts = []
    for side in (-1, 1):
        edge = np.stack([np.full(columns, x + side * half), ys, np.full(columns, eave) - 0.5 * dips], -1)
        foot = np.stack([np.full(columns, x + side * half * 1.06), ys, np.zeros(columns)], -1)
        parts += [cloth_between(top, edge, paint, seed + side), cloth_between(edge, foot, paint, seed + 4 + side, 2, 0.0, 0.12)]
        # A scalloped border along the eave.
        parts.append(rag(((x + side * (half + 0.02), y - deep, eave + 0.02), (x + side * (half + 0.02), y + deep, eave + 0.02)), 0.22, "red_cloth", seed + 8 + side, 9, 1, 0.03, ragged=0.6, fold=0.02, out=(side, 0, 0)))
        if pegged:
            for index, row in enumerate((0, columns // 2, columns - 1)):
                peg = (x + side * (half + 0.85), float(ys[row]) + 0.1, 0.0)
                parts += [rope([edge[row], peg], 0.012, 1, seed + 20 + index + 5 * side, sides=3), pole([(peg[0], peg[1], 0.16), (peg[0] - side * 0.05, peg[1], -0.05)], [0.028, 0.015], "dark_wood", 4, seed=seed + 30 + index)]
        gable = np.array([(x, y + deep, ridge), (x, y + deep, ridge), (x, y + deep, ridge)], np.float32)
        parts.append(cloth_between(gable, [(x, y + deep, 0), (x + side * half * 0.5, y + deep + 0.03, 0), (x + side * half * 1.04, y + deep, 0)], paint, seed + 12 + side, 3, 0.0))
        reach = 0.45 if open_front else 0.02
        front = [(x + side * half * 1.04, y - deep, 0), (x + side * half * (0.55 + 0.4 * reach), y - deep - 0.16 * reach, 0), (x + side * half * (reach * 1.35), y - deep - 0.32 * reach, 0.02)]
        parts.append(cloth_between(gable - (0, 2 * deep, 0), front, paint, seed + 16 + side, 4, 0.0, 0.06))
    parts += [beam((x, y + end * (deep - 0.05), 0), (x, y + end * (deep - 0.05), ridge + 0.28), 0.10, 0.10, "dark_wood", seed + 40 + end, cuts=2, bend=0.015, ends=("sawn", "sharp")) for end in (-1, 1)]
    parts.append(beam((x, y - deep - 0.10, ridge - 0.03), (x, y + deep + 0.10, ridge - 0.03), 0.09, 0.09, "dark_wood", seed + 43, (0, 0, 1), cuts=2))
    return parts


def pavilion(at: tuple[float, float], radius: float, wall: float, top: float, paint: str, seed: int, sides: int = 14, door: float = 0.42) -> list[Part]:
    """A captain's round tent: a wall of cloth, a peaked roof, and a door towards -y held open."""
    x, y = at
    turns = np.linspace(-np.pi / 2, 1.5 * np.pi, sides + 1)
    ring = np.stack([x + radius * np.cos(turns), y + radius * np.sin(turns), np.full(sides + 1, wall)], -1)
    peak = np.stack([x + 0.10 * np.cos(turns), y + 0.10 * np.sin(turns), np.full(sides + 1, top)], -1)
    parts = [cloth_between(peak, ring, paint, seed, 5, 0.05)]
    way_in = np.linspace(-np.pi / 2 + door, 1.5 * np.pi - door, sides + 1)
    upper = np.stack([x + radius * 0.97 * np.cos(way_in), y + radius * 0.97 * np.sin(way_in), np.full(sides + 1, wall + 0.02)], -1)
    lower = np.stack([x + radius * 1.05 * np.cos(way_in), y + radius * 1.05 * np.sin(way_in), np.zeros(sides + 1)], -1)
    parts.append(cloth_between(upper, lower, paint, seed + 1, 3, 0.0, 0.08))
    for index, (one, other) in enumerate(zip(turns[:-1], turns[1:])):
        out = (np.cos((one + other) / 2), np.sin((one + other) / 2), 0)
        parts.append(rag(((x + radius * 1.02 * np.cos(one), y + radius * 1.02 * np.sin(one), wall + 0.05), (x + radius * 1.02 * np.cos(other), y + radius * 1.02 * np.sin(other), wall + 0.05)), 0.30, "red_cloth", seed + 10 + index, 2, 1, 0.0, ragged=0.5, fold=0.0, out=out))
    parts += [pole([(x, y, 0), (x, y, top + 0.55)], [0.07, 0.04], "dark_wood", 6, seed=seed + 40), *pennant((x, y, top + 0.55), 1.1, seed + 41)]
    return parts


def pennant(at: tuple[float, float, float], long: float, seed: int, paint: str = "red_cloth") -> list[Part]:
    """A torn swallow-tailed flag flying to the right."""
    x, y, z = at
    return [rag(((x, y, z), (x + long, y - 0.12, z - 0.12)), 0.42, paint, seed, 12, 4, 0.04, (0.10, 0, 0.0), 0.75, 0.015, streams=True)]


def banner(at: tuple[float, float], high: float, wide: float, drop: float, paint: str, seed: int) -> list[Part]:
    """A band's colours on a tall pole, hung from a crossbar."""
    x, y = at
    return [
        pole([(x, y, 0), (x + 0.04, y, high)], [0.06, 0.04], "dark_wood", 6, 2, seed, rough=0.05),
        pole([(x + 0.04, y, high), (x + 0.04, y, high + 0.45)], [0.055, 0.004], "iron", 4, seed=seed + 1),
        pole([(x - wide / 2 - 0.08, y - 0.07, high - 0.12), (x + wide / 2 + 0.12, y - 0.07, high - 0.14)], [0.032, 0.032], "dark_wood", 5, seed=seed + 2),
        rag(((x - wide / 2, y - 0.10, high - 0.15), (x + wide / 2, y - 0.10, high - 0.16)), drop, paint, seed + 3, 6, 6, 0.02, (0.10, -0.12, 0), 0.40, 0.06),
    ]
