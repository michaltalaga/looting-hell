"""The props of Hell in full quality, a module for each place they stand in, as their plain ones are in `pipeline/blender/hell/`. Whatever holds a sinner there is made empty, with room for a fighter; fires and liquids are the game's to draw, so a model leaves room for them just where the plain one has them."""
from collections.abc import Callable

from part import Prop

from infernal import acheron, arena, bosch, chapel, common, dis, fair, flesh, forge, frozen, growths, hive, idols, infirmary, kitchen, library, malebolge, mine, monsters, paints, plague, sands, siege, styx, tombs, torment, vault, waste, wrecks

__all__ = ["SHAPES", "paints"]

PARTS = (acheron, arena, bosch, chapel, common, dis, fair, flesh, forge, frozen, growths, hive, idols, infirmary, kitchen, library, malebolge, mine, monsters, plague, sands, siege, styx, tombs, torment, vault, waste, wrecks)

SHAPES: dict[str, Callable[[], Prop]] = {name: build for part in PARTS for name, build in part.SHAPES.items()}
"""Every one of them, by the name of its shape. The paints are only named here, so that they are there for whoever makes one."""
