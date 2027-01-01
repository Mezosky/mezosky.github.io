#!/usr/bin/env python3
"""Refine the punctuation in an existing site field from its cropped plate."""

import argparse
import shlex
from pathlib import Path

import numpy as np
import yaml
from PIL import Image

from asciifield import depth, emit, matching

ROOT = Path(__file__).resolve().parents[2]
NOTE = "# Glyphs refined from the registered plate by tools/ascii_art/refine_field.py."


def refine(raw, root=ROOT):
    field = yaml.safe_load(raw)
    plate = root / field["plate"]["url"].lstrip("/")
    cols, rows = field["columns"], field["rows"]
    parser = argparse.ArgumentParser(allow_abbrev=False)
    parser.add_argument("--floor", type=float, default=0.06)
    parser.add_argument("--gamma", type=float, default=1)
    parser.add_argument("--invert", action="store_true")
    parser.add_argument("--bands")
    args, _ = parser.parse_known_args(shlex.split(field["source"]["recipe"]))
    spec = None if args.bands == "default" else args.bands
    bands = {name: (max(args.floor, low), min(1, high)) for name, low, high in depth.parse_bands(spec)}

    # The original hand-tuned fade and depth assignment live in these masks.
    layers = []
    for layer in field["layers"]:
        name = layer["id"]
        lines = layer["art"].splitlines()
        if len(lines) > rows or any(len(line) > cols for line in lines):
            raise ValueError(f"{name} exceeds the plate grid")
        mask = np.zeros((rows, cols), dtype=bool)
        for y, line in enumerate(lines):
            if line:
                mask[y, :len(line)] = np.array(list(line)) != " "
        layers.append((name, mask, *bands[name]))

    with Image.open(plate) as image:
        glyphs = matching.refine(image, cols, rows, layers, args.gamma, args.invert)

    # Keep the caption, source and original crop instructions verbatim.
    header = raw.split("\nlayers:\n", 1)[0]
    if NOTE not in header:
        header = header.replace("\n", "\n" + NOTE + "\n", 1)
    art = [(name, ["".join(line).rstrip() for line in np.where(mask, glyphs, " ")]) for name, mask, _, _ in layers]
    return "\n".join([header, *emit.layer_lines(art)]).rstrip() + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fields", nargs="+", type=Path)
    for path in parser.parse_args().fields:
        path.write_text(refine(path.read_text(encoding="utf-8")), encoding="utf-8")
