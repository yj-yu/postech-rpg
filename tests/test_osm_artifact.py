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


    def test_traffic_metadata_matches_source(self):
        """Audit additive road metadata, not a claim of actual traffic permission."""
        root = Path(os.environ.get("POSTECH_BUILD_DIR", Path(__file__).resolve().parents[1]))
        data = json.loads((root / "campus-real.json").read_text())
        keys = ("access", "vehicle", "motor_vehicle", "motorcar", "oneway", "width",
                "lanes", "junction", "service", "area", "bridge", "tunnel")
        source = {}
        raw = root / "data/raw"
        for tile in sorted((raw / "osm").glob("t*.osm")) + list(raw.glob("campus.osm")):
            for way in ET.parse(tile).getroot().findall("way"):
                source[int(way.get("id"))] = {t.get("k"): t.get("v") for t in way.findall("tag")}
        count = 0
        for road in data["r"]:
            if road["t"] == "waterway":
                self.assertNotIn("traffic_tags", road)
                continue
            tags = source[road["osm"]]
            expected = {k: tags[k] for k in keys if k in tags}
            expected["ambiguous"] = any((k.split(":")[0] in keys and ":" in k)
                                        or k.endswith(":conditional") for k in tags)
            self.assertEqual(road["traffic_tags"], expected, road["osm"])
            count += 1
        self.assertGreater(count, 0)
        print("OSM road traffic metadata audited:", count)

    def test_documented_floor_targets(self):
        """Keep generated OSM identity, documented floors and estimates auditable in CI."""
        root = Path(os.environ.get("POSTECH_BUILD_DIR", Path(__file__).resolve().parents[1]))
        data = json.loads((root / "campus-real.json").read_text())
        buildings = {b["osm"]: b for b in data["b"] if b.get("osm")}
        targets = {
            397201294: ("C5", 7, "official", "https://www.postech.ac.kr/kor/newscenter/university-news.do?articleNo=4680&mode=view"),
            136188889: ("무은재기념관", 5, "published_report", "https://tjpark.postech.ac.kr/news/press-items/669.html"),
            136242911: ("기숙사 21동", 13, "official", "https://freshman.postech.ac.kr/freshman/rc-program/about_rc.do"),
        }
        report = []
        for osm_id, (name, floors, source, url) in targets.items():
            b = buildings.get(osm_id, {})
            report.append({"osm": osm_id, "expected_name": name, "documented_floors": floors,
                           "document_source": source, "document_url": url, "present": bool(b),
                           "generated": {k: b[k] for k in ("n", "en", "fl", "h", "hs", "floor_source", "floor_source_url") if k in b}})
        output = root / "smoke-output" / "campus-floor-audit.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        for osm_id, (name, floors, source, url) in targets.items():
            with self.subTest(osm=osm_id, name=name):
                self.assertIn(osm_id, buildings, "Known OSM way missing; review identity rather than guess a replacement")
                b = buildings[osm_id]
                self.assertTrue(b.get("in"), "Documented facility must remain inside the mapped campus")
                self.assertIn(b["hs"], ("default", "levels", "height"))
                if b["hs"] == "default":
                    self.assertEqual(b["fl"], floors)
                    self.assertAlmostEqual(b["h"], floors * 3.7 + 1, places=1)
                    self.assertEqual(b.get("floor_source"), source)
                    self.assertEqual(b.get("floor_source_url"), url)
                else:
                    # Explicit OSM dimensions take precedence, even if a document disagrees.
                    self.assertNotIn("floor_source", b)
                    self.assertNotIn("floor_source_url", b)


    def test_nint_fab1_floor_target(self):
        root = Path(os.environ.get('POSTECH_BUILD_DIR', Path(__file__).resolve().parents[1]))
        data = json.loads((root / 'campus-real.json').read_text())
        b = next(b for b in data['b'] if b.get('osm') == 639992759)
        self.assertIn(b['hs'], ('default', 'height', 'levels'))
        if b['hs'] == 'default':
            self.assertEqual(b['fl'], 6)
            self.assertAlmostEqual(b['h'], 23.2, places=1)
            self.assertEqual(b['floor_source'], 'official')
            self.assertEqual(b['floor_source_url'], 'https://nano.or.kr/new2025/page/intro/sub0102.php')
        else:
            self.assertNotIn('floor_source', b)
            self.assertNotIn('floor_source_url', b)

    def test_dorm_floor_targets(self):
        """Audit documented above-ground floors; preserve explicit OSM dimensions."""
        root = Path(os.environ.get("POSTECH_BUILD_DIR", Path(__file__).resolve().parents[1]))
        data = json.loads((root / "campus-real.json").read_text())
        buildings = {b["osm"]: b for b in data["b"] if b.get("osm")}
        groups = [
            (3, 174, (136242985, 136242966, 136242986, 136242984, 136243002,
                      136243004, 136243003, 136243005)),
            (4, 174, (136187758,)),
            (4, 175, (136187757, 136187756, 136188129, 136187868, 136187761,
                      136188127, 136242801, 136242803, 136187755, 136187867,
                      136242421, 136240952)),
            (5, 175, (136187759, 136242805)),
            (15, 175, (136243064, 136243065, 136243081, 136243098)),
        ]
        url = "https://postech.ac.kr/kor/newscenter/notice.do?articleNo=15699&attachNo=8823&mode=download"
        report = []
        for floors, page, ids in groups:
            for osm_id in ids:
                b = buildings.get(osm_id, {})
                report.append({
                    "osm": osm_id, "present": bool(b),
                    "fallback_floors": floors, "fallback_source": "official",
                    "document_url": url + f"#page={page}",
                    "generated": {k: b[k] for k in (
                        "n", "en", "fl", "h", "hs", "floor_source", "floor_source_url", "floor_range"
                    ) if k in b},
                })
        output = root / "smoke-output" / "dorm-floor-audit.json"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        for row in report:
            osm_id = row["osm"]
            with self.subTest(osm=osm_id):
                self.assertTrue(row["present"], "Known housing way missing; review OSM identity")
                b = buildings[osm_id]
                self.assertIn(b["hs"], ("default", "levels", "height"))
                if b["hs"] == "default":
                    self.assertEqual(b["fl"], row["fallback_floors"])
                    self.assertAlmostEqual(b["h"], b["fl"] * 3.7 + 1, places=1)
                    self.assertEqual(b.get("floor_source"), "official")
                    self.assertEqual(b.get("floor_source_url"), row["document_url"])
                    self.assertNotIn("floor_range", b)
                else:
                    # Preserve explicit OSM measurements instead of overriding them.
                    for key in ("floor_source", "floor_source_url", "floor_range"):
                        self.assertNotIn(key, b)


    def test_name_overrides_preserve_dimensional_evidence(self):
        """Run the real name adapter on a temporary fixture, not the live map."""
        import shutil
        import subprocess
        import sys
        import tempfile
        source = Path(__file__).resolve().parents[1] / "tools" / "apply_names.py"
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "tools").mkdir()
            shutil.copyfile(source, root / "tools" / "apply_names.py")
            ring = [[0, 0], [2, 0], [2, 2]]
            official = {"floor_source": "official", "floor_source_url": "https://example.org/source"}
            rows = [
                {"osm": 1, "hs": "height", "fl": 4, "h": 15.7},
                {"osm": 2, "hs": "levels", "fl": 4, "h": 16.4},
                {"osm": 3, "hs": "default", "fl": 4, "h": 15.8, **official},
                {"osm": 4, "hs": "default", "fl": 4, "h": 15.8, **official},
                {"osm": 5, "hs": "default", "fl": 4, "h": 15.8,
                 "floor_source": "estimated_official_range", "floor_range": [3, 5]},
            ]
            for row in rows:
                row.update(p=ring, c=[1, 1], k="lab")
            overrides = {str(i): {"n": "Reviewed name", "k": "lab"} for i in range(1, 6)}
            overrides["2"].update(fl=5, h=22)
            overrides["4"]["fl"] = 5
            overrides["5"]["fl"] = 5
            (root / "tools" / "site.json").write_text(json.dumps({"overrides_osm": overrides}))
            target = root / "campus-real.json"
            target.write_text(json.dumps({"b": rows}))
            subprocess.run([sys.executable, str(root / "tools" / "apply_names.py")], check=True)
            out = json.loads(target.read_text())["b"]
            self.assertEqual([(b["osm"], b["p"], b["c"]) for b in out],
                             [(b["osm"], b["p"], b["c"]) for b in rows])
            self.assertEqual([(b["hs"], b["fl"], b["h"]) for b in out[:3]],
                             [(b["hs"], b["fl"], b["h"]) for b in rows[:3]])
            self.assertEqual(out[2]["floor_source_url"], official["floor_source_url"])
            self.assertEqual(out[2]["floor_source"], "official")
            for b in out[3:]:
                self.assertEqual((b["hs"], b["fl"], b["h"]), ("override", 5, 20.2))
                self.assertEqual(b["floor_source"], "estimated_manual_override")
                self.assertNotIn("floor_source_url", b)
                self.assertNotIn("floor_range", b)
            # Reapplying the name adapter must be idempotent.
            subprocess.run([sys.executable, str(root / "tools" / "apply_names.py")], check=True)
            self.assertEqual(json.loads(target.read_text())["b"], out)

if __name__ == "__main__":
    unittest.main()
