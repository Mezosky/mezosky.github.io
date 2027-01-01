"""Regression checks for glyph geometry and the published fields."""

import unittest

import numpy as np
import yaml

from asciifield import matching, ramps
from refine_field import ROOT, refine


class MatchingTests(unittest.TestCase):
    def test_diagonals_follow_screen_coordinates(self):
        down = np.eye(3, dtype=np.float32)
        up = np.fliplr(down)
        patches = np.stack([down.ravel(), up.ravel()])
        glyphs = matching.match(patches, np.array([0.45, 0.45]))
        self.assertEqual(list(glyphs), ["\\", "/"])
        self.assertEqual(list(glyphs), list(ramps.EDGE_GLYPHS[1::2]))

    def test_flat_tones_have_monotone_coverage(self):
        tones = np.linspace(0, 1, 64)
        glyphs = matching.match(np.repeat(tones[:, None], 9, axis=1), tones)
        ink = [sum(matching.PROFILES[glyph]) for glyph in glyphs]
        self.assertTrue(np.all(np.diff(ink) >= 0))
        self.assertGreater(len(set(ink)), 10)

    def test_site_fields_keep_spacing_and_metadata(self):
        for path in (ROOT / "_data/ascii").glob("*_field.yml"):
            with self.subTest(field=path.stem):
                raw = path.read_text(encoding="utf-8")
                result = refine(raw)
                self.assertEqual(refine(result), result)
                before, after = yaml.safe_load(raw), yaml.safe_load(result)
                old_layers, new_layers = before.pop("layers"), after.pop("layers")
                self.assertEqual(before, after)
                self.assertEqual([l["id"] for l in old_layers], [l["id"] for l in new_layers])
                for old, new in zip(old_layers, new_layers):
                    self.assertEqual([c.isspace() for c in old["art"]], [c.isspace() for c in new["art"]])


if __name__ == "__main__":
    unittest.main()
