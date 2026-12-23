"""A hand closed round a grip: in the flesh, or its bones alone."""
from collections.abc import Callable
from dataclasses import dataclass

import numpy as np

from forms import Form, ball, limb

REACH = 0.067
"""From the wrist to the middle of the grip."""
FINGERS = [(0.0290, 0.0100, 0.000), (0.0097, 0.0105, 0.003), (-0.0097, 0.0100, 0.001), (-0.0280, 0.0088, -0.004)]
"""Each finger's place along the grip from its middle, its thickness, and how much further out it lies."""


@dataclass(frozen=True)
class Grasp:
    """Where the parts of a hand lie as it holds a grip."""

    at: Callable[[float, float, float], np.ndarray]
    """A place by how far it is along the grip, past it, and towards the back of the hand."""
    turn: np.ndarray
    fingers: list[np.ndarray]
    """Each finger's knuckles, from the hand to its tip."""
    thumb: np.ndarray


def grasp(wrist: np.ndarray, ahead: np.ndarray, thumb: np.ndarray, left: bool) -> Grasp:
    """How the hand of an arm that runs `ahead` holds a grip that comes out past its thumb going `thumb`."""
    back = np.cross(thumb, ahead) if left else np.cross(ahead, thumb)
    turn = np.stack([thumb, ahead, back], -1).astype(np.float32)
    middle = grip_middle(wrist, ahead)

    def at(along: float, out: float, up: float) -> np.ndarray:
        return middle + turn @ np.array([along, out, up], np.float32)

    fingers = [np.array([at(along, 0.008 + further, 0.0225), at(along, 0.029 + further, 0.0110), at(along * 0.97, 0.0225 + further, -0.0165), at(along * 0.94, -0.002 + further, -0.0235)]) for along, _, further in FINGERS]
    return Grasp(at, turn, fingers, np.array([at(0.028, -0.046, 0.000), at(0.043, -0.022, -0.012), at(0.038, 0.004, -0.029), at(0.022, 0.018, -0.036)]))


def grip_middle(wrist: np.ndarray, ahead: np.ndarray) -> np.ndarray:
    return wrist + REACH * ahead


def fist(wrist: np.ndarray, ahead: np.ndarray, thumb: np.ndarray, bone: str, paint: str, left: bool) -> list[Form]:
    """A fist in the flesh."""
    hand = grasp(wrist, ahead, thumb, left)
    palm = [
        limb([wrist - 0.010 * ahead, hand.at(0, -0.040, 0.012), hand.at(0, -0.004, 0.020)], [(0.027, 0.022), (0.036, 0.019), (0.040, 0.013)], bone, paint, wide=thumb, melt=0.018),
        ball(hand.at(0.020, -0.038, -0.006), (0.021, 0.028, 0.018), bone, paint, hand.turn, melt=0.014),
        ball(hand.at(-0.024, -0.034, -0.004), (0.016, 0.028, 0.016), bone, paint, hand.turn, melt=0.014),
    ]
    fingers = [limb(line, [thick * 1.06, thick, thick * 0.96, thick * 0.86], bone, paint, melt=0.0035) for line, (_, thick, _) in zip(hand.fingers, FINGERS)]
    return [*palm, *fingers, limb(hand.thumb, [0.0145, 0.0125, 0.0112, 0.0088], bone, paint, melt=0.006)]


def bony_fist(wrist: np.ndarray, ahead: np.ndarray, thumb: np.ndarray, bone: str, paint: str, left: bool) -> list[Form]:
    """A fist of bones: the wrist's small ones, one through the palm to each finger, and the fingers'."""
    hand = grasp(wrist, ahead, thumb, left)
    small = [ball(hand.at(along, out, 0.010), 0.0105, bone, paint, melt=0.004) for out in (-0.060, -0.048) for along in (-0.013, 0.003, 0.018)]
    palm = [knuckled(np.array([hand.at(line_at * 0.65, -0.043, 0.012), line[0]]), 0.0042, 0.0072, bone, paint) for line, (line_at, _, _) in zip(hand.fingers, FINGERS)]
    fingers = [knuckled(line, 0.0040, 0.0070, bone, paint) for line in hand.fingers]
    return [*small, *(form for forms in (*palm, *fingers, knuckled(hand.thumb, 0.0046, 0.0076, bone, paint)) for form in forms)]


def knuckled(line: np.ndarray, shaft: float, joint: float, bone: str, paint: str) -> list[Form]:
    """Bones end to end along a line, thicker where they meet."""
    return [limb([start, start + 0.3 * (end - start), start + 0.7 * (end - start), end], [joint, shaft, shaft, joint], bone, paint, rounds=2) for start, end in zip(line[:-1], line[1:])]
