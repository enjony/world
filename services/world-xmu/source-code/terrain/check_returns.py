"""Inspect nearby low returns from an OpenAltimetry ATL03 CSV, offline.

Usage: python source-code/terrain/check_returns.py 15 track255-*.csv
Give a part number from profiles.csv and one file per pass. Never pool
dates or update the ground model from the output automatically.
"""

import argparse
import csv
import sys
from pathlib import Path

import numpy as np
import shapely

from survey import CAMPUS, ROADS


def compare(part, source):
    way, width, bridge, outline = ROADS[part]
    if bridge or way == 151338217:
        raise ValueError("Select a surface road, not a bridge or the lower tunnel")
    path = shapely.LineString(outline)
    lon, lat = CAMPUS["origin"]
    sx, sz = CAMPUS["scale"]
    with source.open(encoding="utf-8-sig") as stream:
        samples = [
            ((float(r["longitude"]) - lon) * sx, (float(r["latitude"]) - lat) * sz,
             float(r["photon height"]) - 9.69)
            for r in csv.DictReader(stream) if r["confidence code"] == "4"
        ]
    if not samples:
        return
    x, z, h = np.array(samples).T
    points = shapely.points(x, z)
    keep = (shapely.distance(points, path) <= min(4, width / 2)) & (h > -1) & (h < 246)
    stations = shapely.line_locate_point(path, points[keep])
    bins = np.floor(stations / 10).astype(int)
    for index in np.unique(bins):
        subset = bins == index
        heights = h[keep][subset]
        # Inspect the lowest compact group. Buildings, canopy or a second
        # road level may still hit this band, even in repeated passes.
        for low in np.sort(heights):
            group = (heights >= low) & (heights < low + 1.2)
            count = int(group.sum())
            if count >= max(2, 0.15 * len(heights)):
                level = np.median(heights[group])
                s = np.median(stations[subset][np.abs(heights - level) < 1.2])
                yield [source.name, part, way, index * 10, round(float(s), 1),
                       round(float(level), 2), count, len(heights)]
                break


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("part", type=int, choices=range(len(ROADS)), metavar="part")
    parser.add_argument("files", nargs="+", type=Path)
    args = parser.parse_args()
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["pass", "part", "id", "bin_m", "station_m", "candidate_m", "cluster", "total"])
    for source in args.files:
        writer.writerows(compare(args.part, source))


if __name__ == "__main__":
    main()
