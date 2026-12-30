"""What a patient does besides lying flat: sleeps propped up on the pillow, for one too long for the bed, and is carried there with the knees drawn up, for one too long for the stretcher."""
from dataclasses import replace

from motion import Moment, Move

LIES_AT = 0.049
"""How high the hips of one who lies are, as a share of those of one who stands: moments count their metres by it."""
DOWN = (0, 0, 0.3 / LIES_AT)
"""So far down the bed that the feet stick out past its end."""
PROPPED = Moment(
    0,
    grip=(-0.06, -0.42, 0.14),
    along=(0.5, 0, 1),
    up=(0, 1, 0),
    left_on=0,
    hips=DOWN,
    hips_turn=(0, -12, 0),
    chest=(0, 46, 0),
    head=(0, 6, 9),
    left_foot=DOWN,
    right_foot=DOWN,
)
"""The back up against what is behind it, one hand on the belly, the head sunk to a shoulder."""
BREATHED_IN = replace(PROPPED, grip=(-0.06, -0.40, 0.17), chest=(0, 42, 0), head=(0, -6, 7))
"""The same with the chest full, for a snore."""

UP = (0, 0, -0.18 / LIES_AT)
"""So far up from where they lie are the feet of one who has drawn up the knees."""
DRAWN_UP = replace(PROPPED, hips=(0, 0, 0.32 / LIES_AT), chest=(0, 50, 0), head=(0, 28, 6), left_foot=UP, right_foot=UP)
"""As short as they can make themselves: the back up against what is behind it, and the knees up."""
SWAYED = replace(DRAWN_UP, chest=(0, 47, 3), head=(4, 32, 3))
"""The same as the stretcher sways."""

MOVES = {
    "propped": Move(
        (PROPPED, replace(BREATHED_IN, at=1.7), replace(BREATHED_IN, at=2.0), replace(PROPPED, at=3.6), replace(PROPPED, at=4.4)),
        "get-up",
        seconds=4.4,
        still=True,
        one_hand=True,
        keeps_head=0,
        closed=0.2,
    ),
    "drawn-up": Move(
        (DRAWN_UP, replace(SWAYED, at=0.9), replace(DRAWN_UP, at=1.8, head=(-3, 26, 8)), replace(DRAWN_UP, at=2.4)),
        "get-up",
        seconds=2.4,
        still=True,
        one_hand=True,
        keeps_head=0,
        closed=0.2,
    ),
}
