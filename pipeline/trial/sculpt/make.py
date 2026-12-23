"""Sculpts one of the trial battle's figures in code, from nothing but these scripts, on the bones and moves of the figure it replaces.

Usage: python make.py <figure> <model with the bones and moves.glb> <out.glb>
"""
import importlib
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parents[1] / "sculpt")]
from figure import make

if __name__ == "__main__":
    name, rig, out = sys.argv[1:4]
    make(importlib.import_module(name).figure(), Path(rig), Path(out))
