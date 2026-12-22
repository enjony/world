"""Small local fixtures for the survey checks. No network or campus images."""

import unittest

import numpy as np

from geometry_scores import Buildings
from score import compare


class MeasurementTests(unittest.TestCase):
    def setUp(self):
        self.wings = [{"id": str(i)} for i in range(1, 140)]
        self.metrics = Buildings(self.wings)
        self.ids = np.zeros((1, 141, 3), dtype=np.uint8)
        self.ids[0, :, 2] = np.arange(141, dtype=np.uint8)
        self.image = np.zeros_like(self.ids)

    def test_full_rgb_has_no_mask_or_unsigned_wraparound(self):
        a = np.zeros((256, 256, 3), np.uint8)
        b = np.full_like(a, 255)
        self.assertEqual(compare(a, a)["score"], 1)
        self.assertEqual(compare(a, b)["score"], 0)
        b[:128] = 0
        self.assertEqual(compare(a, b)["score"], 0.5)
        self.assertEqual(compare(b, a)["score"], 0.5)
        with self.assertRaises(ValueError):
            compare(a, b[1:])

    def test_background_and_non_wing_objects_do_not_hide_a_bad_wing(self):
        render = self.image.copy()
        render[0, [0, 7, 140]] = 255
        self.ids[0, 7, :2] = (200, 1)
        self.metrics.observe("first", self.ids, self.image, render)
        summary, rows = self.metrics.summary(0.9)
        self.assertEqual(summary["building"]["pixels"], 139)
        self.assertAlmostEqual(summary["building"]["score"], 138 / 139)
        self.assertEqual(summary["upwardTile"], {"pixels": 1, "score": 0})
        self.assertEqual(summary["byWing"]["passed"], 138)
        self.assertEqual(summary["byWing"]["lowest"], "7")
        self.assertEqual(rows[0]["cells"], ["first"])
        self.assertEqual(rows[0]["score"], 0)
        self.assertEqual(self.metrics.summary(0)[0]["byWing"]["passed"], 139)

    def test_incomplete_or_duplicate_registry(self):
        for rows in (self.wings[:-1], self.wings + self.wings[:1], self.wings + [{"id": ""}]):
            with self.assertRaises(ValueError):
                Buildings(rows)
        self.ids[0, 3, 2] = 0
        self.metrics.observe("first", self.ids, self.image, self.image)
        with self.assertRaisesRegex(ValueError, "No geometry for 3"):
            self.metrics.summary(0.9)
        with self.assertRaisesRegex(ValueError, "Repeated"):
            self.metrics.observe("first", self.ids, self.image, self.image)

    def test_invalid_identifiers_and_mismatched_buffers(self):
        for channel, value in [(2, 141), (1, 9)]:
            corrupt = self.ids.copy()
            corrupt[0, 2, channel] = value
            with self.assertRaises(ValueError):
                self.metrics.observe("a", corrupt, self.image, self.image)
        for bad in (self.ids[:, 1:], self.ids.astype(np.float32), self.ids[:, :, :1]):
            with self.assertRaises(ValueError):
                self.metrics.observe("a", bad, self.image, self.image)
        with self.assertRaises(ValueError):
            self.metrics.summary(float("nan"))


if __name__ == "__main__":
    unittest.main()
