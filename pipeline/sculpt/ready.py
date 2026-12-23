"""A mesh made by hand to follow a clay, used as it is."""
from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class Ready:
    points: np.ndarray
    faces: list[tuple[int, ...]]
    owners: np.ndarray
    """Which of the clay's forms each point belongs to, and so whose bones it moves with."""
    exact: bool = False
    """The clay is this very mesh, edges and all, so it is shaded and given relief as any clay is; otherwise it only follows its clay and takes neither."""
