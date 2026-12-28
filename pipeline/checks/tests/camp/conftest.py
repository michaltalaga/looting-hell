"""These tests see the scripts of `pipeline/camp`, and those of the folders it borrows from, as those see each other."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parents[3] / folder) for folder in ("camp", "scenery", "sculpt", "pixel")]
