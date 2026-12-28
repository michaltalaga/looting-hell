"""Which bones clay moves with."""
import numpy as np
import pytest

from forms import Clay, ball, limb
from weights import HANGS_FROM, MOST_BONES, along_bones, bone_shares, hanging_shares

ARM = {"upperarm_l": (np.array([0.0, 0, 0]), np.array([0.3, 0, 0])), "lowerarm_l": (np.array([0.3, 0, 0]), np.array([0.6, 0, 0]))}
FINGERS = {f"finger_{number}": (np.array([0.6, 0.01 * number, 0]), np.array([0.7, 0.01 * number, 0])) for number in range(6)}
BONES = ARM | FINGERS


def test_a_point_follows_the_bone_it_lies_by_and_both_at_the_joint() -> None:
    upper, joint, lower = along_bones(np.array([[0.1, 0.03, 0], [0.3, 0.03, 0], [0.5, 0.03, 0]]), tuple(ARM), ARM)
    assert upper[0] > 0.99
    assert lower[1] > 0.99
    assert joint == pytest.approx([0.5, 0.5])


@pytest.mark.parametrize("stiff", [False, True])
def test_every_point_follows_a_few_bones_wholly(stiff: bool) -> None:
    clay = Clay([limb([(0, 0, 0), (0.3, 0, 0), (0.6, 0, 0)], [0.05, 0.05, 0.05], tuple(ARM), "skin"), *(ball((0.65, 0.01 * number, 0), 0.05, name, "skin") for number, name in enumerate(FINGERS))])
    points = np.random.default_rng(1).uniform((0, -0.06, -0.06), (0.7, 0.1, 0.06), (400, 3)).astype(np.float32)
    names, shares = bone_shares(clay, points, BONES, stiff)
    assert names == list(BONES)
    assert shares.sum(-1) == pytest.approx(1, abs=1e-5)
    assert shares.min() >= 0
    assert (shares > 0).sum(-1).max() <= MOST_BONES


def test_cloth_that_hangs_goes_over_from_the_hips_to_the_leg_on_its_side() -> None:
    hips, knees = 0.95, 0.5
    at_the_belt, by_the_left_thigh, by_the_right_shin = hanging_shares(np.array([0, 0.2, -0.2]), np.array([1.05, 0.7, 0.1]), hips, knees)
    assert at_the_belt[HANGS_FROM.index("pelvis")] == pytest.approx(1)
    assert HANGS_FROM[int(by_the_left_thigh.argmax())] == "thigh_l"
    assert by_the_left_thigh[[HANGS_FROM.index("thigh_r"), HANGS_FROM.index("calf_r")]] == pytest.approx(0)
    assert by_the_right_shin[HANGS_FROM.index("calf_r")] > 0.4
    assert by_the_right_shin.sum() == pytest.approx(1)
