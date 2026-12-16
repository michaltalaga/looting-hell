"""Turns on MPFB, which the workshop's setup puts in Blender's extensions folder (BLENDER_USER_RESOURCES)."""
import addon_utils


def enable_mpfb() -> None:
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True, handle_error=None)
