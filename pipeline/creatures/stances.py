"""How each creature stands and moves, on bones the game already has moves for. Both of a creature's models are made on them."""
from dataclasses import replace

from moves import FALLS
from skeleton import Skeleton

from limbs import opened, out_of_ground, unwrung
from paper import Paper
from rig import DOG, MAN, STRAY, Keys, Move, Stance, on_both_sides
from tail import Tail

ARMED = {"ready": Move("one-hand-ready"), "block": Move("one-hand-block"), **{name: Move(name) for name in ("dodge", "knockback", "get-up")}}
"""What a creature with a weapon in its hand does besides what a battle plays."""
LYING = (*FALLS, "knockback", "get-up")
"""The moves that begin or end on the ground, which don't repeat."""

FLAYER_TAIL = Tail([(0, 0.120, 1.110), (0, 0.250, 0.960), (0, 0.375, 0.780), (0, 0.500, 0.620), (0, 0.650, 0.520), (0, 0.810, 0.520), (0, 0.940, 0.610)], "pelvis")
CLAWING = 0.60
"""How far the demon's empty hand is open."""


def as_flayer(name: str, keys: Keys, skeleton: Skeleton) -> Keys:
    """A man's move on the demon's thick arms, one hand open to claw with, its goat's legs and its tail."""
    own = opened(unwrung(keys, skeleton), skeleton, "l", CLAWING)
    return FLAYER_TAIL.swinging(LYING, FALLS)(name, out_of_ground(own, skeleton) if name in LYING else own, skeleton)


FLAYER = Stance(
    MAN,
    {**{name: Move(name) for name in ("idle", "idle-shift", "idle-look")}, "walk": Move("walk"), "run": Move("jog"), "attack": Move("attack", 1.2), "hit": Move("one-hand-hit"), **{name: Move(name) for name in FALLS}},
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

LARGER = 1.42
"""How much larger than the demon those are who keep the last door of Hell."""
PERMIT = (0.150, 0.205)
"""Half the width and the height of what they read, small beside them, in metres."""
PAPER = Paper("socket_hand_l", "head", "spine_03", 0.120)
"""How they read it: the middle of it so far over the fist, on the demon's own bones."""
WITH_A_POLE = {"idle": "pole-idle", "idle-shift": "pole-idle-shift", "idle-look": "pole-idle-look", "walk": "pole-walk", "run": "pole-run", "attack": "pole-attack", "hit": "pole-hit"}


def doorkeeper(larger: float) -> Stance:
    """The demon's build so much larger, both hands on a great halberd, with a paper to be handed and to read."""
    tail = replace(FLAYER_TAIL, line=[tuple(larger * way for way in place) for place in FLAYER_TAIL.line])
    paper = PAPER.enlarged(larger)

    def finish(name: str, keys: Keys, skeleton: Skeleton) -> Keys:
        own = unwrung(keys, skeleton)
        swinging = tail.swinging(LYING, FALLS)(name, out_of_ground(own, skeleton) if name in LYING else own, skeleton)
        return (paper.held if name == "read" else paper.put_away)(swinging, skeleton)

    return Stance(
        MAN,
        {**{name: Move(clip) for name, clip in WITH_A_POLE.items()}, **{name: Move(f"pole-{name}") for name in FALLS}, "read": Move("read"), "read-along": Move("read-along")},
        {"ready": Move("pole-ready"), **{name: Move(f"pole-{name}") for name in ("block", "dodge", "knockback", "get-up")}},
        FLAYER.joints,
        FLAYER.size * larger,
        lambda skeleton: paper.added(tail.grown(skeleton)),
        finish,
        carried=(paper.bone,),
    )


DOORKEEPER = replace(doorkeeper(LARGER), drawn_on=doorkeeper(1))
"""Drawn on the demon's own bones and enlarged with them, as its cracks and its fur are measured there."""


def with_face(skeleton: Skeleton) -> Skeleton:
    """A dog's bones with the one that its face is measured from, as the game reads it."""
    return skeleton.with_bone("socket_head", "head", skeleton.place_of(skeleton.names.index("head")))


HOUND_HEAD = (0, -0.075, 0.050)
"""How far the hellhound's head is carried lower and further forward than the dog's: to its left, up, and ahead."""
HELLHOUND = Stance(
    DOG,
    # A dog's walk is all small steps, far too slow for a battle, so there it lopes.
    {"idle": Move("idle"), "walk": Move("run", 1.1), "attack": Move("attack"), "hit": Move("hit"), "death": Move("death")},
    {name: Move(name) for name in ("run", "bark", "sit", "jump", "dodge", "knockback", "get-up")},
    {"chest": (0, 0.030, 0), "foreleg_up_L": (0, -0.030, 0), "foreleg_up_R": (0, -0.030, 0), "neck": (0, -0.020, 0.010), "head": (0, HOUND_HEAD[1] - 0.010, HOUND_HEAD[2] - 0.010)},
    1.34,
    with_face,
)
"""High in the shoulders, its head low."""

CUR = Stance(
    STRAY,
    {"idle": Move("idle"), "walk": Move("trot"), "run": Move("run"), "attack": Move("attack"), "hit": Move("hit"), "death": Move("death")},
    {name: Move(name) for name in ("bark", "sit", "jump", "dodge", "knockback", "get-up")},
    bones=with_face,
)
"""An ordinary dog, no larger than one."""
