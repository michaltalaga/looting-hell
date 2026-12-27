"""The things that Mad Meg's band holds, clear from near: worn metal in a few tones, rivets, grain in the wood, and blood that has run.
Whatever isn't here is held as for a battle, as in `tools.py`, whose places in the hand these keep."""
import numpy as np
from tools import BLACK, BLOOD, BRASS, DARK_IRON, EDGE, GRIP, IRON, POLE, RUST, SHINE, STEEL, WOOD, Part, plate, round_thing

WORN, DRIED, GRAIN, PATINA, SOOT, BROTH = "#9a9ca1", "#5c0d10", "#7a5029", "#6f6a35", "#262328", "#7a5a2c"
PROUD = 0.002
"""How far what lies on a thing stands out of it, in metres."""


def rivets(colour: str, wide: float, *places: tuple[float, float], half: float) -> list[Part]:
    """Rivets driven through a flat thing, each place given ahead and along the grip."""
    return [round_thing(colour, (0, along, ahead), "x", [(-half, wide), (half, wide)], 6) for ahead, along in places]


def drops(colour: str, half: float, *each: tuple[float, float, float, float]) -> list[Part]:
    """Blood that has run along a blade towards the grip: where each drop began, ahead and along, how far it came, and how wide it is."""
    return [plate(colour, [(ahead - wide, along), (ahead - 0.6 * wide, along - far), (ahead, along - far - wide), (ahead + 0.6 * wide, along - far), (ahead + wide, along)], half) for ahead, along, far, wide in each]


def staves(colour: str, middle: tuple[float, float, float], radius: float, *each: tuple[float, float, float]) -> list[Part]:
    """Lines of grain along a round thing that lies across the grip, each at this turn round it, in degrees, from here to there."""
    found = []
    for turn, start, end in each:
        way, aside = np.array([np.cos(np.radians(turn)), np.sin(np.radians(turn)), 0]), np.array([-np.sin(np.radians(turn)), np.cos(np.radians(turn)), 0])
        corners = [np.array(middle) + way * (radius + rise) + aside * 0.006 * side + np.array([0, 0, far]) for rise in (-0.012, PROUD) for side, far in ((-1, start), (1, start), (1, end), (-1, end))]
        found.append((colour, np.array(corners), np.array([(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), *(face for a, b in ((0, 1), (1, 2), (2, 3), (3, 0)) for face in ((a, b, b + 4), (a, b + 4, a + 4)))])))
    return found


def cleaver() -> list[Part]:
    """A butcher's: a hole to hang it by, an edge ground bright and bitten, rust along the back."""
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.13, 0.022), (-0.11, 0.029), (0.05, 0.025), (0.08, 0.028)], 8),
        *rivets(BRASS, 0.008, (0, -0.075), (0, 0.045), half=0.030),
        plate(STEEL, [(-0.03, 0.07), (0.125, 0.07), (0.125, 0.37), (-0.015, 0.375), (-0.03, 0.36)], 0.017),
        plate(RUST, [(-0.031, 0.10), (-0.012, 0.09), (0.004, 0.15), (-0.008, 0.20), (0.010, 0.26), (-0.010, 0.30), (-0.031, 0.29)], 0.017 + PROUD),
        plate(DARK_IRON, [(0.118, 0.07), (0.127, 0.07), (0.127, 0.37), (0.118, 0.37)], 0.017 + PROUD),
        *(plate(EDGE, outline, 0.014) for outline in ([(0.125, 0.06), (0.172, 0.055), (0.176, 0.135), (0.160, 0.145), (0.125, 0.145)], [(0.125, 0.145), (0.160, 0.145), (0.178, 0.157), (0.178, 0.262), (0.125, 0.262)], [(0.125, 0.262), (0.178, 0.262), (0.163, 0.273), (0.175, 0.288), (0.172, 0.385), (0.125, 0.375)])),
        round_thing(BLACK, (0, 0.335, 0.012), "x", [(-0.021, 0.013), (0.021, 0.013)], 8),
        plate(BLOOD, [(0.050, 0.377), (0.176, 0.387), (0.179, 0.270), (0.150, 0.250), (0.110, 0.290), (0.080, 0.315)], 0.021),
        *drops(BLOOD, 0.021, (0.094, 0.31, 0.10, 0.010), (0.140, 0.27, 0.13, 0.011), (0.166, 0.28, 0.07, 0.009)),
        plate(DRIED, [(0.095, 0.383), (0.172, 0.389), (0.176, 0.330), (0.130, 0.345)], 0.023),
    ]


def knife() -> list[Part]:
    """Ground thin by years of use, bound with wire, wet to half its length."""
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.12, 0.020), (-0.10, 0.027), (0.05, 0.022)], 8),
        *(round_thing(POLE, (0, along, 0), "y", [(-0.005, 0.0275), (0.005, 0.0275)], 8) for along in (-0.06, -0.025, 0.010)),
        plate(DARK_IRON, [(-0.045, 0.045), (0.060, 0.045), (0.064, 0.072), (-0.045, 0.072)], 0.024),
        plate(STEEL, [(-0.032, 0.07), (0.018, 0.07), (0.010, 0.27), (-0.020, 0.41), (-0.032, 0.39)], 0.017),
        plate(EDGE, [(0.016, 0.07), (0.052, 0.07), (0.046, 0.24), (0.020, 0.34), (-0.020, 0.412), (0.006, 0.27)], 0.014),
        plate(BLOOD, [(-0.033, 0.30), (-0.005, 0.27), (0.020, 0.25), (0.047, 0.24), (0.021, 0.342), (-0.021, 0.414), (-0.033, 0.392)], 0.019),
        *drops(BLOOD, 0.019, (0.034, 0.25, 0.08, 0.010), (-0.012, 0.29, 0.11, 0.010)),
    ]


def mallet() -> list[Part]:
    """A block of split wood between two iron hoops, its struck face red."""
    head = (0, 0.52, 0)
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.15, 0.030), (-0.12, 0.025), (0.42, 0.025)], 8),
        *(round_thing(POLE, (0, along, 0), "y", [(-0.007, 0.029), (0.007, 0.029)], 8) for along in (-0.07, -0.04, 0.05, 0.08)),
        round_thing(WOOD, head, "z", [(-0.178, 0.098), (0.178, 0.098)], 12),
        *staves(GRAIN, head, 0.096, (10, -0.11, 0.05), (48, -0.02, 0.12), (75, -0.12, -0.03), (112, -0.10, 0.10), (150, -0.04, 0.12), (185, -0.12, 0.02), (222, -0.02, 0.12), (262, -0.11, 0.06), (300, -0.05, 0.11), (335, -0.12, -0.01)),
        *(round_thing(colour, head, "z", [(start, 0.110), (end, 0.110)], 12) for start, end, colour in ((-0.168, -0.118, IRON), (0.118, 0.168, IRON))),
        *(round_thing(WORN, (0.111 * np.cos(turn), 0.52 + 0.111 * np.sin(turn), side * 0.143), "z", [(-0.009, 0.009), (0.009, 0.009)], 6) for side in (-1, 1) for turn in np.radians((22, 97, 172, 262))),
        round_thing(DRIED, head, "z", [(0.176, 0.086), (0.181, 0.086)], 9),
        round_thing(BLOOD, (0.012, 0.50, 0), "z", [(0.176, 0.058), (0.184, 0.058)], 7),
    ]


def ladle() -> list[Part]:
    """A long iron one, a hook at its end, something brown still in it and down its side."""
    bowl = (0.05, 0.53, 0)
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.15, 0.021), (-0.12, 0.028), (0.10, 0.023)], 8),
        *(round_thing(POLE, (0, along, 0), "y", [(-0.006, 0.029), (0.006, 0.029)], 8) for along in (-0.09, 0.075)),
        round_thing(STEEL, (0, 0, 0), "y", [(0.10, 0.018), (0.46, 0.016)], 6),
        round_thing(RUST, (0, 0, 0), "y", [(0.20, 0.0195), (0.27, 0.0190)], 6),
        round_thing(STEEL, bowl, "x", [(-0.095, 0.035), (-0.075, 0.072), (-0.03, 0.102), (0.012, 0.108)], 12),
        round_thing(WORN, bowl, "x", [(0.006, 0.113), (0.020, 0.113)], 12),
        round_thing(DARK_IRON, bowl, "x", [(0.018, 0.098), (0.023, 0.098)], 12),
        round_thing(BROTH, bowl, "x", [(0.018, 0.082), (0.026, 0.082)], 10),
        round_thing(DRIED, (0.05, 0.545, 0.018), "x", [(0.018, 0.040), (0.029, 0.040)], 7),
        round_thing(RUST, (0.05, 0.53, 0), "x", [(-0.062, 0.088), (-0.044, 0.098)], 12),
    ]


def frying_pan() -> list[Part]:
    """Black iron, its rim worn bright, three rivets where the handle meets it, and what it last hit."""
    pan = (0, 0.44, 0)
    return [
        round_thing(IRON, (0, 0, 0), "y", [(-0.16, 0.020), (-0.13, 0.028), (0.10, 0.021), (0.30, 0.024)], 8),
        round_thing(GRIP, (0, 0, 0), "y", [(-0.09, 0.0295), (0.055, 0.0270)], 8),
        *(round_thing(POLE, (0, along, 0), "y", [(-0.005, 0.031), (0.005, 0.031)], 8) for along in (-0.075, -0.030, 0.015)),
        round_thing(IRON, pan, "x", [(-0.03, 0.146), (0.030, 0.176)], 16),
        round_thing(WORN, pan, "x", [(0.026, 0.182), (0.038, 0.182)], 16),
        round_thing(DARK_IRON, pan, "x", [(0.036, 0.166), (0.041, 0.166)], 16),
        round_thing(SOOT, pan, "x", [(0.036, 0.138), (0.043, 0.138)], 14),
        round_thing(SOOT, pan, "x", [(-0.034, 0.120), (-0.028, 0.120)], 14),
        round_thing(RUST, (0, 0.47, 0.05), "x", [(-0.036, 0.050), (-0.028, 0.050)], 7),
        *(round_thing(WORN, (0, along, ahead), "x", [(-0.040, 0.010), (0.047, 0.010)], 6) for ahead, along in ((-0.022, 0.312), (0.022, 0.312), (0, 0.338))),
        plate(BLOOD, [(-0.080, 0.43), (-0.045, 0.40), (0.015, 0.385), (0.075, 0.42), (0.085, 0.48), (0.035, 0.53), (-0.045, 0.52)], 0.0045, 0.043),
        *(plate(BLOOD, [(ahead - wide, along - wide), (ahead + wide, along - wide), (ahead + wide, along + wide), (ahead - wide, along + wide)], 0.0045, 0.042) for ahead, along, wide in ((0.112, 0.50, 0.011), (-0.105, 0.47, 0.009), (0.060, 0.565, 0.010))),
        plate(DRIED, [(-0.030, 0.44), (0.030, 0.425), (0.045, 0.47), (0.000, 0.495)], 0.0055, 0.045),
    ]


def handbell() -> list[Part]:
    """Brass gone green in the hollows, two bands turned round it, its rim beaten bright and the clapper hanging."""
    return [
        round_thing(GRIP, (0, 0, 0), "y", [(-0.11, 0.020), (-0.09, 0.030), (-0.02, 0.022), (0.05, 0.028), (0.07, 0.024)], 8),
        round_thing(BRASS, (0, 0, 0), "y", [(0.06, 0.034), (0.085, 0.060), (0.12, 0.072), (0.17, 0.080), (0.205, 0.095), (0.235, 0.116)], 14),
        round_thing(PATINA, (0, 0, 0), "y", [(0.093, 0.0665), (0.104, 0.0705)], 14),
        round_thing(SHINE, (0, 0, 0), "y", [(0.106, 0.0725), (0.116, 0.0745)], 14),
        round_thing(PATINA, (0, 0, 0), "y", [(0.180, 0.0865), (0.196, 0.0940)], 14),
        round_thing(SHINE, (0, 0, 0), "y", [(0.222, 0.114), (0.245, 0.124)], 14),
        round_thing(PATINA, (0, 0, 0), "y", [(0.240, 0.106), (0.2465, 0.106)], 14),
        round_thing(BLACK, (0, 0, 0), "y", [(0.240, 0.092), (0.248, 0.092)], 14),
        round_thing(IRON, (0, 0, 0), "y", [(0.240, 0.012), (0.262, 0.012)], 6),
        round_thing(WORN, (0, 0, 0), "y", [(0.256, 0.020), (0.268, 0.032), (0.286, 0.032), (0.296, 0.018)], 8),
    ]


CLEAR_TOOLS = {"cleaver": cleaver, "knife": knife, "mallet": mallet, "ladle": ladle, "frying-pan": frying_pan, "handbell": handbell}
