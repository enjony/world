"""Lossless storage for land use, canopy and component finish classes.

The WZZ2 header contains the decoded cell count and class bit width. Most
runs fit in one byte. When all length bits are set, the next bytes contain
the remaining length (base 128, low group first). See src/runs.ts.
"""

import struct

import numpy as np


def encode(labels, bits):
    flat = np.ravel(labels)
    if bits not in (4, 5, 6) or flat.dtype != np.uint8 or flat.size == 0 or flat.max() >= 1 << bits:
        raise ValueError("Invalid class stream")
    packed = bytearray(struct.pack("<4sIB", b"WZZ2", flat.size, bits))
    starts = np.r_[0, np.flatnonzero(flat[1:] != flat[:-1]) + 1, flat.size]
    escape = 255 >> bits
    for start, end in zip(starts[:-1], starts[1:]):
        n = int(end - start) - 1
        packed.append(int(flat[start]) | (min(n, escape) << bits))
        if n >= escape:
            n -= escape
            while n >= 128:
                packed.append((n & 127) | 128)
                n >>= 7
            packed.append(n)
    return packed
