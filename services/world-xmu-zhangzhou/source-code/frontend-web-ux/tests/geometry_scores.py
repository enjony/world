"""Separate measurements of the unaltered map render at projected buildings.

The membership pass determines *which rendered object* owns a sample. No
measurements in this file are used as input to geometry, materials or the
full-cell gate. Missing structures cannot be inferred from an owner mask.
"""

from collections import defaultdict

import numpy as np


def result(pixels, total):
    if not pixels:
        return {"pixels": 0, "score": None}
    return {"pixels": int(pixels), "score": 1 - int(total) / (int(pixels) * 3 * 255)}


class Buildings:
    def __init__(self, wings):
        if (
            not 139 <= len(wings) < 254
            or any(not isinstance(w.get("id"), str) or not w["id"].strip() for w in wings)
            or len({w["id"] for w in wings}) != len(wings)
        ):
            raise ValueError("Check size, identity and capacity of the campus wing registry")
        self.wings = wings
        self.counts = np.zeros((len(wings) + 2, 4), np.int64)
        self.cells = defaultdict(list)
        self.seen = set()
        self.covered = 0

    def observe(self, address, ids, reference, rendered):
        # All arrays are OpenCV BGR. The shader writes owner in red,
        # construction finish in green and 0.5 + 0.5 * normal.y in blue.
        if (
            reference.shape != ids.shape
            or ids.shape != rendered.shape
            or ids.ndim != 3
            or ids.shape[-1] != 3
            or ids.size == 0
            or any(x.dtype != np.uint8 for x in (ids, reference, rendered))
        ):
            raise ValueError("Geometry and colour cameras must match")
        if address in self.seen:
            raise ValueError("Repeated geometry address")
        up, finish, wing = ids.transpose(2, 0, 1)
        if wing.max() > len(self.wings) + 1 or finish.max() > 8:
            raise ValueError("Unknown wing or construction material")
        self.seen.add(address)
        delta = np.abs(reference.astype(np.int16) - rendered).sum(axis=2)
        # The additional class (n + 1) contains gates, arcades and paving.
        built = (wing != 0) & (wing <= len(self.wings))
        tiled = built & (finish == 1) & (up > 179)
        if not built.any():
            return None
        self.covered += 1
        for k, mask in enumerate((built, tiled)):
            owners = wing[mask]
            n = len(self.counts)
            hits = np.bincount(owners, minlength=n)
            sums = np.bincount(owners, weights=delta[mask], minlength=n)
            self.counts[:, k * 2] += hits
            self.counts[:, k * 2 + 1] += sums.astype(np.int64)
            if k == 0:
                for i in np.flatnonzero(hits):
                    self.cells[i].append(address)
        return {
            "building": result(built.sum(), delta[built].sum()),
            "upwardTile": result(tiled.sum(), delta[tiled].sum()),
        }

    def summary(self, threshold):
        if not 0 <= threshold <= 1:
            raise ValueError("Invalid wing threshold")
        rows = []
        for i, wing in enumerate(self.wings, 1):
            pixels, delta, tiled, tile_delta = self.counts[i]
            if pixels == 0:
                raise ValueError(f"No geometry for {wing['id']} in the pinned cells")
            rows.append(
                {
                    **wing,
                    "cells": self.cells[i],
                    **result(pixels, delta),
                    "upwardTile": result(tiled, tile_delta),
                }
            )
        pixels, delta, tiled, tile_delta = self.counts.sum(axis=0)
        rows.sort(key=lambda w: w["score"])
        return (
            {
                "wings": len(rows),
                "cells": self.covered,
                "byWing": {
                    "threshold": threshold,
                    "passed": sum(w["score"] >= threshold for w in rows),
                    "minimum": rows[0]["score"],
                    "lowest": rows[0]["id"],
                },
                "building": result(pixels, delta),
                "upwardTile": result(tiled, tile_delta),
            },
            rows,
        )
