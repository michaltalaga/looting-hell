"""What is beaten on an anvil: a piece of iron laid on its face, held by one end with tongs.

Each is made about the spot the hammer comes down on, on the anvil's face, and seen from its front by whoever beats it: the ends of the tongs are where `pipeline/handling/smithy.py` has their left hand.
"""
from collections.abc import Callable

import numpy as np

from part import Part, Prop, panel, pole

HAND = np.array((-0.27, -0.35, 0.15))
"""Where the hand is that holds the tongs."""
GRIPPED = np.array((-0.085, -0.110, 0.012))
"""Where they hold the piece by its end."""
AWAY = np.append((GRIPPED - HAND)[:2] / np.linalg.norm((GRIPPED - HAND)[:2]), 0.0)
"""The way they point, level."""
ACROSS = np.array((-AWAY[1], AWAY[0], 0.0))
LAID = np.stack([AWAY, ACROSS, (0, 0, 1)], -1).astype(np.float32)
"""How a flat piece lies: its own x away from the tongs."""


def spot(away: float, across: float, up: float) -> tuple[float, float, float]:
    """A place on the anvil, this far on from where the hammer comes down and to the left of there."""
    return tuple((away * AWAY + across * ACROSS + (0, 0, up)).tolist())


def flat(outline: list[tuple[float, float]], thick: float, paint: str, seed: int) -> Part:
    """A piece cut to an outline, lying on the anvil's face."""
    return panel(outline, thick, paint, (0, 0, thick / 2), LAID, seed, 0.003)


def tongs(seed: int) -> list[Part]:
    """Two iron arms that cross at a rivet, their jaws shut on the piece."""
    line = GRIPPED - HAND
    past, rivet = HAND - 0.35 * line, HAND + 0.68 * line
    arms = [pole([tuple(past + side * 0.026 * ACROSS), tuple(rivet), tuple(GRIPPED - side * 0.020 * ACROSS), tuple(GRIPPED + 0.045 * AWAY - side * 0.010 * ACROSS)], [0.0085, 0.0115, 0.0110, 0.0080], "iron", 5, seed=seed + side) for side in (-1, 1)]
    return [*arms, pole([tuple(rivet - (0, 0, 0.020)), tuple(rivet + (0, 0, 0.022))], [0.015, 0.012], "iron", 6, seed=seed + 3)]


def horseshoe(paint: str) -> list[Part]:
    """Its toe in the tongs, its heels away from them."""
    turns = np.linspace(-0.84 * np.pi, 0.84 * np.pi, 13)
    rim, hollow = ([(0.005 - long * np.cos(turn), -wide * np.sign(np.sin(turn)) * abs(np.sin(turn)) ** 0.8) for turn in turns] for long, wide in ((0.115, 0.086), (0.076, 0.048)))
    return [flat([rim[index], rim[index + 1], hollow[index + 1], hollow[index]], 0.020, paint, 5) for index in range(len(turns) - 1)]


def sword(paint: str) -> list[Part]:
    """A broad blade, its bare tang in the tongs."""
    return [flat([(-0.18, -0.013), (-0.05, -0.013), (-0.05, -0.034), (0.40, -0.027), (0.52, 0.0), (0.40, 0.027), (-0.05, 0.034), (-0.05, 0.013), (-0.18, 0.013)], 0.018, paint, 5)]


def cleaver(paint: str) -> list[Part]:
    return [flat([(-0.18, -0.014), (-0.05, -0.016), (-0.05, -0.075), (0.15, -0.085), (0.18, 0.030), (-0.05, 0.040), (-0.18, 0.014)], 0.018, paint, 5)]


def halberd(paint: str) -> list[Part]:
    """A halberd's head: a spike ahead, an axe to one side and a hook to the other, no pole in it yet."""
    return [flat(outline, 0.020, paint, 5 + index) for index, outline in enumerate((
        [(-0.17, -0.020), (0.12, -0.020), (0.36, 0.0), (0.12, 0.020), (-0.17, 0.020)],
        [(-0.05, -0.020), (-0.10, -0.125), (0.0, -0.140), (0.12, -0.120), (0.07, -0.020)],
        [(0.05, 0.020), (0.045, 0.075), (-0.055, 0.125), (-0.015, 0.060), (-0.02, 0.020)],
    ))]


def shackle(paint: str) -> list[Part]:
    """A shackle and the first links of its chain, which hang off the anvil."""
    ring = lambda middle, radius, thick, seed: pole([spot(middle[0] + radius * np.cos(turn), middle[1] + radius * np.sin(turn), thick) for turn in np.linspace(0, 2 * np.pi, 11)], [thick] * 11, paint, 5, seed=seed, ends=(False, False))
    return [ring((-0.035, 0.0), 0.068, 0.014, 5), ring((0.072, 0.0), 0.034, 0.010, 6), ring((0.128, 0.012), 0.034, 0.010, 7), ring((0.182, -0.004), 0.034, 0.010, 8)]


PIECES: dict[str, Callable[[str], list[Part]]] = {"horseshoe": horseshoe, "sword": sword, "cleaver": cleaver, "halberd": halberd, "shackle": shackle}


def on_the_anvil(piece: str, paint: str) -> Callable[[], Prop]:
    return lambda: Prop(PIECES[piece](paint) + tongs(20), 128, mud=0.0, moss=0.0, shade_reach=0.06, keeps_middle=True)


HOT = {f"hot-{piece}": on_the_anvil(piece, "hot_iron") for piece in PIECES}
"""Straight from a fire, for an anvil that has one beside it."""
COLD = {f"cold-{piece}": on_the_anvil(piece, "bright_iron") for piece in ("sword", "cleaver", "shackle")}
"""Mended where there is no fire."""
