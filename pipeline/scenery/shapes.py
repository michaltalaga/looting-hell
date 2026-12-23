"""Every grim prop, by the name of its shape."""
from collections.abc import Callable

import homes
import woods
import yard
from part import Prop

SHAPES: dict[str, Callable[[], Prop]] = {
    "grim_cottage": homes.cottage,
    "grim_dead_tree": woods.dead_tree,
    "grim_fence": yard.fence,
}
