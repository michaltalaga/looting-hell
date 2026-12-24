"""How each creature stands and moves, on bones the game already has moves for. Both of a creature's models are made on them."""
from skeleton import Skeleton

from limbs import opened, out_of_ground, unwrung
from rig import DOG, MAN, Keys, Move, Stance, on_both_sides
from tail import Tail

ARMED = {"ready": Move("one-hand-ready"), "run": Move("run"), "block": Move("one-hand-block"), **{name: Move(name) for name in ("dodge", "hit", "knockback", "get-up")}}
"""What a creature with a weapon in its hand does besides what a battle plays."""
LYING = ("death", "knockback", "get-up")
"""The moves that begin or end on the ground, which don't repeat."""

NAILED_SKELETON = Stance(
    MAN,
    {"idle": Move("idle"), "walk": Move("walk"), "attack": Move("slash", 1.1), "death": Move("death")},
    ARMED,
    on_both_sides({"neck_01": (0, -0.012, 0.040), "head": (0, -0.018, 0.030), "clavicle_l": (0, -0.012, 0.018)}),
)
"""Hunched, his skull hanging forward."""

FLAYER_TAIL = Tail([(0, 0.120, 1.110), (0, 0.250, 0.960), (0, 0.375, 0.780), (0, 0.500, 0.620), (0, 0.650, 0.520), (0, 0.810, 0.520), (0, 0.940, 0.610)], "pelvis")
CLAWING = 0.60
"""How far the demon's empty hand is open."""


def as_flayer(name: str, keys: Keys, skeleton: Skeleton) -> Keys:
    """A man's move on the demon's thick arms, one hand open to claw with, its goat's legs and its tail."""
    own = opened(unwrung(keys, skeleton), skeleton, "l", CLAWING)
    return FLAYER_TAIL.swinging(LYING)(name, out_of_ground(own, skeleton) if name in LYING else own, skeleton)


FLAYER = Stance(
    MAN,
    {"idle": Move("idle"), "walk": Move("walk"), "attack": Move("attack", 1.2), "death": Move("death")},
    ARMED,
    on_both_sides({
        "spine_03": (0, 0, 0.020), "neck_01": (0, -0.020, 0.050), "head": (0, -0.030, 0.050),
        "clavicle_l": (0.015, 0, 0.010), "upperarm_l": (0.040, -0.010, 0.010), "lowerarm_l": (0.020, -0.040, 0), "hand_l": (0.010, -0.040, 0.020),
        "thigh_l": (0.015, 0, 0), "calf_l": (0.020, 0.040, 0.075), "foot_l": (0, 0.190, -0.170), "ball_l": (0, -0.200, 0.045),
    }),
    1.16,
    FLAYER_TAIL.grown,
    as_flayer,
)
"""Hunched on a goat's legs: its heels are up at half its shins, behind its knees."""

HOUND_HEAD = (0, -0.075, 0.050)
"""How far the hellhound's head is carried lower and further forward than the dog's: to its left, up, and ahead."""
HELLHOUND = Stance(
    DOG,
    {name: Move(name) for name in ("idle", "walk", "attack", "death")},
    {name: Move(name) for name in ("run", "bark", "sit", "jump", "dodge", "hit", "knockback", "get-up")},
    {"chest": (0, 0.030, 0), "foreleg_up_L": (0, -0.030, 0), "foreleg_up_R": (0, -0.030, 0), "neck": (0, -0.020, 0.010), "head": (0, HOUND_HEAD[1] - 0.010, HOUND_HEAD[2] - 0.010)},
    1.34,
    # Its face is measured from here, as the game reads it.
    lambda skeleton: skeleton.with_bone("socket_head", "head", skeleton.place_of(skeleton.names.index("head"))),
)
"""High in the shoulders, its head low."""
