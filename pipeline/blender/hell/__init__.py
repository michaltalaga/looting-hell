"""Hell's props, made from simple solids: a module a part of Hell, each with its shapes by name."""
from hell import acheron, dis, flesh, frozen, kitchen, siege, tombs, torment, vault, waste

PARTS = (waste, tombs, dis, torment, kitchen, vault, frozen, flesh, acheron, siege)
SHAPES = {name: shape for part in PARTS for name, shape in part.SHAPES.items()}
