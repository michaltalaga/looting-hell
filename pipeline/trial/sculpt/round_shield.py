"""A round shield: boards painted red and bare by quarters, bound in steel, with a boss in the middle and a strap behind for the hand."""
import numpy as np

from forms import Form, ball, facing, limb
from noise import cloudy, strands
from paint import Coat, Paint, Spots, mix, rgb, rise

SIZE = 0.262
"""From its middle to its rim, in metres."""
BOWL = 0.55
"""How fast it falls back from its middle: this times the way out squared, in metres."""
BOARD = 0.066
"""How wide each board is."""
SLANT = np.array([[0.94, -0.34], [0.34, 0.94]], np.float32)
"""How its boards and quarters lie, turned from upright."""
WOOD, WOOD_DARK = rgb("#b58a55"), rgb("#6b4a2a")
RED, RED_DARK = rgb("#a5281f"), rgb("#6d1712")


def round_shield(middle: np.ndarray, way: np.ndarray, grip: np.ndarray, bone: str) -> list[Form]:
    """The shield at `middle`, its front turned `way`, held by the hand whose grip is at `grip`."""
    turn = facing(way)

    def out_and_up(points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """How far each point is from the shield's middle line, and in front of its bowl."""
        own = (points - middle) @ turn
        out = np.hypot(own[:, 0], own[:, 2])
        return out, own[:, 1] + BOWL * out * out - 0.020

    def disc(points: np.ndarray) -> np.ndarray:
        out, front = out_and_up(points)
        return np.maximum(out - SIZE + 0.006, np.abs(front) - 0.008)

    def rim(points: np.ndarray) -> np.ndarray:
        out, front = out_and_up(points)
        return np.maximum(np.abs(out - SIZE + 0.012) - 0.014, np.abs(front) - 0.0125)

    reach = np.full(3, SIZE + 0.03)
    rivets = [ball(middle + turn @ np.array([0.078 * np.cos(angle), 0.027, 0.078 * np.sin(angle)]), 0.0065, bone, "brass") for angle in np.arange(6) * np.pi / 3 + 0.3]
    behind = float((middle - grip) @ way)
    across = np.array([0, 1, 0])
    strap = limb([grip + side * out * across + share * behind * way for side, out, share in ((-1, 0.095, 0.90), (-1, 0.062, 0.14), (1, 0.0, 0.0), (1, 0.062, 0.14), (1, 0.095, 0.90))], [0.011, 0.011, 0.012, 0.011, 0.011], bone, "strap", rounds=3)
    return [
        Form(disc, middle - reach, middle + reach, (bone,), "boards"),
        Form(rim, middle - reach, middle + reach, (bone,), "steel"),
        ball(middle + 0.016 * way, (0.090, 0.014, 0.090), bone, "steel", turn),
        ball(middle + 0.012 * way, (0.066, 0.052, 0.066), bone, "steel", turn),
        *rivets,
        strap,
    ]


def boards(middle: np.ndarray, way: np.ndarray, worn: float = 0.0) -> Paint:
    """The boards' paint; `worn` from 0 to 1 is how much more of it has come off."""
    turn = facing(way)

    def paint(spots: Spots) -> Coat:
        own = (spots.at - middle) @ turn
        u, v = (own[:, [0, 2]] @ SLANT).T
        board = np.floor(v / BOARD)
        gap = rise(np.abs(v / BOARD - board - 0.5), 0.470, 0.492)
        grain = np.broadcast_to(turn @ np.array([SLANT[0, 0], 0, SLANT[1, 0]], np.float32), spots.at.shape)
        fibre = strands(spots.at + 0.4 * board[:, None], grain, 0.0036, 0.06, 2)
        wood = mix(WOOD_DARK, WOOD, 0.25 + 0.75 * fibre + 0.18 * np.sin(board * 7.3) - 0.35 * worn)
        front = spots.out @ way > 0.2
        chips = rise(cloudy(spots.at, 0.030, 52) + 0.25 * (fibre - 0.5) + 0.12 * worn, 0.60, 0.68)
        chips = np.maximum(chips, rise(np.hypot(u, v), 0.232, 0.250) * rise(cloudy(spots.at, 0.02, 53), 0.40, 0.55))
        painted = (u * v > 0) * front * (1 - chips)
        red = mix(RED, RED_DARK, 0.6 * cloudy(spots.at, 0.07, 51) + 0.4 * worn) * (0.88 + 0.2 * fibre)[:, None]
        cuts = rise(np.abs(cloudy(spots.at, 0.12, 57) - 0.5), 0.006, 0.0) * front
        colour = mix(mix(wood, red, painted), WOOD_DARK * 0.45, np.maximum(gap, 0.6 * cuts))
        return Coat(colour, 0.72, 0, 0.0012 * fibre - 0.0040 * gap - 0.0015 * cuts + 0.0008 * painted)

    return paint
