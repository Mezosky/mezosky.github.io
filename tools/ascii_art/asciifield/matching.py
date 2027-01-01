"""Match light and shape inside a cell to the site's monospaced punctuation."""

import numpy as np
from PIL import Image, ImageFilter, ImageOps

# Ink coverage (%) in nine tiles per glyph, read left to right, top to bottom.
# JetBrains Mono Regular, rasterised at 140px in an 84 x 143px cell. Keeping
# the small profiles here avoids a font install or OS-dependent rasterisation.
PROFILES = {
    ".": (0, 0, 0, 0, 0, 0, 0, 34, 0),
    ",": (0, 0, 0, 0, 0, 0, 4, 47, 0),
    ":": (0, 3, 0, 0, 28, 0, 0, 31, 0),
    ";": (0, 3, 0, 0, 29, 0, 3, 48, 0),
    "_": (0, 0, 0, 0, 0, 0, 17, 23, 17),
    "-": (0, 0, 0, 8, 25, 8, 0, 0, 0),
    "=": (0, 0, 0, 24, 41, 24, 5, 9, 5),
    "+": (0, 4, 0, 17, 60, 17, 0, 14, 0),
    "<": (0, 0, 5, 27, 46, 11, 0, 9, 16),
    ">": (5, 0, 0, 12, 46, 27, 16, 9, 0),
    "(": (0, 37, 12, 8, 40, 0, 1, 40, 12),
    ")": (12, 37, 0, 0, 40, 8, 12, 40, 1),
    "/": (0, 13, 30, 0, 50, 1, 30, 15, 0),
    "\\": (30, 13, 0, 1, 50, 0, 0, 15, 30),
    "|": (0, 40, 0, 0, 47, 0, 0, 43, 0),
    "[": (0, 53, 6, 0, 47, 0, 0, 55, 6),
    "]": (6, 53, 0, 0, 47, 0, 6, 55, 0),
    "{": (0, 37, 15, 14, 54, 0, 0, 39, 15),
    "}": (15, 37, 0, 0, 55, 14, 15, 39, 0),
    "*": (0, 10, 0, 25, 63, 25, 10, 7, 10),
    "%": (30, 21, 22, 27, 61, 27, 23, 22, 31),
    "&": (22, 29, 10, 46, 37, 23, 30, 33, 26),
    "#": (2, 19, 21, 46, 54, 46, 22, 20, 2),
    "@": (22, 23, 24, 43, 40, 49, 44, 46, 23),
}


def _unit_shape(tiles):
    centered = tiles - tiles.mean(axis=-1, keepdims=True)
    return centered / np.maximum(np.linalg.norm(centered, axis=-1, keepdims=True), 1e-6)


def match(tiles, tone):
    """Match coverage first, then favour strokes following local light."""
    profiles = np.array(list(PROFILES.values()), dtype=np.float32)
    density = profiles.mean(axis=-1)
    density /= density.max()
    similarity = _unit_shape(tiles) @ _unit_shape(profiles).T
    # A flat wash has no preferred direction. Let structure break ties on
    # contours without turning a bright edge into a line of pale hyphens.
    contrast = np.clip((tiles.std(axis=-1) - 0.012) / 0.105, 0, 1)
    cost = (tone[..., None] - density) ** 2 - 0.084 * contrast[..., None] * similarity
    return np.array(list(PROFILES))[cost.argmin(axis=-1)]


# Desired coverage relative to @ on each of the three translucent planes.
COVERAGE = {"atmosphere": (0.12, 0.39), "architecture": (0.21, 0.62), "figures": (0.35, 0.96)}


def refine(image, cols, rows, layers, gamma=1, invert=False):
    """Choose a glyph per cell from the plate in its final orientation."""
    image = ImageOps.autocontrast(image.convert("L"), cutoff=1)
    if invert:
        image = ImageOps.invert(image)
    fine = image.resize((3 * cols, 3 * rows), Image.Resampling.LANCZOS)
    light = np.asarray(fine, dtype=np.float32) / 255
    tiles = light.reshape(rows, 3, cols, 3).transpose(0, 2, 1, 3).reshape(rows, cols, 9)
    tone = tiles.mean(axis=-1) ** gamma
    # Bring out small details, capping the correction at silhouettes.
    # Six horizontal samples span about as much of the painting as 3.5
    # vertical samples with the site’s 0.6em by 1.02em character cells.
    blur = fine.filter(ImageFilter.GaussianBlur((6, 3.5))).resize((cols, rows), Image.Resampling.BOX)
    local = (np.asarray(blur, dtype=np.float32) / 255) ** gamma
    detail = np.clip(0.8 * (tone - local), -0.115, 0.08)
    target = np.zeros_like(tone)
    for name, mask, low, high in layers:
        ink_min, ink_max = COVERAGE[name]
        exposure = np.clip(tone + detail, low, high)
        # The three planes are already displayed at different opacities.
        # Expand contrast within each band to retain subtle shading.
        fraction = (exposure - low) / (high - low)
        target[mask] = ink_min + (ink_max - ink_min) * fraction[mask]
    return match(tiles, target)
