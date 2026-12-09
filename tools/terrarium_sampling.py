"""Seam-aware adapter for the existing Gwanak-derived Terrarium sampler.
Preserves its pixel-origin convention; does not change vertical datum.
"""
import math


def global_pixel(lon, lat, zoom=15):
    scale = (2 ** zoom) * 256
    return ((lon + 180) / 360 * scale,
            (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * scale)


def required_tiles(w, s, e, n, zoom=15):
    """Include the right/bottom interpolation neighbour if it crosses a tile."""
    left, top = global_pixel(w, n, zoom)
    right, bottom = global_pixel(e, s, zoom)
    return [(x, y)
            for x in range(math.floor(left) // 256, math.ceil(right) // 256 + 1)
            for y in range(math.floor(top) // 256, math.ceil(bottom) // 256 + 1)]


def sample_pixels(tiles, px, py):
    """Bilinear interpolation in global pixel space; missing neighbours fail."""
    x, y = math.floor(px), math.floor(py)
    u, v = px - x, py - y
    result = 0.0
    for gx, gy, weight in ((x, y, (1-u)*(1-v)), (x+1, y, u*(1-v)),
                           (x, y+1, (1-u)*v), (x+1, y+1, u*v)):
        if weight == 0:
            continue
        tx, ix = divmod(gx, 256)
        ty, iy = divmod(gy, 256)
        result += float(tiles[tx, ty][iy][ix]) * weight
    return result


def elevation(tiles, lon, lat, zoom=15):
    return sample_pixels(tiles, *global_pixel(lon, lat, zoom))
