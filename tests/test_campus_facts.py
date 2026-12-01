import unittest
from tools.campus_facts import fallback_floors, C5_SOURCE

class CampusFactsTests(unittest.TestCase):
    def test_library(self):
        self.assertEqual(fallback_floors('박태준 학술정보관', '', {}, 4)[0], 6)
        self.assertEqual(fallback_floors('', 'Tae-Joon Park Digital Library', {}, 4)[1]['floor_source'], 'official')
    def test_dorm_range_is_not_exact(self):
        floors, provenance = fallback_floors('생활관 14동', '', {'building':'dormitory'}, 6)
        self.assertEqual(floors, 4)
        self.assertEqual(provenance['floor_range'], [3,5])
        self.assertEqual(provenance['floor_source'], 'estimated_official_range')
    def test_c5_above_ground_floors_only(self):
        self.assertEqual(fallback_floors('C5', 'C5', {}, 4, '397201294'), (7, {'floor_source': 'official', 'floor_source_url': C5_SOURCE}))
        self.assertEqual(fallback_floors('융합연구동 C5', '', {}, 4, 397201294)[0], 7)
    def test_c5_requires_matching_way_and_name(self):
        for name, way in [('C5', None), ('C5', 1), ('C5 별관', 397201294), ('다른 건물', 397201294)]:
            self.assertEqual(fallback_floors(name, '', {}, 4, way), (4, {}))
    def test_no_generic_or_unrelated_match(self):
        for name,tags in [('도서관',{}),('생활관 14동',{'building':'apartments'}),('박태준학술정보관 별관',{}),('POSCO',{})]:
            self.assertEqual(fallback_floors(name, '', tags, 3), (3,{}))

if __name__ == '__main__': unittest.main()
