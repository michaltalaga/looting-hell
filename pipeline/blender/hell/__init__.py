"""Hell's props, made from simple solids: a module a part of Hell, each with its shapes by name."""
from hell import acheron, arena, chapel, dis, fair, flesh, forge, frozen, hive, kitchen, library, malebolge, mine, plague, sands, siege, styx, tombs, torment, vault, waste, wrecks

PARTS = (waste, tombs, dis, torment, kitchen, vault, frozen, flesh, acheron, siege, forge, malebolge, chapel, library, mine, styx, fair, sands, plague, hive, wrecks, arena)
SHAPES = {name: shape for part in PARTS for name, shape in part.SHAPES.items()}
