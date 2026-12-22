"""Reproduce the two approximate perspectives from credited observations.

Run on the workstation with the map preparation dependencies. This reads
the metric survey, public photo metadata and manually marked image points,
never a captured image, an account session or a generated elevation.
"""

import json
from pathlib import Path

import numpy as np

from extract import EAST, NORTH

ROOT = Path(__file__).resolve().parents[3] / "data" / "survey"


def fit(site, view):
    """Solve focal length in pixels, yaw, pitch, height above ground and roll."""
    east = view["side"] == "east"
    direction = 1 if east else -1
    lon, lat = view["wgs84"]
    x = (lon - 120.63) * EAST - site["origin"][0]
    z = (31.315 - lat) * NORTH - site["origin"][1]
    c, s = np.cos(site["azimuth"]), np.sin(site["azimuth"])
    u, v = x * c + z * s, -x * s + z * c
    center = np.asarray(view["image"]) * 0.5
    roofs = {
        item["way"]: np.array([[a, b, item["height"]] for a, b in item["outline"]])
        for item in site["volumes"]
        if item["kind"] == "tower"
    }

    def frame(params):
        _, yaw, pitch, height, roll = params
        right = direction * np.array([-np.cos(yaw), -np.sin(yaw), 0])
        look = direction * np.array([-np.sin(yaw), np.cos(yaw), 0])
        vertical = np.array([0, 0, 1])
        up = vertical * np.cos(pitch) - look * np.sin(pitch)
        fwd = look * np.cos(pitch) + vertical * np.sin(pitch)
        return np.array([
            [u, v, height],
            right * np.cos(roll) + up * np.sin(roll),
            up * np.cos(roll) - right * np.sin(roll),
            fwd,
        ])

    def residual(params):
        position, right, up, fwd = frame(params)
        focal, _, _, _, roll = params

        def project(points):
            delta = np.asarray(points) - position
            return center + (delta @ np.stack([right, -up], axis=1)) * (focal / (delta @ fwd))[:, None]

        error = []
        # Centres of the bounds of separately surveyed neighbouring roofs.
        for way, col, row in view["towerRoofs"]:
            pixels = project(roofs[way])
            midpoint = (pixels.min(axis=0) + pixels.max(axis=0)) * 0.5
            error.extend((midpoint - [col, row]) / 4)
        # A horizontal centreline and the water edge constrain the bearing.
        # The western fit includes a loose prior on the original east parapet,
        # so its reprojection cannot serve as independent validation.
        error.append((project([[0, -25.45, 301.8]])[0, 0] - center[0]) / 2)
        bank = project([[0, -299, 0]])[0, 1]
        if east:
            error.append((bank - 475) / 4.5)
        else:
            error.append((bank - 416) / 6)
            error.append((project([[0, 93, 39]])[0, 1] - 565) / 8)
        error.extend([(focal - (742 if east else 730)) / 35, roll / 0.005])
        return np.asarray(error)

    params = np.array([730, 0.02, 0.01 if east else -0.26, 80 if east else 320, 0])
    for _ in range(24):
        error = residual(params)
        step = 1e-5
        jac = np.stack([(residual(params + e * step) - error) / step for e in np.eye(5)], axis=1)
        delta = np.linalg.lstsq(jac, -error, rcond=None)[0]
        params += delta
        if np.max(np.abs(delta)) < 1e-6:
            break
    else:
        raise ValueError("Camera fit did not converge")
    axes = frame(params)
    expected = [view[k] for k in ("camera", "right", "up", "forward")]
    np.testing.assert_allclose(axes, expected, rtol=0, atol=0.0001)
    assert abs(params[0] - view["focalPx"]) < 0.001
    np.testing.assert_allclose(axes[1:] @ axes[1:].T, np.eye(3), rtol=0, atol=1e-7)
    errors = residual(params)[: 2 * len(view["towerRoofs"])] * 4
    return {
        "side": view["side"],
        "camera_uvh_m": axes[0].round(4).tolist(),
        "focal_px": round(float(params[0]), 4),
        "roof_controls": len(errors) // 2,
        "rms_per_axis_px": round(float(np.sqrt(np.mean(errors**2))), 2),
        "max_per_axis_px": round(float(np.max(np.abs(errors))), 2),
    }


if __name__ == "__main__":
    site = json.loads((ROOT / "orient.json").read_text())
    views = json.loads((ROOT / "orient-views.json").read_text())
    assert [v["side"] for v in views] == ["east", "west"]
    for record in views:
        print(json.dumps(fit(site, record)))
