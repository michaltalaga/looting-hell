"""Where every head meets every body: a ring round the foot of the neck. Both are cut from the same clay there and lit, painted and bent as if uncut, so no edge shows between them."""
import numpy as np

from body import SKIN, limbs, torso
from build import Build
from figure import Attention, Piece
from forms import FAR, Clay, Form, cut_off
from paint import Coat, Paint, Spots, mix, rise
from skins import body_skin

HEAD_REACH = 1.2
"""How far below the ring a head's clay is taken away, in metres: all of the torso."""
BODY_REACH = 0.30
TONGUE = 0.014
"""How far a head's neck goes on below the ring, inside the body's, in metres, so that no gap can open."""
SINK = 0.10
"""How fast that part draws in from the body's skin, in metres a metre."""
SPARE = 0.012
"""How much more clay is drawn than is kept, so that the mesh is cut through skin that runs on, in metres."""
FADE = 0.050
"""Over how much of the neck a head's paint turns into the body's, in metres."""


def above(build: Build, points: np.ndarray) -> np.ndarray:
    """How far above the ring each point is, along the neck."""
    middle, up = build.neck_ring
    return (points - middle) @ up


def head_end(build: Build) -> Form:
    """Takes away the torso below the ring, but for a tongue that draws in under the body's skin."""
    middle, _ = build.neck_ring
    skin = Clay(torso(build))

    def distance(points: np.ndarray) -> np.ndarray:
        high = above(build, points)
        found = high + TONGUE + SPARE
        near = high > -2 * TONGUE
        if near.any():
            shallow = -(skin.distance(points[near], FAR) - SINK * high[near])
            found[near] = np.minimum(found[near], np.maximum(high[near], shallow))
        return found

    return Form(distance, middle - HEAD_REACH, middle + HEAD_REACH, ("neck_01",), SKIN, cut=True)


def faded(build: Build, paint: Paint) -> Paint:
    """A head's paint that turns into the body's skin down the neck."""
    skin = body_skin(build)

    def both(spots: Spots) -> Coat:
        coat = paint(spots)
        share = rise(above(build, spots.at), FADE, 0.0)
        if not share.any():
            return coat
        under = skin(spots)

        def between(one: np.ndarray | float, other: np.ndarray | float) -> np.ndarray:
            return one + share * (other - one)

        return Coat(mix(coat.colour, under.colour, share), between(coat.rough, under.rough), between(coat.metal, under.metal), between(coat.relief, under.relief))

    return both


def minded(build: Build, attention: Attention) -> Attention:
    """More triangles along the ring, so that body and head follow the same round there."""
    return lambda points: np.maximum(attention(points), 1 + 0.8 * rise(np.abs(above(build, points)), 0.016, 0.006) * rise(np.abs(points[:, 0]), 0.16, 0.13))


def head_piece(build: Build, forms: list[Form], mesh: str, step: float, triangles: int) -> Piece:
    """A head's clay on the build's neck, cut off just under the ring."""
    middle, up = build.neck_ring
    whole = [*torso(build), *forms]
    return Piece(Clay([*whole, head_end(build)]), mesh, step, triangles, end=(middle - TONGUE * up, -up), whole=Clay(whole))


def body_piece(build: Build, skull: list[Form], mesh: str, step: float, triangles: int) -> Piece:
    """The body's clay, cut off at the ring; the skull that goes on it shades it."""
    middle, up = build.neck_ring
    top = [form.but(paint=SKIN) for form in build.head.put(skull)]
    past = cut_off(middle + SPARE * up, up, BODY_REACH, "neck_01", SKIN)
    return Piece(Clay([*torso(build), past, *limbs(build)]), mesh, step, triangles, end=(middle, up), whole=Clay([*torso(build), *top, *limbs(build)]))
