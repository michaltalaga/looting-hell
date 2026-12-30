"""These tests see the scripts of `pipeline/dressed`, with those that they see themselves."""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parents[3] / folder) for folder in ("dressed", "pixel")]
