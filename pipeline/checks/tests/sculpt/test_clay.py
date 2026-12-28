"""What clay is: how far points are from it, how forms join into it, and the skin drawn round it."""
from typing import Any

import numpy as np
import pytest

from forms import Clay, Form, ball, limb, mirrored, placed, slab
from skin import skin

STEP = 0.02


def away(clay: Clay | Form, *points: tuple[float, float, float]) -> np.ndarray:
    return clay.distance(np.array(points, np.float32))


def egg(at: tuple[float, float, float], paint: str = "skin", **more: Any) -> Form:
    return ball(at, 0.1, "head", paint, **more)


@pytest.mark.parametrize("form", [ball((0, 0, 0), 0.1, "head", "skin"), slab((0, 0, 0), (0.1, 0.1, 0.1), "head", "skin"), limb([(0, 0, -0.3), (0, 0, 0.3)], [0.1, 0.1], "head", "skin")], ids=["ball", "slab", "limb"])
def test_a_form_is_less_than_nothing_away_within_itself(form: Form) -> None:
    within, on, out = away(form, (0.05, 0, 0), (0.1, 0, 0), (0.15, 0, 0))
    assert within < 0 < out
    assert on == pytest.approx(0, abs=1e-5)
    assert out == pytest.approx(0.05, abs=1e-5)


def test_a_cut_takes_clay_away_and_adds_none() -> None:
    clay = Clay([egg((0, 0, 0)), egg((0.1, 0, 0)).but(cut=True)])
    taken, left, beyond = away(clay, (0.05, 0, 0), (-0.05, 0, 0), (0.15, 0, 0))
    assert taken > 0
    assert left < 0
    assert beyond > 0


def test_forms_that_melt_fill_the_crease_between_them() -> None:
    crease = (0.09, 0, 0.06)
    apart, melted = (away(Clay([egg((0, 0, 0)), egg((0.18, 0, 0), melt=melt)]), crease)[0] for melt in (0.0, 0.08))
    assert apart > 0 > melted


def test_a_form_on_the_other_side_moves_with_that_sides_bones() -> None:
    other = mirrored(ball((0.3, 0, 0), 0.1, ("hand_l", "head"), "skin"))
    assert other.bones == ("hand_r", "head")
    there, here = away(other, (-0.3, 0, 0), (0.3, 0, 0))
    assert there < 0 < here


def test_a_form_made_larger_is_as_far_as_it_looks() -> None:
    twice = placed(egg((0, 0, 0)), (1, 0, 0), 2)
    assert away(twice, (1.3, 0, 0))[0] == pytest.approx(0.1, abs=1e-5)


def test_the_skin_is_closed_and_lies_on_the_clay() -> None:
    clay = Clay([egg((0, 0, 0)), egg((0.12, 0, 0), melt=0.05)])
    points, faces = skin(clay, STEP)
    assert np.abs(clay.distance(points)).max() < STEP / 10
    # Closed: every edge has a face on either side, each going round it the other way.
    edges = [(int(one), int(other)) for face in faces for one, other in zip(face, np.roll(face, -1))]
    assert len(set(edges)) == len(edges)
    assert {(other, one) for one, other in edges} == set(edges)
