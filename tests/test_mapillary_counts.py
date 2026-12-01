import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools import mapillary_evidence as collector


class CountsTests(unittest.TestCase):
    def collect(self, response):
        campus = {"origin": [0, 0], "r": [{"t": "footway", "p": [[0, 0], [35, 0]]}],
                  "b": [{"n": "test", "c": [0, 0], "p": [[0, 0], [1, 0], [1, 1]]}]}
        with tempfile.TemporaryDirectory() as folder:
            source, output = (Path(folder) / name for name in ("campus", "output"))
            source.write_text(json.dumps(campus))
            args = ["collector", "--campus", str(source), "--output", str(output), "--max-queries", "1"]
            with patch.object(sys, "argv", args), patch.object(collector, "get_token", return_value="fake"), \
                 patch.object(collector, "query", return_value=response):
                collector.main()
            counts = json.loads(output.read_text())["collection_counts"]
            self.assertTrue(all(type(value) is int for value in counts.values()))
            return counts

    def test_empty_search(self):
        c = self.collect([])
        self.assertEqual((c["response_candidates"], c["empty_searches"], c["final_images"]), (0, 1, 0))

    def test_excluded_search(self):
        c = self.collect([{}, {"id": "1"}, {"id": "2", "geometry": {"coordinates": [1, 1]}}])
        self.assertEqual((c["response_candidates"], c["empty_searches"], c["final_images"]), (3, 0, 0))
        self.assertEqual((c["street_invalid_id"], c["street_invalid_coordinates"], c["street_distance"]), (1, 1, 1))

    def test_duplicate(self):
        row = {"id": "1", "geometry": {"coordinates": [0, 0]}}
        c = self.collect([row, row])
        self.assertEqual((c["response_candidates"], c["duplicate_images"], c["final_images"]), (2, 1, 1))
