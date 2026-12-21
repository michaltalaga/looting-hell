"""Installs the Python packages the pipeline's scripts need into a folder of their own, with Blender's own Python
(its pip, set up first where Blender came without it). Nothing is installed into Blender itself.

Usage: blender --background --python install_packages.py -- <requirements.txt> <folder>
"""
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

import blib  # noqa: E402


def has_pip() -> bool:
    return subprocess.run([sys.executable, "-m", "pip", "--version"], capture_output=True).returncode == 0


def main(requirements: str, folder: str) -> None:
    if not has_pip():
        # into Blender's own Python where its folder can be written to, else the user's own
        if subprocess.run([sys.executable, "-m", "ensurepip"]).returncode != 0:
            subprocess.check_call([sys.executable, "-m", "ensurepip", "--user"])
    subprocess.check_call([sys.executable, "-m", "pip", "install", "--disable-pip-version-check", "--no-input", "--no-deps", "--target", folder, "-r", requirements])


if __name__ == "__main__":
    main(*blib.script_args()[:2])
