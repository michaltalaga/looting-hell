"""The flat colours a figure is painted with, by name. What the outfit dyes takes its dye instead."""

SKIN, SKIN_DARK, WOUND, BONE, OLD_BONE, HAIR = "skin", "skin-dark", "wound", "bone", "old-bone", "hair"
BEARD, FUR, HORN = "beard", "fur", "horn"
CLOTH, HOOD, CLOAK, LEGWEAR, SCARF, WRAPS, RAGS = "cloth", "hood", "cloak", "legwear", "scarf", "wraps", "rags"
IRON, RUSTED, RUST, BRASS = "iron", "rusted", "rust", "brass"
LEATHER, HIDE, BOOT, STRAP, FILTH, BLOOD, INSIDE = "leather", "hide", "boot", "strap", "filth", "blood", "inside"
WAX, TIMBER, FEATHER = "wax", "timber", "feather"
EMBER, FLAME = "ember", "flame"
SHINING = frozenset({EMBER, FLAME})
"""The paints that shine by themselves, in light and dark alike."""

PALETTE = {
    SKIN: "#c98573",
    SKIN_DARK: "#8c3d38",
    WOUND: "#b3261c",
    BONE: "#e6d7b0",
    OLD_BONE: "#a98f63",
    HAIR: "#2f2620",
    BEARD: "#2f2620",
    FUR: "#4a3f36",
    HORN: "#8f7a58",
    CLOTH: "#5e5a48",
    HOOD: "#2b2a2e",
    CLOAK: "#2b2a2e",
    LEGWEAR: "#2e2826",
    SCARF: "#6b2a22",
    WRAPS: "#cdbf9d",
    RAGS: "#9c8f78",
    IRON: "#6d6f76",
    RUSTED: "#7a4a33",
    RUST: "#7c4426",
    BRASS: "#c79a3e",
    LEATHER: "#a3825a",
    HIDE: "#7a4c2a",
    BOOT: "#4a2f1f",
    STRAP: "#20140e",
    FILTH: "#3d2417",
    BLOOD: "#8f0f0d",
    INSIDE: "#170a09",
    WAX: "#e9dcb4",
    TIMBER: "#a5743e",
    FEATHER: "#d9cfbb",
    EMBER: "#ff7a1e",
    FLAME: "#ffd873",
}
"""Neighbours are light beside dark, and blood is the one bright hue."""
