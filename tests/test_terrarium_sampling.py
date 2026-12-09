import math
import unittest
from tools.terrarium_sampling import global_pixel, required_tiles, sample_pixels, elevation


class TerrariumSeamTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Continuous planar elevation across four independently stored tiles.
        cls.tiles = {(tx, ty): [[2*(tx*256+x)+3*(ty*256+y)-50
                                 for x in range(256)] for y in range(256)]
                     for tx in range(2) for ty in range(2)}

    def test_planar_surface_including_seams(self):
        for x, y in [(24.5, 10.75), (255.5, 42.25), (15.25, 255.75),
                     (255.5, 255.5), (256, 256), (256.01, 256.01), (511, 511)]:
            with self.subTest(x=x, y=y):
                self.assertAlmostEqual(sample_pixels(self.tiles, x, y), 2*x+3*y-50)

    def test_missing_nonzero_neighbour_is_not_silently_clamped(self):
        with self.assertRaises(KeyError):
            sample_pixels({(0, 0): self.tiles[0, 0]}, 255.5, 1)

    def test_bbox_covers_corner_neighbours(self):
        def coord(x, y):
            return (x / 512 * 360 - 180,
                    math.degrees(math.atan(math.sinh(math.pi*(1-2*y/512)))))
        w, n = coord(254.5, 254.5)
        e, s = coord(255.75, 255.75)
        self.assertEqual(set(required_tiles(w, s, e, n, 1)), set(self.tiles))
        self.assertAlmostEqual(elevation(self.tiles, e, s, 1), 2*255.75+3*255.75-50)

    def test_postech_bbox_coverage(self):
        w, s, e, n = 129.312, 36.005, 129.334, 36.025
        tiles = set(required_tiles(w, s, e, n))
        for lon in (w, (w+e)/2, e):
            for lat in (s, (s+n)/2, n):
                x, y = global_pixel(lon, lat)
                for gx in (math.floor(x), math.ceil(x)):
                    for gy in (math.floor(y), math.ceil(y)):
                        self.assertIn((gx//256, gy//256), tiles)


if __name__ == '__main__':
    unittest.main()
