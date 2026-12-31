"""What a figure is made from, read from the wardrobe."""
from pathlib import Path

from outfit import outfit_of

PUBLIC = Path(__file__).parents[4] / "game" / "public"
WARDROBE = "/models/wardrobe/woman"
SKIN, RED = "#d9b9a0", "#7a1f1f"


def wearing(piece: str, tints: dict[str, str]) -> dict:
    return {"model": f"{WARDROBE}/body.glb", "hide": [], "tints": {}, "worn": [{"model": f"{WARDROBE}/{piece}.glb", "tints": tints}], "injuries": [], "shapes": {}, "fleshless": False}


def test_a_piece_with_a_model_comes_with_its_shape() -> None:
    dress = [layer for layer in outfit_of(wearing("dress", {"dyed": RED}), PUBLIC).layers if layer.piece == "dress"]
    assert all(len(layer.triangles) > 0 for layer in dress)
    assert RED in [layer.dye for layer in dress]


def test_a_piece_made_for_pixel_art_alone_is_known_by_its_name_and_dyes() -> None:
    worn = [layer for layer in outfit_of(wearing("only-in-pixels", {"skin": SKIN, "dyed": RED}), PUBLIC).layers if layer.piece == "only-in-pixels"]
    assert {layer.mesh: layer.dye for layer in worn} == {"skin": SKIN, "dyed": RED}


def test_one_that_takes_no_dye_is_still_worn() -> None:
    assert "only-in-pixels" in [layer.piece for layer in outfit_of(wearing("only-in-pixels", {}), PUBLIC).layers]
