"""The gate of Hell at the head of the road: a hill of dried black mud that shuts the valley from side to side, and seen from afar is a face with hollow eyes, whose mouth is the way down."""
import numpy as np

import grown_in
from forms import Form, ball, limb, lump, shaped, trimmed
from noise import cloudy
from part import Part, Prop, larger, turned
from sculpted import sculpted

HILL = ("prop",)
MUD, HOLLOW = "dead_mud", "hollow_mud"
FACE = ((-17, -9, -0.6), (17, 3.4, 24))
"""The part of the hill that is the face, which is drawn finely; the rest is only a slope."""
FAR_SIDE = 3.0
"""From how far back nobody sees the hill but from behind it, in metres."""
TUNNEL_END = 8.6
"""How far back the tunnel ends, in metres: before the hill's far side, or that would stand in front of the glow."""
DROOP = 9
"""How far the outer corners of the eyes hang, in degrees."""
SIZE = 0.86
"""How large the hill stands, as a share of the size it is sculpted at: about 18 metres high."""
REACH = 60
"""How far the hill reaches to each side, until its ends are under the slopes of the valley, in metres."""
BOARD_HALF, BOARD_BACK = 17.95, 8.3
"""How far it reaches on a battlefield, to each side of its middle and behind it, in metres."""


def gate() -> Prop:
    """The hill, its tunnel with the glow at the end of it, and the people it has taken."""
    solid = hill()
    face, *way_in = face_of(solid, 11500)
    parts = [face, *(sculpted([solid], 0.3, 520, seed=2, box=box, fineness=0.55) for box in (((-REACH, -9, -0.6), (-16.6, FAR_SIDE, 24)), ((16.6, -9, -0.6), (REACH, FAR_SIDE, 24))))]
    parts += [sculpted([solid], 0.35, 380, seed=3, box=((-REACH, FAR_SIDE, -0.6), (REACH, 16, 24)), fineness=0.25), *way_in]
    return Prop([larger(part, SIZE) for part in parts], 2048, mud=0.0, moss=0.0, shade_reach=2.2, from_below=True)


def at_battle() -> Prop:
    """The same gate for a battlefield before it: cut off flat where the board ends, at its sides and behind, and in fewer triangles, as it is seen from further away."""
    side, back = BOARD_HALF / SIZE, BOARD_BACK / SIZE
    solid = hill()
    for at, way in (((side, 0, 0), (1, 0, 0)), ((-side, 0, 0), (-1, 0, 0)), ((0, back, 0), (0, 1, 0))):
        solid = trimmed(solid, at, way)
    end = side + 0.5
    parts = face_of(solid, 7000)
    parts += [sculpted([solid], 0.3, 260, seed=2, box=box, fineness=0.55) for box in (((-end, -9, -0.6), (-16.6, FAR_SIDE, 24)), ((16.6, -9, -0.6), (end, FAR_SIDE, 24)))]
    parts += [sculpted([solid], 0.35, 260, seed=3, box=((-end, FAR_SIDE, -0.6), (end, back + 0.5, 24)), fineness=0.25)]
    return Prop([larger(part, SIZE) for part in parts], 1024, mud=0.0, moss=0.0, shade_reach=2.2)


def face_of(solid: Form, triangles: int) -> list[Part]:
    """What of this hill is the face, with the people in it, the tunnel behind its mouth and the glow at the end of that."""
    cut = holes()
    crowd = grown_in.people([solid, *cut])
    return [
        sculpted([solid, *cut, *crowd], 0.08, triangles, seed=1, box=FACE, attention=grown_in.attention(crowd), blend=0.06),
        sculpted([solid, *cut], 0.12, 420, seed=4, box=((-5, FACE[1][1] - 0.2, -0.6), (5, TUNNEL_END, 7)), fineness=0.7),
        sculpted([ball((0, 0, 0), (3.4, 0.5, 3.4), HILL, "far_glow")], 0.3, 60, (0, TUNNEL_END, 2.2), seed=5, fineness=0.4),
    ]


def hill() -> Form:
    """The hill without its hollows: a ridge across the whole valley, bulging where the face is."""
    both = (-1, 1)
    ridge = limb([(-REACH, 4.5, 0), (-49, 4.5, 0), (-36, 4.4, 0), (-25, 4, 0), (-14, 3.4, 0), (0, 3, 0), (14, 3.4, 0), (25, 4, 0), (36, 4.4, 0), (49, 4.5, 0), (REACH, 4.5, 0)], [(6, 7), (7, 13.0), (6.6, 12.2), (6.6, 12.8), (7.2, 15.4), (7.6, 17), (7.2, 15.8), (6.6, 13.2), (6.6, 11.8), (7, 12.6), (6, 7)], HILL, MUD, wide=(0, 1, 0), rounds=8)
    return lump(
        [
            trimmed(shaped(ridge, lambda points: ragged(points, 1.0), 1.6), (0, 0, -0.5), (0, 0, -1)),
            # What has slid down it lies about its foot.
            shaped(limb([(-30, 2, -1), (-15, 0.4, -1), (0, 0.5, -1), (15, 0.4, -1), (30, 2, -1)], [(6, 3), (7.6, 5), (6, 5), (7.6, 5), (6, 3)], HILL, MUD, wide=(0, 1, 0), rounds=6, melt=4), lambda points: ragged(points, 0.7), 1.2),
            shaped(ball((0, 1.9, 7.6), (17.5, 7.6, 12.6), HILL, MUD, melt=3.5), lambda points: ragged(points, 0.6), 1.0),
            # The brows, the bridge of the nose, and the cheeks that hang from them.
            *[limb([(side * 1.4, -5.0, 13.2), (side * 4.0, -5.4, 14.9), (side * 7.4, -4.9, 14.8), (side * 10.6, -3.4, 12.6)], [0.8, 1.05, 1.1, 0.8], HILL, MUD, melt=2.2) for side in both],
            limb([(0.1, -4.8, 14.0), (-0.1, -5.8, 11.6), (0, -6.4, 9.6)], [1.2, 1.35, 1.9], HILL, MUD, melt=2.6),
            *[limb([(side * 3.4, -5.6, 10.6), (side * 6.4, -5.5, 9.9), (side * 9.4, -4.6, 10.7)], [0.5, 0.75, 0.5], HILL, MUD, melt=1.6) for side in both],
            # The lips: an arch of mud round the way in.
            limb([(-6.6, -4.6, -1), (-6.3, -5.4, 2.6), (-4.7, -6.0, 6.2), (0, -6.6, 8.6), (4.9, -6.0, 6.0), (6.3, -5.4, 2.4), (6.6, -4.6, -1)], [1.8, 1.5, 1.35, 1.3, 1.35, 1.5, 1.8], HILL, MUD, melt=2.0),
            *[ball((side * 6.3, -5.4, 12.4), (3.0, 3.2, 1.55), HILL, MUD, turned((-12, side * DROOP, 0)), melt=0.7, cut=True) for side in both],
        ],
        HILL,
        MUD,
    )


def holes() -> list[Form]:
    """What is cut into the hill: the eyes, whose outer corners droop, and the way in, which narrows as it goes down, ribbed like a gullet."""
    tunnel = limb([(0, -10, 2.4), (0, -6.4, 2.35), (0, -3, 2.3), (0, 2, 2.2), (0, 7, 2.1), (0, 13, 2.0)], [(5.6, 5.9), (5.0, 5.3), (4.1, 4.4), (3.6, 3.9), (3.0, 3.3), (2.7, 3.0)], HILL, "gullet", rounds=6, melt=0.9, cut=True, lined=True)
    return [*[ball((side * 6.3, -4.0, 12.4), (2.75, 4.2, 1.35), HILL, HOLLOW, turned((-8, side * DROOP, 0)), melt=0.5, cut=True, lined=True) for side in (-1, 1)], shaped(tunnel, ribs, 0.5)]


def ragged(points: np.ndarray, much: float) -> np.ndarray:
    """How far old mud stands out here and there, in metres: slumps some metres wide, with lumps on them."""
    return much * (1.6 * (cloudy(points, 6.0, 701, 2) - 0.5) + 0.9 * (cloudy(points, 1.7, 702, 2) - 0.5))


def ribs(points: np.ndarray) -> np.ndarray:
    """The rings that make a tunnel a gullet."""
    return 0.2 * np.sin(points[:, 1] * 3.6 + 1.4 * cloudy(points, 2.5, 703)) + 0.35 * (cloudy(points, 1.8, 704, 2) - 0.5)
