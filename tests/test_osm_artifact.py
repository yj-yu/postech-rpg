"""After fetch_osm, build_campus and match_real_poi: python tests/test_osm_artifact.py"""
import json
import math
import os
import unittest
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path


class CampusArtifactTest(unittest.TestCase):
    def test_generated_map_against_source_tiles(self):
        root = Path(os.environ.get("POSTECH_BUILD_DIR", Path(__file__).resolve().parents[1]))
        site = json.loads((root / "tools/site.json").read_text())
        data = json.loads((root / "campus-real.json").read_text())
        self.assertIs(data["prototype"], False)
        self.assertEqual(data["origin"], site["origin"])
        lon, lat = site["origin"]

        def project(x, y):
            return (round((x - lon) * 111320 * math.cos(math.radians(lat)), 1),
                    round((lat - y) * 110574, 1))

        west, south, east, north = site["bbox"]
        self.assertEqual(data["bounds"], [*project(west, north), *project(east, south)])
        roads = {(road["t"], tuple(map(tuple, road["p"]))) for road in data["r"]}
        buildings = {b["osm"]: b for b in data["b"] if b.get("osm")}
        road_match = building_match = False
        for tile in sorted((root / "data/raw/osm").glob("t*.osm")):
            osm = ET.parse(tile).getroot()
            points = {n.get("id"): project(float(n.get("lon")), float(n.get("lat")))
                      for n in osm.findall("node")}
            for way in osm.findall("way"):
                tags = {t.get("k"): t.get("v") for t in way.findall("tag")}
                path = tuple(points[n.get("ref")] for n in way.findall("nd"))
                if "highway" in tags and len(set(path)) >= 2:
                    self.assertIn((tags["highway"], path), roads, way.get("id"))
                    road_match = True
                building = buildings.get(int(way.get("id")))
                if building and "building" in tags and len(set(path)) >= 3 and path[0] == path[-1]:
                    self.assertEqual(tuple(map(tuple, building["p"])), path[:-1])
                    building_match = True
        self.assertTrue(road_match, "No projected highway matches an OSM way")
        self.assertTrue(building_match, "No building footprint matches its source OSM way ID")

        legacy = """pond festival sports steel marine eng2 eng3 eng4 eng5 research admin
                    library student jigok rc dorm cabin stairs nobel clock fountain gym
                    tennis international""".split()
        self.assertIn("pond", [p["id"] for p in data["poi"]], "Pond visit unavailable")
        accounted = Counter([p["id"] for p in data["poi"]] + data["unmatched_gameplay_ids"])
        for place in legacy:
            self.assertEqual(accounted[place], 1, place)


if __name__ == "__main__":
    unittest.main()
